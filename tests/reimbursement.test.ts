import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { CoverflexClient } from '../src/api/client.js';
import { loadFile } from '../src/write/files.js';
import { submitReimbursement, cancelReimbursement } from '../src/write/reimbursement.js';
import { buildToolDefinitions } from '../src/write/registry.js';

const BASE_URL = 'https://menhir-api.coverflex.com/api';
const server = setupServer();

describe('reimbursement flow', () => {
  let client: CoverflexClient;
  let tokenFile: string;
  let invoicePath: string;

  beforeEach(async () => {
    server.listen({ onUnhandledRequest: 'error' });
    tokenFile = join(tmpdir(), `reimb-${Date.now()}-${Math.random()}.json`);
    invoicePath = join(tmpdir(), `invoice-${Date.now()}.pdf`);
    await fs.writeFile(invoicePath, 'pdf-bytes');
    client = new CoverflexClient({
      email: 'test@example.com',
      password: 'password123',
      tokenFilePath: tokenFile,
    });
    server.use(
      http.post(`${BASE_URL}/employee/sessions`, () => {
        return HttpResponse.json(
          { token: 'access_token', refresh_token: 'refresh_token' },
          { status: 201 }
        );
      })
    );
  });

  afterEach(async () => {
    server.resetHandlers();
    server.close();
    await fs.unlink(tokenFile).catch(() => undefined);
    await fs.unlink(invoicePath).catch(() => undefined);
  });

  const baseInput = () => ({
    category: 'health-wellbeing',
    files: [{ path: invoicePath, filename: 'invoice.pdf' }],
    amount_euros: 10.5,
    purchased_at: '2024-05-01',
    description: 'pharmacy',
    invoice_number: 'FT 2024/1',
    custom_fields: { school: 'none' },
    confirm: true as const,
  });

  it('previews both steps and does not call the API without confirm', async () => {
    const result = await submitReimbursement(client, { ...baseInput(), confirm: false });
    expect(result).toMatchObject({
      dry_run: true,
      content_type: 'multipart/form-data',
      fields: {
        'amount[amount]': '1050',
        'amount[currency]': 'EUR',
        purchased_at: '2024-05-01',
        description: 'pharmacy',
        invoice_number: 'FT 2024/1',
        'custom_fields[][school]': 'none',
      },
    });
    expect('reimbursable_item_id' in (result as { fields: Record<string, string> }).fields).toBe(false);
    expect('confirm_reimbursement_creation' in (result as { fields: Record<string, string> }).fields).toBe(false);
  });

  it('rejects a future invoice date, a non-positive amount, and a missing file', async () => {
    const future = await submitReimbursement(client, {
      ...baseInput(),
      purchased_at: '2999-01-01',
      confirm: false,
    });
    expect(future).toMatchObject({ ok: false });

    const zero = await submitReimbursement(client, {
      ...baseInput(),
      amount_euros: 0,
      confirm: false,
    });
    expect(zero).toMatchObject({ ok: false, error: expect.stringMatching(/greater than 0/) });

    const missing = await submitReimbursement(client, {
      ...baseInput(),
      files: [{ path: join(tmpdir(), 'no-such-invoice.pdf') }],
      confirm: true,
    });
    expect(missing).toMatchObject({ ok: false, error: expect.stringMatching(/not found/i) });
  });

  it('uploads files[] then puts the order with cents and an idempotency key', async () => {
    let putKey = '';
    server.use(
      http.post(`${BASE_URL}/employee/orders/reimbursements/:category/files`, async ({ request, params }) => {
        expect(params.category).toBe('health-wellbeing');
        const form = await request.formData();
        expect([...form.keys()]).toEqual(['files[]']);
        const file = form.get('files[]') as File;
        expect(file.name).toBe('invoice.pdf');
        expect(Buffer.from(await file.arrayBuffer()).toString()).toBe('pdf-bytes');
        return HttpResponse.json({ order_id: 'ord_77' });
      }),
      http.put(`${BASE_URL}/employee/orders/reimbursements/:category/:id`, async ({ request, params }) => {
        expect(params.id).toBe('ord_77');
        putKey = request.headers.get('idempotency-key') || '';
        const form = await request.formData();
        expect(form.get('id')).toBe('ord_77');
        expect(form.get('amount[amount]')).toBe('1050');
        expect(form.get('amount[currency]')).toBe('EUR');
        expect(form.get('purchased_at')).toBe('2024-05-01');
        expect(form.get('description')).toBe('pharmacy');
        expect(form.get('invoice_number')).toBe('FT 2024/1');
        expect(form.get('custom_fields[][school]')).toBe('none');
        expect(form.get('confirm_reimbursement_creation')).toBeNull();
        expect(form.get('reimbursable_item_id')).toBeNull();
        return HttpResponse.json({ order: { id: 'ord_77' } });
      })
    );

    const result = await submitReimbursement(client, baseInput());
    expect(result).toEqual({
      ok: true,
      data: {
        order_id: 'ord_77',
        category: 'health-wellbeing',
        submitted: { invoice_number: 'FT 2024/1', vat_amount: null },
        order: { id: 'ord_77' },
      },
    });
    expect(putKey).toMatch(/^[0-9a-f-]{36}$/i);
  });

  it('returns pending_orders without setting the confirm flag itself', async () => {
    let puts = 0;
    server.use(
      http.post(`${BASE_URL}/employee/orders/reimbursements/:category/files`, () => {
        return HttpResponse.json({ order_id: 'ord_9' });
      }),
      http.put(`${BASE_URL}/employee/orders/reimbursements/:category/:id`, async ({ request }) => {
        puts += 1;
        const form = await request.formData();
        expect(form.get('confirm_reimbursement_creation')).toBeNull();
        return HttpResponse.json(
          { errors: { status: ['pending_orders'] } },
          { status: 409 }
        );
      })
    );

    const result = await submitReimbursement(client, baseInput());
    expect(result).toMatchObject({
      needs_confirmation: true,
      order_id: 'ord_9',
      status: 409,
    });
    expect(puts).toBe(1);
  });

  it.each([
    ['an HTTP error', () => HttpResponse.json({ error: 'unavailable' }, { status: 500 })],
    ['a network error', () => HttpResponse.error()],
  ])('returns the draft ID after %s so the caller can resume without another upload', async (_label, fail) => {
    let uploads = 0;
    let updates = 0;
    server.use(
      http.post(`${BASE_URL}/employee/orders/reimbursements/:category/files`, () => {
        uploads += 1;
        return HttpResponse.json({ order_id: 'draft' });
      }),
      http.put(`${BASE_URL}/employee/orders/reimbursements/:category/:id`, ({ params }) => {
        expect(params.id).toBe('draft');
        updates += 1;
        return updates === 1 ? fail() : new HttpResponse(null, { status: 204 });
      }),
    );
    const failed = await submitReimbursement(client, baseInput());
    expect(failed).toMatchObject({ ok: false, order_id: 'draft' });
    const resumed = await submitReimbursement(client, { ...baseInput(), order_id: 'draft', files: undefined });
    expect(resumed).toMatchObject({ ok: true, data: { order_id: 'draft' } });
    expect(uploads).toBe(1);
    expect(updates).toBe(2);
  });

  it('stops on SCA and lets submitScaOtp replay the blocked PUT', async () => {
    let puts = 0;
    let initialKey: string | null = null;
    server.use(
      http.post(`${BASE_URL}/employee/orders/reimbursements/:category/files`, () => {
        return HttpResponse.json({ order_id: 'ord_sca' });
      }),
      http.put(`${BASE_URL}/employee/orders/reimbursements/:category/:id`, ({ request }) => {
        puts += 1;
        if (!request.headers.get('x-coverflex-sca-token')) {
          if (puts === 1) initialKey = request.headers.get('idempotency-key');
          return HttpResponse.json(
            { operation_id: 'op_reimb', otp_channel: 'sms', send_to: '**99' },
            { status: 401, headers: { 'WWW-Authenticate': 'SCA claim=reimbursement' } }
          );
        }
        expect(request.headers.get('x-coverflex-sca-token')).toBe('Bearer sca-ok');
        expect(request.headers.get('idempotency-key')).toBe(initialKey);
        return HttpResponse.json({ order: { id: 'ord_sca' } });
      }),
      http.post(`${BASE_URL}/employee/sca/authenticate`, async ({ request }) => {
        expect(await request.json()).toEqual({
          action: 'reimbursement',
          otp: '654321',
          operation_id: 'op_reimb',
        });
        return HttpResponse.json({ token: 'sca-ok' });
      })
    );

    const blocked = await submitReimbursement(client, baseInput());
    expect(blocked).toMatchObject({
      sca_required: true,
      action: 'reimbursement',
      operation_id: 'op_reimb',
      order_id: 'ord_sca',
      otp_channel: 'sms',
    });
    const resend = await submitReimbursement(client, { ...baseInput(), order_id: 'ord_sca' });
    expect(resend).toMatchObject({ sca_required: true, operation_id: 'op_reimb' });
    const replayed = await client.submitScaOtp('654321', 'op_reimb');
    expect(replayed).toEqual({ order: { id: 'ord_sca' } });
    const next = await submitReimbursement(client, { ...baseInput(), order_id: 'ord_sca' });
    expect(next).toMatchObject({ sca_required: true });
    expect(puts).toBe(4);
  });

  it('cancels with an empty body only after confirm', async () => {
    const preview = await cancelReimbursement(client, {
      category: 'education',
      id: 'ord_1',
      confirm: false,
    });
    expect(preview).toMatchObject({ dry_run: true, method: 'POST' });

    server.use(
      http.post(`${BASE_URL}/employee/orders/reimbursements/:category/:id/cancel`, async ({ request, params }) => {
        expect(params.category).toBe('education');
        expect(params.id).toBe('ord_1');
        expect(await request.text()).toBe('');
        return HttpResponse.json({ cancelled: true });
      })
    );
    const result = await cancelReimbursement(client, {
      category: 'education',
      id: 'ord_1',
      confirm: true,
    });
    expect(result).toEqual({ ok: true, data: { cancelled: true } });
  });

  it('accepts short file types and MIME types, and still infers a missing type from the extension', async () => {
    const pdf = await loadFile({ path: invoicePath, content_type: 'pdf' }, 'files[]');
    expect(pdf.contentType).toBe('application/pdf');
    expect(pdf.filename).toMatch(/\.pdf$/);

    const jpeg = await loadFile({
      base64: Buffer.from('jpeg-bytes').toString('base64'),
      filename: 'receipt.jpg',
      content_type: 'image/jpeg',
    }, 'files[]');
    expect(jpeg.contentType).toBe('image/jpeg');

    const png = await loadFile({
      base64: Buffer.from('png-bytes').toString('base64'),
      filename: 'receipt.PNG',
      content_type: 'png',
    }, 'files[]');
    expect(png.contentType).toBe('image/png');

    const inferred = await loadFile({ path: invoicePath }, 'files[]');
    expect(inferred.contentType).toBe('application/pdf');

    await expect(loadFile({
      base64: Buffer.from('gif').toString('base64'),
      filename: 'anim.gif',
      content_type: 'gif',
    }, 'files[]')).rejects.toThrow(/Unsupported file type gif/);
  });

  it('accepts hyphen, slash, space, and dot in invoice numbers during dry-run', async () => {
    for (const invoiceNumber of ['FT-DRY-1', 'FT 2026/123', 'INV-0001', 'FT 2024/1']) {
      const result = await submitReimbursement(client, {
        ...baseInput(),
        invoice_number: invoiceNumber,
        confirm: false,
      });
      expect(result).toMatchObject({
        dry_run: true,
        fields: { invoice_number: invoiceNumber },
      });
      expect((result as { warning?: string }).warning ?? '').not.toMatch(/invoice_number contains/);
    }
  });

  it('returns a dry-run warning for an unusual invoice character and refuses to send it', async () => {
    const preview = await submitReimbursement(client, {
      ...baseInput(),
      invoice_number: 'FT@DRY',
      confirm: false,
    });
    expect(preview).toMatchObject({
      dry_run: true,
      fields: { invoice_number: 'FT@DRY' },
    });
    expect((preview as { warning: string }).warning).toMatch(/invoice_number contains/);
    expect((preview as { warning: string }).warning).toMatch(/@/);

    const refused = await submitReimbursement(client, {
      ...baseInput(),
      invoice_number: 'FT@DRY',
      confirm: true,
    });
    expect(refused).toMatchObject({ ok: false });
    expect((refused as { error: string }).error).toMatch(/invoice_number/);
  });

  it('puts invoice_number and vat cents on the PUT, not on the files upload', async () => {
    server.use(
      http.post(`${BASE_URL}/employee/orders/reimbursements/:category/files`, async ({ request }) => {
        const form = await request.formData();
        expect([...form.keys()]).toEqual(['files[]']);
        expect(form.get('invoice_number')).toBeNull();
        expect(form.get('vat_amount[amount]')).toBeNull();
        expect(form.get('vat_euros')).toBeNull();
        return HttpResponse.json({ order_id: 'ord_live' });
      }),
      http.put(`${BASE_URL}/employee/orders/reimbursements/:category/:id`, async ({ request }) => {
        const form = await request.formData();
        expect(form.get('invoice_number')).toBe('INV-0001');
        expect(form.get('vat_amount[amount]')).toBe('123');
        expect(form.get('vat_amount[currency]')).toBe('EUR');
        expect(form.get('vat_euros')).toBeNull();
        expect(form.get('amount[amount]')).toBe('1050');
        expect(form.get('amount[currency]')).toBe('EUR');
        return HttpResponse.json({ order: { id: 'ord_live', invoice_number: 'INV-0001' } });
      })
    );

    const result = await submitReimbursement(client, {
      ...baseInput(),
      invoice_number: 'INV-0001',
      vat_euros: 1.23,
    });
    expect(result).toMatchObject({
      ok: true,
      data: {
        order_id: 'ord_live',
        submitted: {
          invoice_number: 'INV-0001',
          vat_amount: { amount: 123, currency: 'EUR' },
        },
      },
    });
  });

  it('requires education_level only for it-education', async () => {
    const italy = await submitReimbursement(client, {
      ...baseInput(),
      category: 'it-education',
      confirm: false,
    });
    expect(italy).toMatchObject({ ok: false });
    expect((italy as { error: string }).error).toMatch(/only for the slug it-education/);
    expect((italy as { error: string }).error).toMatch(/education-training/);

    for (const category of ['education-training', 'education']) {
      const result = await submitReimbursement(client, {
        ...baseInput(),
        category,
        confirm: false,
      });
      expect(result).toMatchObject({ dry_run: true });
      expect((result as { fields: Record<string, string> }).fields.education_level).toBeUndefined();
    }
  });

  it('retries cancel on 422 invalid sub status and does not retry other 422s', async () => {
    let invalid = 0;
    server.use(
      http.post(`${BASE_URL}/employee/orders/reimbursements/:category/:id/cancel`, () => {
        invalid += 1;
        if (invalid < 3) {
          return HttpResponse.json({ error: 'invalid sub status' }, { status: 422 });
        }
        return HttpResponse.json({ status: 'cancelled' });
      })
    );
    const retried = await cancelReimbursement(client, {
      category: 'technology',
      id: 'ord_soon',
      confirm: true,
    }, [0, 0, 0]);
    expect(invalid).toBe(3);
    expect(retried).toEqual({ ok: true, data: { status: 'cancelled' } });

    let other = 0;
    server.use(
      http.post(`${BASE_URL}/employee/orders/reimbursements/:category/:id/cancel`, () => {
        other += 1;
        return HttpResponse.json({ error: 'amount missing' }, { status: 422 });
      })
    );
    const once = await cancelReimbursement(client, {
      category: 'technology',
      id: 'ord_other',
      confirm: true,
    }, [0, 0, 0]);
    expect(other).toBe(1);
    expect(once).toMatchObject({ ok: false, status: 422 });
  });

  it('documents the invoice NIF rule and the pending_transfer / cancelled statuses', () => {
    const tools = buildToolDefinitions(true);
    const submit = tools.find((tool) => tool.name === 'coverflex_submit_reimbursement');
    const put = tools.find((tool) => tool.name === 'coverflex_put_employee_orders_reimbursements_category_id');
    for (const tool of [submit, put]) {
      expect(tool?.description).toMatch(/product\.rules/);
      expect(tool?.description).toMatch(/receipt_tax_number/);
      expect(tool?.description).toMatch(/receipt_tax_number_type/);
      expect(tool?.description).toMatch(/company/);
      expect(tool?.description).toMatch(/technology/);
      expect(tool?.description).toMatch(/pending_transfer/);
      expect(tool?.description).toMatch(/cancelled/);
      expect(tool?.description).toMatch(/it-education/);
      expect(tool?.description).toMatch(/education-training/);
    }
    const cancel = tools.find((tool) => tool.name === 'coverflex_post_employee_orders_reimbursements_category_id_cancel');
    expect(cancel?.description).toMatch(/invalid sub status/);
    expect(cancel?.description).toMatch(/pending_approval/);
    expect(cancel?.description).toMatch(/10 seconds/);
  });
});
