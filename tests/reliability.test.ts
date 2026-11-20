import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { delay, http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CoverflexClient } from '../src/api/client.js';
import { buildToolDefinitions, dispatchTool } from '../src/write/registry.js';
import { toolPolicy } from '../src/write/policy.js';

const api = 'https://coverflex-fixture.invalid/api';
const server = setupServer();
const options = {
  email: 'fixture@example.invalid',
  password: 'fixture-password',
  baseUrl: api,
};
const approval = { approve: async () => true };
const financePolicy = toolPolicy({ COVERFLEX_WRITE_GROUPS: 'finance', COVERFLEX_ENABLE_EXPERIMENTAL: 'true' });

describe('tool policy and write outcomes', () => {
  let dir: string;
  let client: CoverflexClient;
  let tokenFilePath: string;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'coverflex-reliability-'));
    tokenFilePath = join(dir, 'tokens.json');
    server.listen({ onUnhandledRequest: 'error' });
    server.use(http.post(`${api}/employee/sessions`, () =>
      HttpResponse.json({ token: 'access', refresh_token: 'refresh' }, { status: 201 })));
    client = new CoverflexClient({ ...options, tokenFilePath });
  });

  afterEach(async () => {
    server.resetHandlers();
    server.close();
    await rm(dir, { recursive: true, force: true });
  });

  it('selects verified tools by market and still describes the hidden ones', async () => {
    const policy = toolPolicy({});
    const names = buildToolDefinitions(false, policy).map(({ name }) => name);
    expect(names).toContain('coverflex_get_employee_pockets');
    expect(names).not.toContain('coverflex_get_employee_charges');
    expect(await dispatchTool('coverflex_get_employee_charges', {}, {} as CoverflexClient, false, { policy }))
      .toMatchObject({ code: 'EXPERIMENTAL_DISABLED' });
    const catalog = await dispatchTool('coverflex_tool_catalog', { market: 'de' }, {} as CoverflexClient, false, { policy });
    expect(catalog).toMatchObject({ data: expect.arrayContaining([
      expect.objectContaining({
        name: 'coverflex_get_employee_pockets', status: 'experimental', market: 'DE', available: false, last_verified: null,
      }),
    ]) });
  });

  it('requires both the write switch and a matching group', async () => {
    const policy = toolPolicy({ COVERFLEX_WRITE_GROUPS: 'reimbursements' });
    const names = buildToolDefinitions(true, policy).map(({ name }) => name);
    expect(names).toContain('coverflex_submit_reimbursement');
    expect(names).not.toContain('coverflex_patch_employee_card_lock_id');
    expect(await dispatchTool('coverflex_patch_employee_card_lock_id', { id: 'card', confirm: true },
      {} as CoverflexClient, true, { ...approval, policy })).toMatchObject({ code: 'WRITE_DISABLED' });
    expect(buildToolDefinitions(false, policy).map(({ name }) => name)).not.toContain('coverflex_submit_reimbursement');
    expect(() => toolPolicy({ COVERFLEX_WRITE_GROUPS: 'unknown' })).toThrow(/COVERFLEX_WRITE_GROUPS/);
  });

  it('validates movement pagination without contacting the API', async () => {
    const fixture = {} as CoverflexClient;
    for (const [name, args] of [
      ['coverflex_get_employee_movements', { query: { page: 0 } }],
      ['coverflex_list_reimbursements', { per_page: 101 }],
    ] as const) {
      const result = await dispatchTool(name, args, fixture, false, { policy: toolPolicy({}) });
      expect(result).toMatchObject({ code: 'INVALID_INPUT', error: expect.stringMatching(/page/) });
    }
  });

  it('reports a read timeout with a stable code', async () => {
    const timed = new CoverflexClient({ ...options, tokenFilePath, timeoutMs: 200 });
    await timed.initialize();
    server.use(http.get(`${api}/employee/pockets`, async () => {
      await delay(500);
      return HttpResponse.json([]);
    }));
    expect(await dispatchTool('coverflex_get_employee_pockets', {}, timed)).toMatchObject({ ok: false, code: 'TIMEOUT' });
  });

  it.each([undefined, 503])('preserves an uncertain draft and idempotency key without retrying (%s)', async (status) => {
    const put = vi.fn(() => status
      ? HttpResponse.json({ error: 'unavailable' }, { status })
      : HttpResponse.error());
    server.use(http.put(`${api}/employee/orders/reimbursements/technology/draft`, put));
    const result = await dispatchTool('coverflex_submit_reimbursement', {
      order_id: 'draft', category: 'technology', amount_euros: 12.34, purchased_at: '2025-01-01',
      idempotency_key: 'idempotency-fixture', confirm: true,
    }, client, true, {
      ...approval, policy: toolPolicy({ COVERFLEX_WRITE_GROUPS: 'reimbursements' }),
    });
    expect(result).toMatchObject({
      ok: false, code: 'WRITE_OUTCOME_UNKNOWN', order_id: 'draft', idempotency_key: 'idempotency-fixture',
      ...(status ? { status } : {}),
    });
    expect(put).toHaveBeenCalledTimes(1);
  });

  it('reports the draft and key if an approved SCA replay loses its response', async () => {
    const put = vi.fn(({ request }) => request.headers.has('x-coverflex-sca-token')
      ? HttpResponse.error()
      : HttpResponse.json({ operation_id: 'fixture', otp_channel: 'sms' }, {
        status: 401, headers: { 'WWW-Authenticate': 'SCA claim=reimbursement' },
      }));
    server.use(http.put(`${api}/employee/orders/reimbursements/technology/draft`, put),
      http.post(`${api}/employee/sca/authenticate`, () => HttpResponse.json({ token: 'sca-fixture' })));
    const result = await dispatchTool('coverflex_submit_reimbursement', {
      order_id: 'draft', category: 'technology', amount_euros: 12.34, purchased_at: '2025-01-01',
      idempotency_key: 'idempotency-fixture', confirm: true,
    }, client, true, {
      ...approval, policy: toolPolicy({ COVERFLEX_WRITE_GROUPS: 'reimbursements' }),
    });
    expect(result).toMatchObject({ code: 'SCA_REQUIRED', order_id: 'draft', operation_id: 'fixture' });
    expect(await dispatchTool('coverflex_sca_submit_otp', { otp: '123456', operation_id: 'fixture' }, client))
      .toMatchObject({ code: 'WRITE_OUTCOME_UNKNOWN', order_id: 'draft', idempotency_key: 'idempotency-fixture' });
    expect(put).toHaveBeenCalledTimes(2);
  });

  it('never follows a redirect for an approved write', async () => {
    const send = vi.fn(() => HttpResponse.json({ sent: true }));
    server.use(
      http.post(`${api}/employee/orders/donations`, () =>
        new HttpResponse(null, { status: 307, headers: { Location: `${api}/relocated` } })),
      http.post(`${api}/relocated`, send),
    );
    expect(await dispatchTool('coverflex_post_employee_orders_donations', {
      confirm: true, body: { amount: 100, establishment_id: 'fixture' },
    }, client, true, { ...approval, policy: financePolicy }))
      .toMatchObject({ ok: false, code: 'WRITE_OUTCOME_UNKNOWN' });
    expect(send).not.toHaveBeenCalled();
  });

  it('asks for fresh approval when financial request details change', async () => {
    const send = vi.fn(() => HttpResponse.json({ sent: true }));
    server.use(http.post(`${api}/employee/orders/donations`, send));
    const approve = vi.fn().mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    const name = 'coverflex_post_employee_orders_donations';
    const body = { amount: 100, establishment_id: 'recipient-fixture' };
    const options = { policy: financePolicy, approve };
    expect(await dispatchTool(name, { confirm: true, body }, client, true, options)).toMatchObject({ ok: true });
    expect(await dispatchTool(name, { confirm: true, body: { ...body, amount: 200, establishment_id: 'other-fixture' } },
      client, true, options)).toMatchObject({ code: 'APPROVAL_DECLINED' });
    expect(approve.mock.calls[0][0]).toContain('recipient-fixture');
    expect(approve.mock.calls[1][0]).toContain('other-fixture');
    expect(approve.mock.calls[1][0]).toContain('200');
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('blocks approved business writes and device trust in the validation client', async () => {
    const live = new CoverflexClient({ ...options, tokenFilePath, readOnly: true });
    const send = vi.fn(() => HttpResponse.json({ sent: true }));
    const trust = vi.fn(() => HttpResponse.json({ token: 'unexpected' }));
    server.use(http.post(`${api}/employee/orders/donations`, send),
      http.post(`${api}/employee/sessions/trust-user-agent`, trust));
    expect(await dispatchTool('coverflex_post_employee_orders_donations', {
      confirm: true, body: { amount: 100, establishment_id: 'fixture' },
    }, live, true, { ...approval, policy: financePolicy })).toMatchObject({ code: 'WRITE_DISABLED' });
    await expect(live.trustUserAgent()).rejects.toMatchObject({ code: 'WRITE_DISABLED' });
    expect(send).not.toHaveBeenCalled();
    expect(trust).not.toHaveBeenCalled();
  });

  it('accepts a login OTP in read-only mode without trusting the device', async () => {
    const live = new CoverflexClient({ ...options, tokenFilePath, readOnly: true });
    const trust = vi.fn(() => HttpResponse.json({ token: 'unexpected' }));
    server.use(http.post(`${api}/employee/sessions/trust-user-agent`, trust));

    await expect(dispatchTool('coverflex_submit_otp', { otp: '123456' }, live))
      .resolves.toEqual({ ok: true, data: { submitted: true, user_agent_trusted: false } });
    expect(live.isAuthenticated()).toBe(true);
    expect(trust).not.toHaveBeenCalled();
  });
});
