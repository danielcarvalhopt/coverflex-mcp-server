import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { CoverflexClient, CoverflexSCARequiredError } from '../src/api/client.js';
import { buildToolDefinitions, dispatchTool } from '../src/write/registry.js';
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

  it.each([true, false])('binds a 429 challenge to the saved request (operation ID present: %s)', async (includeId) => {
    allowLogin();
    let requests = 0;
    const endpoint = '/employee/test-report';
    server.use(
      http.get(`${BASE_URL}${endpoint}`, ({ request }) => {
        if (request.headers.has('x-coverflex-sca-token')) {
          return HttpResponse.json({ page: new URL(request.url).searchParams.get('page') });
        }
        requests += 1;
        if (requests === 1) {
          return HttpResponse.json({ operation_id: 'op_rate', otp_channel: 'sms' }, {
            status: 401,
            headers: { 'WWW-Authenticate': 'SCA claim=report' },
          });
        }
        return HttpResponse.json(
          { operation_id: includeId ? 'op_rate' : undefined, otp_channel: 'sms' },
          { status: 429 }
        );
      }),
      http.post(`${BASE_URL}/employee/sca/authenticate`, async ({ request }) => {
        expect(await request.json()).toEqual({ action: 'report', operation_id: 'op_rate', otp: '123456' });
        return HttpResponse.json({ token: 'sca-token' });
      }),
    );

    await expect(client.get(endpoint, { page: 1 })).rejects.toMatchObject({ pendingKey: 'op_rate' });
    await expect(client.get(endpoint, { page: 1 })).rejects.toMatchObject({
      alreadyPending: true,
      httpStatus: 429,
      pendingKey: 'op_rate',
    });
    await expect(client.get(endpoint, { page: 2 })).rejects.toMatchObject({ statusCode: 429 });
    await expect(client.submitScaOtp('123456', 'op_rate')).resolves.toEqual({ page: '1' });
  });

  it('does not queue a request when a 429 has no matching pending operation', async () => {
    allowLogin();
    server.use(http.get(`${BASE_URL}/employee/test-report`, () =>
      HttpResponse.json({ operation_id: 'unknown', otp_channel: 'sms' }, { status: 429 })));

    await expect(client.get('/employee/test-report')).rejects.toMatchObject({ statusCode: 429 });
    await expect(client.submitScaOtp('123456', 'unknown')).rejects.toThrow(/No pending SCA operation/);
  });

  it('redacts account_number and verification_code in write dry-runs without hiding company_id or shipping_address', async () => {
    const order = await dispatchTool('coverflex_post_employee_orders_category', {
      category: 'communications',
      confirm: false,
      body: {
        product_id: 'prod',
        account_number: 'PT50000201231234567890154',
        company_id: 'acme',
        shipping_address: { line1: 'Rua' },
      },
    }, client, true) as { dry_run?: boolean; body?: Record<string, unknown> };
    expect(order.dry_run).toBe(true);
    expect(order.body).toMatchObject({
      account_number: '***',
      company_id: 'acme',
      shipping_address: { line1: 'Rua' },
    });

    const recurrence = await dispatchTool('coverflex_post_employee_recurrence_instructions', {
      confirm: false,
      body: {
        product_id: 'product', anchor_day: 3, start_date: '2025-01-01',
        amount: { amount: 100, currency: 'EUR' },
        metadata: { account_number: 'PT50', holder_tax_id: '123' },
      },
    }, client, true) as { dry_run?: boolean; body?: { metadata: { account_number: string; holder_tax_id: string } } };
    expect(recurrence.dry_run).toBe(true);
    expect(recurrence.body?.metadata).toEqual({ account_number: '***', holder_tax_id: '123' });

    const email = await dispatchTool('coverflex_post_employee_update_email_verification', {
      confirm: false,
      body: { update_email_verification: { verification_code: '654321', password: 'secret' } },
    }, client, true) as { dry_run?: boolean; body?: { update_email_verification: { verification_code: string; password: string } } };
    expect(email.dry_run).toBe(true);
    expect(email.body?.update_email_verification).toEqual({ verification_code: '***', password: '***' });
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
    expect(redactValue({
      password: 'secret',
      amount: 10,
      company_id: 'acme',
      shipping_address: { line1: 'Rua' },
      pin: '1234',
      pan: '4111',
      cvv: '123',
      otp: '999999',
      token: 'abc',
      iban: 'PT50',
      card_number: '4111',
      bank_account: '001',
      account_number: 'PT50000201231234567890154',
      verification_code: '654321',
      security_code: '000',
      cardNumber: '4222',
      verificationCode: '111111',
    })).toEqual({
      password: '***',
      amount: 10,
      company_id: 'acme',
      shipping_address: { line1: 'Rua' },
      pin: '***',
      pan: '***',
      cvv: '***',
      otp: '***',
      token: '***',
      iban: '***',
      card_number: '***',
      bank_account: '***',
      account_number: '***',
      verification_code: '***',
      security_code: '***',
      cardNumber: '***',
      verificationCode: '***',
    });
  });

  it('documents that OTP tools send immediately', () => {
    const tools = buildToolDefinitions(false);
    const login = tools.find((tool) => tool.name === 'coverflex_submit_otp');
    const sca = tools.find((tool) => tool.name === 'coverflex_sca_submit_otp');
    expect(login?.description).toMatch(/Sends immediately/);
    expect(login?.description).toMatch(/no confirm flag and no dry-run/);
    expect(sca?.description).toMatch(/Sends immediately/);
    expect(sca?.description).toMatch(/no confirm flag and no dry-run/);
  });
});
