import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { CoverflexClient, CoverflexSCARequiredError } from '../src/api/client.js';
import { confirmed, isMoneyMoving, redactValue } from '../src/write/safety.js';

const BASE_URL = 'https://menhir-api.coverflex.com/api';
const server = setupServer();

describe('multipart and SCA', () => {
  let client: CoverflexClient;
  let tokenFilePath: string;

  beforeEach(() => {
    server.listen({ onUnhandledRequest: 'error' });
    tokenFilePath = join(tmpdir(), `sca-${Date.now()}-${Math.random()}.json`);
    client = new CoverflexClient({
      email: 'test@example.com',
      password: 'password123',
      tokenFilePath,
    });
  });

  afterEach(async () => {
    server.resetHandlers();
    server.close();
    await fs.unlink(tokenFilePath).catch(() => undefined);
  });

  function allowLogin(): void {
    server.use(
      http.post(`${BASE_URL}/employee/sessions`, () => {
        return HttpResponse.json(
          { token: 'access_token', refresh_token: 'refresh_token' },
          { status: 201 }
        );
      })
    );
  }

  it('sends multipart fields and repeated file parts without a manual content type', async () => {
    allowLogin();
    let contentType = '';
    server.use(
      http.post(`${BASE_URL}/employee/orders/reimbursements/:category/files`, async ({ request }) => {
        contentType = request.headers.get('content-type') || '';
        const form = await request.formData();
        const files = form.getAll('files[]');
        expect(files).toHaveLength(2);
        const first = files[0] as File;
        expect(first.name).toBe('invoice.pdf');
        expect(Buffer.from(await first.arrayBuffer()).toString()).toBe('one');
        const second = files[1] as File;
        expect(second.name).toBe('extra.png');
        expect(form.get('note')).toBeNull();
        return HttpResponse.json({ order_id: 'ord_1' });
      })
    );

    const result = await client.call<{ order_id: string }>({
      method: 'POST',
      path: '/employee/orders/reimbursements/education/files',
      formFiles: [
        {
          name: 'files[]',
          filename: 'invoice.pdf',
          contentType: 'application/pdf',
          data: Buffer.from('one'),
        },
        {
          name: 'files[]',
          filename: 'extra.png',
          contentType: 'image/png',
          data: Buffer.from('two'),
        },
      ],
    });

    expect(result.order_id).toBe('ord_1');
    expect(contentType).toMatch(/^multipart\/form-data; boundary=/);
  });

  it('stores an SCA challenge and replays the original request with the bearer token', async () => {
    allowLogin();
    const challenges: string[] = [];
    server.use(
      http.put(`${BASE_URL}/employee/security-phone`, async ({ request }) => {
        const sca = request.headers.get('x-coverflex-sca-token');
        if (!sca) {
          challenges.push('challenge');
          return HttpResponse.json(
            { operation_id: 'op_9', otp_channel: 'sms', send_to: '**34' },
            { status: 401, headers: { 'WWW-Authenticate': 'SCA claim=update_phone' } }
          );
        }
        if (sca !== 'Bearer sca-token') {
          return HttpResponse.json({ error: `bad sca header ${sca}` }, { status: 500 });
        }
        const body = await request.json();
        challenges.push(JSON.stringify(body));
        return HttpResponse.json({ phone: { number: '912345678' } });
      }),
      http.post(`${BASE_URL}/employee/sca/authenticate`, async ({ request }) => {
        const body = await request.json();
        expect(body).toEqual({ action: 'update_phone', otp: '123456', operation_id: 'op_9' });
        return HttpResponse.json({ token: 'sca-token' });
      })
    );

    const pending = client.call({
      method: 'PUT',
      path: '/employee/security-phone',
      jsonBody: { phone: { country_code: 'PT', number: '912345678' } },
    });
    await expect(pending).rejects.toBeInstanceOf(CoverflexSCARequiredError);
    try {
      await client.call({
        method: 'PUT',
        path: '/employee/security-phone',
        jsonBody: { phone: { country_code: 'PT', number: '912345678' } },
      });
    } catch (error) {
      if (error instanceof CoverflexSCARequiredError) {
        expect(error.action).toBe('update_phone');
        expect(error.pendingKey).toBe('op_9');
        expect(error.scaChallenge.otp_channel).toBe('sms');
      }
    }

    const replayed = await client.submitScaOtp('123456', 'op_9');
    expect(replayed).toEqual({ phone: { number: '912345678' } });
    expect(challenges.filter((item) => item === 'challenge').length).toBeGreaterThan(0);
    expect(challenges.at(-1)).toBe(JSON.stringify({ phone: { country_code: 'PT', number: '912345678' } }));
  });

  it('treats 429 with otp_channel as an already-pending SCA code', async () => {
    allowLogin();
    server.use(
      http.post(`${BASE_URL}/employee/credits/withdrawal`, () => {
        return HttpResponse.json(
          { operation_id: 'op_rate', otp_channel: 'sms', send_to: '**12' },
          { status: 429 }
        );
      })
    );

    await expect(
      client.call({
        method: 'POST',
        path: '/employee/credits/withdrawal',
        jsonBody: { amount: { amount: 100, currency: 'EUR' } },
      })
    ).rejects.toMatchObject({
      alreadyPending: true,
      httpStatus: 429,
      pendingKey: 'op_rate',
    });
  });
});

describe('write safety helpers', () => {
  it('requires an explicit confirm flag', () => {
    expect(confirmed({})).toBe(false);
    expect(confirmed({ confirm: false })).toBe(false);
    expect(confirmed({ confirm: true })).toBe(true);
  });

  it('flags money-moving orders but not reimbursement uploads', () => {
    expect(isMoneyMoving('POST', '/employee/orders/cashouts')).toBe(true);
    expect(isMoneyMoving('POST', '/employee/credits/withdrawal')).toBe(true);
    expect(isMoneyMoving('POST', '/employee/salary/ewa/request')).toBe(true);
    expect(isMoneyMoving('POST', '/employee/orders/reimbursements/:category/files')).toBe(false);
    expect(isMoneyMoving('GET', '/employee/pockets')).toBe(false);
  });

  it('redacts secrets in dry-run bodies', () => {
    expect(redactValue({ password: 'secret', amount: 10 })).toEqual({ password: '***', amount: 10 });
  });
});
