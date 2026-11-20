import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { CoverflexClient } from '../src/api/client.js';
import { buildToolDefinitions, dispatchTool } from '../src/write/registry.js';

const BASE_URL = 'https://menhir-api.coverflex.com/api';
const server = setupServer();

function jwt(exp: number): string {
  const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(JSON.stringify({ exp })).toString('base64url');
  return `${header}.${payload}.sig`;
}

describe('live PT fixes', () => {
  let client: CoverflexClient;
  let tokenFilePath: string;

  beforeEach(() => {
    server.listen({ onUnhandledRequest: 'error' });
    tokenFilePath = join(tmpdir(), `live-${Date.now()}-${Math.random()}.json`);
    client = new CoverflexClient({
      email: 'pt@example.com',
      password: 'secret',
      tokenFilePath,
    });
  });

  afterEach(async () => {
    server.resetHandlers();
    server.close();
    await fs.unlink(tokenFilePath).catch(() => undefined);
  });

  it('stops on a 202 login and tells the tool to call coverflex_submit_otp', async () => {
    let sessions = 0;
    let reads = 0;
    server.use(
      http.post(`${BASE_URL}/employee/sessions`, () => {
        sessions += 1;
        return HttpResponse.json(
          { otp_channel: 'sms', phone_last_digits: '000' },
          { status: 202 }
        );
      }),
      http.get(`${BASE_URL}/employee/pockets`, () => {
        reads += 1;
        return HttpResponse.json({ error: 'no' }, { status: 401 });
      })
    );

    const [first, second] = await Promise.all([
      dispatchTool('coverflex_get_employee_pockets', {}, client),
      dispatchTool('coverflex_get_employee_company', {}, client),
    ]) as [{
      ok: boolean;
      otp_required?: boolean;
      otp_channel?: string;
      phone_last_digits?: string;
      error: string;
    }, unknown];

    expect(first.ok).toBe(false);
    expect(first.otp_required).toBe(true);
    expect(first.otp_channel).toBe('sms');
    expect(first.phone_last_digits).toBe('000');
    expect(first.error).toMatch(/coverflex_submit_otp/);
    expect(second).toMatchObject({ otp_required: true, otp_channel: 'sms', phone_last_digits: '000' });
    expect(sessions).toBe(1);
    expect(reads).toBe(0);
  });

  it('submits OTP without a prior login, then trusts the user agent', async () => {
    let loginBody: Record<string, unknown> = {};
    server.use(
      http.post(`${BASE_URL}/employee/sessions`, async ({ request }) => {
        loginBody = await request.json() as Record<string, unknown>;
        return HttpResponse.json(
          { token: 'otp_token', refresh_token: 'otp_refresh' },
          { status: 201 }
        );
      }),
      http.post(`${BASE_URL}/employee/sessions/trust-user-agent`, ({ request }) => {
        expect(request.headers.get('Authorization')).toBe('Bearer otp_token');
        return HttpResponse.json(
          { token: 'trusted_token', refresh_token: 'trusted_refresh', user_agent_token: 'ua_000' },
          { status: 201 }
        );
      })
    );

    const result = await dispatchTool('coverflex_submit_otp', { otp: '112233' }, client);
    expect(loginBody).toEqual({ email: 'pt@example.com', password: 'secret', otp: '112233' });
    expect(result).toEqual({ ok: true, data: { submitted: true, user_agent_trusted: true } });
    const saved = JSON.parse(await fs.readFile(tokenFilePath, 'utf-8'));
    expect(saved).toEqual({
      email: 'pt@example.com',
      baseUrl: BASE_URL,
      token: 'trusted_token',
      refresh_token: 'trusted_refresh',
      user_agent_token: 'ua_000',
    });
  });

  it('keeps an upstream authentication error body out of tool results', async () => {
    server.use(http.post(`${BASE_URL}/employee/sessions`, () =>
      HttpResponse.json({ token: 'unexpected-test-token', error: 'upstream detail' }, { status: 403 })));

    const result = await dispatchTool('coverflex_submit_otp', { otp: '112233' }, client);
    expect(result).toEqual({ ok: false, code: 'ACCESS_DENIED', status: 403, body: null, error: 'OTP submission failed with status 403' });
  });

  it('includes HTTP status and the parsed error body', async () => {
    server.use(
      http.post(`${BASE_URL}/employee/sessions`, () => {
        return HttpResponse.json({ token: 'access', refresh_token: 'refresh' }, { status: 201 });
      }),
      http.get(`${BASE_URL}/employee/company`, () => {
        return HttpResponse.json({ errors: { base: ['missing company'] } }, { status: 404 });
      })
    );

    const result = await dispatchTool('coverflex_get_employee_company', {}, client);
    expect(result).toMatchObject({
      ok: false,
      status: 404,
      body: { errors: { base: ['missing company'] } },
    });
    expect((result as { error: string }).error).toMatch(/404/);
    expect((result as { error: string }).error).toMatch(/missing company/);
  });

  it('passes a query object through on GET tools', async () => {
    server.use(
      http.post(`${BASE_URL}/employee/sessions`, () => {
        return HttpResponse.json({ token: 'access', refresh_token: 'refresh' }, { status: 201 });
      }),
      http.get(`${BASE_URL}/employee/welfare/allocations/count`, ({ request }) => {
        const url = new URL(request.url);
        expect(url.searchParams.get('status')).toBe('pending_invoice');
        return HttpResponse.json({ count: 2 });
      }),
      http.get(`${BASE_URL}/v2/employee/cms/query`, ({ request }) => {
        const url = new URL(request.url);
        expect(url.searchParams.get('query')).toBe('*[_type == "page"]');
        expect(url.searchParams.get('actor')).toBe('employee');
        expect(url.searchParams.get('language')).toBe('pt-PT');
        expect(url.searchParams.get('market')).toBe('pt');
        return HttpResponse.json({ result: [] });
      })
    );

    const count = await dispatchTool('coverflex_get_employee_welfare_allocations_count', {
      query: { status: 'pending_invoice' },
    }, client);
    expect(count).toEqual({ ok: true, data: { count: 2 } });

    const cms = await dispatchTool('coverflex_get_v2_employee_cms_query', {
      query: { query: '*[_type == "page"]', actor: 'employee', language: 'pt-PT', market: 'pt' },
    }, client);
    expect(cms).toEqual({ ok: true, data: { result: [] } });
  });

  it('renews with the live 200 data.access_token shape and keeps user_agent_token', async () => {
    await fs.writeFile(tokenFilePath, JSON.stringify({
      email: 'pt@example.com',
      baseUrl: BASE_URL,
      token: 'stale-access',
      refresh_token: 'stale-refresh',
      user_agent_token: 'ua-90d',
    }));
    let renewBody = 'unset';
    server.use(
      http.post(`${BASE_URL}/employee/sessions/renew`, async ({ request }) => {
        expect(request.headers.get('Authorization')).toBe('Bearer stale-refresh');
        renewBody = await request.text();
        return HttpResponse.json(
          { data: { access_token: 'access-30m', refresh_token: 'refresh-7d' } },
          { status: 200 }
        );
      }),
      http.get(`${BASE_URL}/employee/pockets`, () => {
        return HttpResponse.json({ error: 'unauthorized' }, { status: 401 });
      }),
      http.get(`${BASE_URL}/employee/company`, ({ request }) => {
        expect(request.headers.get('Authorization')).toBe('Bearer access-30m');
        return HttpResponse.json({ id: 'co' });
      })
    );

    const first = await dispatchTool('coverflex_get_employee_pockets', {}, client) as { status?: number };
    expect(first.status).toBe(401);
    expect(renewBody).toBe('');
    const saved = JSON.parse(await fs.readFile(tokenFilePath, 'utf-8'));
    expect(saved).toEqual({
      email: 'pt@example.com',
      baseUrl: BASE_URL,
      token: 'access-30m',
      refresh_token: 'refresh-7d',
      user_agent_token: 'ua-90d',
    });

    const second = await dispatchTool('coverflex_get_employee_company', {}, client);
    expect(second).toEqual({ ok: true, data: { id: 'co' } });
  });

  it('does not mark the session expired when charges stays 401 after a successful renew', async () => {
    let sessions = 0;
    let renews = 0;
    server.use(
      http.post(`${BASE_URL}/employee/sessions`, () => {
        sessions += 1;
        return HttpResponse.json({ token: 'access', refresh_token: 'refresh' }, { status: 201 });
      }),
      http.post(`${BASE_URL}/employee/sessions/renew`, () => {
        renews += 1;
        return HttpResponse.json(
          { data: { access_token: 'access_2', refresh_token: 'refresh_2' } },
          { status: 200 }
        );
      }),
      http.get(`${BASE_URL}/employee/charges`, () => {
        return HttpResponse.json({ error: { message: 'Invalid token' } }, { status: 401 });
      }),
      http.get(`${BASE_URL}/employee/pockets`, ({ request }) => {
        expect(request.headers.get('Authorization')).toBe('Bearer access_2');
        return HttpResponse.json([{ id: 'meals' }]);
      })
    );

    const charges = await dispatchTool('coverflex_get_employee_charges', {}, client) as {
      ok: boolean;
      status?: number;
      body?: unknown;
      error: string;
    };
    expect(charges.ok).toBe(false);
    expect(charges.status).toBe(401);
    expect(charges.body).toEqual({ error: { message: 'Invalid token' } });
    expect(charges.error).not.toMatch(/session expired/);
    expect(sessions).toBe(1);
    expect(renews).toBe(1);

    const pockets = await dispatchTool('coverflex_get_employee_pockets', {}, client);
    expect(pockets).toEqual({ ok: true, data: [{ id: 'meals' }] });
    expect(sessions).toBe(1);
    expect(renews).toBe(1);
  });

  it('falls back to a silent trusted-device login when renew fails', async () => {
    await fs.writeFile(tokenFilePath, JSON.stringify({
      email: 'pt@example.com',
      baseUrl: BASE_URL,
      token: 'stale',
      refresh_token: 'stale_refresh',
      user_agent_token: 'ua-trusted',
    }));
    let sessions = 0;
    let loginBody: Record<string, unknown> = {};
    server.use(
      http.post(`${BASE_URL}/employee/sessions/renew`, () => {
        return HttpResponse.json({ error: 'expired' }, { status: 401 });
      }),
      http.post(`${BASE_URL}/employee/sessions`, async ({ request }) => {
        sessions += 1;
        loginBody = await request.json() as Record<string, unknown>;
        return HttpResponse.json(
          { token: 'silent-access', refresh_token: 'silent-refresh' },
          { status: 201 }
        );
      }),
      http.get(`${BASE_URL}/employee/pockets`, ({ request }) => {
        if (request.headers.get('Authorization') !== 'Bearer silent-access') {
          return HttpResponse.json({ error: 'unauthorized' }, { status: 401 });
        }
        return HttpResponse.json([{ id: 'meals' }]);
      })
    );

    const result = await dispatchTool('coverflex_get_employee_pockets', {}, client);
    expect(loginBody).toEqual({
      email: 'pt@example.com',
      password: 'secret',
      user_agent_token: 'ua-trusted',
    });
    expect(result).toEqual({ ok: true, data: [{ id: 'meals' }] });
    expect(sessions).toBe(1);
    const saved = JSON.parse(await fs.readFile(tokenFilePath, 'utf-8'));
    expect(saved.user_agent_token).toBe('ua-trusted');
    expect(saved.token).toBe('silent-access');
  });

  it('reports otp_required once when the trusted-device login returns 202', async () => {
    await fs.writeFile(tokenFilePath, JSON.stringify({
      email: 'pt@example.com',
      baseUrl: BASE_URL,
      token: 'stale',
      refresh_token: 'stale_refresh',
      user_agent_token: 'ua-trusted',
    }));
    let sessions = 0;
    server.use(
      http.post(`${BASE_URL}/employee/sessions/renew`, () => {
        return HttpResponse.json({ error: 'expired' }, { status: 401 });
      }),
      http.post(`${BASE_URL}/employee/sessions`, () => {
        sessions += 1;
        return HttpResponse.json(
          { otp_channel: 'sms', phone_last_digits: '000' },
          { status: 202 }
        );
      }),
      http.get(`${BASE_URL}/employee/pockets`, () => {
        return HttpResponse.json({ error: 'unauthorized' }, { status: 401 });
      })
    );

    const first = await dispatchTool('coverflex_get_employee_pockets', {}, client) as {
      otp_required?: boolean;
      otp_channel?: string;
      phone_last_digits?: string;
    };
    expect(first.otp_required).toBe(true);
    expect(first.otp_channel).toBe('sms');
    expect(first.phone_last_digits).toBe('000');
    expect(sessions).toBe(1);

    const second = await dispatchTool('coverflex_get_employee_pockets', {}, client) as { otp_required?: boolean };
    expect(second.otp_required).toBe(true);
    expect(sessions).toBe(1);
  });

  it('does not send an SMS login when renew fails and there is no user_agent_token', async () => {
    await fs.writeFile(tokenFilePath, JSON.stringify({
      email: 'pt@example.com',
      baseUrl: BASE_URL,
      token: 'stale',
      refresh_token: 'stale_refresh',
    }));
    let sessions = 0;
    server.use(
      http.post(`${BASE_URL}/employee/sessions`, () => {
        sessions += 1;
        return HttpResponse.json(
          { otp_channel: 'sms', phone_last_digits: '000' },
          { status: 202 }
        );
      }),
      http.post(`${BASE_URL}/employee/sessions/renew`, () => {
        return HttpResponse.json({ error: 'expired' }, { status: 401 });
      }),
      http.get(`${BASE_URL}/employee/pockets`, () => {
        return HttpResponse.json({ error: 'unauthorized' }, { status: 401 });
      })
    );

    const result = await dispatchTool('coverflex_get_employee_pockets', {}, client) as { error: string; status?: number };
    expect(result.error).toMatch(/session expired, OTP may be required/);
    expect(result.status).toBe(401);
    expect(sessions).toBe(0);

    await dispatchTool('coverflex_get_employee_pockets', {}, client);
    expect(sessions).toBe(0);
  });

  it('renews before the call when the access token expires within 60 seconds', async () => {
    const expiring = jwt(Math.floor(Date.now() / 1000) + 30);
    const fresh = jwt(Math.floor(Date.now() / 1000) + 30 * 60);
    await fs.writeFile(tokenFilePath, JSON.stringify({
      email: 'pt@example.com',
      baseUrl: BASE_URL,
      token: expiring,
      refresh_token: 'refresh-7d',
      user_agent_token: 'ua-90d',
    }));
    let renews = 0;
    server.use(
      http.post(`${BASE_URL}/employee/sessions/renew`, async ({ request }) => {
        renews += 1;
        expect(await request.text()).toBe('');
        expect(request.headers.get('Authorization')).toBe('Bearer refresh-7d');
        return HttpResponse.json(
          { data: { access_token: fresh, refresh_token: 'refresh-rotated' } },
          { status: 200 }
        );
      }),
      http.get(`${BASE_URL}/employee/pockets`, ({ request }) => {
        expect(request.headers.get('Authorization')).toBe(`Bearer ${fresh}`);
        return HttpResponse.json([{ id: 'meals' }]);
      })
    );

    const results = await Promise.all([
      dispatchTool('coverflex_get_employee_pockets', {}, client),
      dispatchTool('coverflex_get_employee_pockets', {}, client),
    ]);
    expect(results).toEqual(Array(2).fill({ ok: true, data: [{ id: 'meals' }] }));
    expect(renews).toBe(1);
    const saved = JSON.parse(await fs.readFile(tokenFilePath, 'utf-8'));
    expect(saved.token).toBe(fresh);
    expect(saved.refresh_token).toBe('refresh-rotated');
    expect(saved.user_agent_token).toBe('ua-90d');
  });

  it('retries a late 401 with the newer token without renewing it again', async () => {
    let slowStarted!: () => void;
    let releaseSlow!: () => void;
    const started = new Promise<void>((resolve) => { slowStarted = resolve; });
    const release = new Promise<void>((resolve) => { releaseSlow = resolve; });
    let renews = 0;
    server.use(
      http.post(`${BASE_URL}/employee/sessions`, () => HttpResponse.json({
        token: 'stale', refresh_token: 'single-use',
      }, { status: 201 })),
      http.post(`${BASE_URL}/employee/sessions/renew`, ({ request }) => {
        renews += 1;
        expect(request.headers.get('Authorization')).toBe('Bearer single-use');
        return HttpResponse.json({ token: 'fresh', refresh_token: 'rotated' });
      }),
      http.get(`${BASE_URL}/employee/company`, async ({ request }) => {
        if (request.headers.get('Authorization') === 'Bearer fresh') return HttpResponse.json({ id: 'company' });
        slowStarted();
        await release;
        return HttpResponse.json({ error: 'expired' }, { status: 401 });
      }),
      http.get(`${BASE_URL}/employee/pockets`, ({ request }) =>
        request.headers.get('Authorization') === 'Bearer fresh'
          ? HttpResponse.json([])
          : HttpResponse.json({ error: 'expired' }, { status: 401 })),
    );

    const slow = dispatchTool('coverflex_get_employee_company', {}, client);
    await started;
    try {
      await expect(dispatchTool('coverflex_get_employee_pockets', {}, client)).resolves.toEqual({ ok: true, data: [] });
    } finally {
      releaseSlow();
    }
    await expect(slow).resolves.toEqual({ ok: true, data: { id: 'company' } });
    expect(renews).toBe(1);
  });

  it('returns the transaction_history SCA claim from movements history', async () => {
    server.use(
      http.post(`${BASE_URL}/employee/sessions`, () => {
        return HttpResponse.json({ token: 'access', refresh_token: 'refresh' }, { status: 201 });
      }),
      http.get(`${BASE_URL}/employee/movements/history`, () => {
        return HttpResponse.json(
          { otp_channel: 'sms', operation_id: 'op_hist', send_to: '**000' },
          { status: 401, headers: { 'WWW-Authenticate': 'SCA claim=transaction_history' } }
        );
      })
    );

    const result = await dispatchTool('coverflex_get_employee_movements_history', {}, client);
    expect(result).toMatchObject({
      sca_required: true,
      action: 'transaction_history',
      otp_channel: 'sms',
      operation_id: 'op_hist',
      send_to: '**000',
      http_status: 401,
    });
  });

  it('documents live response shapes, PT 404s, mobile-only card calls, and known query keys', () => {
    const tools = buildToolDefinitions(false);
    const byName = new Map(tools.map((tool) => [tool.name, tool]));

    const ordersDetail = byName.get('coverflex_get_employee_orders_category_id');
    expect(ordersDetail?.description).toMatch(/reimbursements\/:category\/:id/);
    expect(ordersDetail?.description).toMatch(/coverflex_get_employee_orders_reimbursements_category_id/);
    expect(ordersDetail?.inputSchema.properties.query).toBeTruthy();

    const ordersList = byName.get('coverflex_get_employee_orders_category');
    expect(ordersList?.description).toMatch(/technology/);
    expect(ordersList?.description).toMatch(/retirement-investment/);

    expect(byName.get('coverflex_get_employee_operations_id')?.description).toMatch(/\{operation:\{\.\.\.\}\}/);
    expect(byName.get('coverflex_get_v2_employee_operations_id')?.description).toMatch(/top level/);
    expect(byName.get('coverflex_get_employee_userId')?.description).toMatch(/accounts\[\]\.id/);
    expect(byName.get('coverflex_get_employee_userId')?.description).toMatch(/owner_id/);

    for (const name of [
      'coverflex_get_employee_credits_config_auto_recharge',
      'coverflex_get_employee_salary_ewa_requests',
      'coverflex_get_employee_flexible_benefits_benefits_slug_summary',
    ]) {
      expect(byName.get(name)?.description).toMatch(/unverified: returned 404 in live test \(PT account\)/);
    }
    expect(byName.get('coverflex_get_employee_compensation')?.description).toMatch(/live test returned 400/);
    expect(byName.get('coverflex_get_employee_flexible_benefits_rollover')?.description).toMatch(/live test returned 400/);

    for (const name of [
      'coverflex_get_employee_card_apple_wallet_extension_token',
      'coverflex_get_employee_card_time_based_otp',
    ]) {
      expect(byName.get(name)?.description).toMatch(/mobile-app only/);
    }

    const welfare = byName.get('coverflex_get_employee_welfare_allocations_count');
    expect(welfare?.description).toMatch(/pending_invoice/);
    expect(welfare?.description).toMatch(/Known value: pending_invoice/);
    expect(welfare?.inputSchema.properties.status).toBeTruthy();
    const list = byName.get('coverflex_list_reimbursements');
    expect(list?.description).toMatch(/filters\[subcategory_in\]\[\]=reimbursement/);
    expect(list?.description).toMatch(/no list endpoint/);
    expect(byName.get('coverflex_get_v2_employee_cms_query')?.description).toMatch(/GROQ/);
    expect(byName.get('coverflex_get_employee_movements')?.description).toMatch(/filters\[movement_from\]/);
    expect(byName.get('coverflex_get_employee_operations')?.description).toMatch(/per_page/);
    expect(byName.get('coverflex_get_v2_employee_operations')?.description).toMatch(/results_per_page/);
    expect(byName.get('coverflex_get_employee_establishments')?.description).toMatch(/filters\[type_slug\]/);
    expect(byName.get('coverflex_get_employee_reimbursements_reimbursable_items')?.description).toMatch(/filters\[name\]/);
    expect(byName.get('coverflex_get_employee_pension_funds')?.description).toMatch(/filters\[search\]/);
    expect(byName.get('coverflex_get_employee_savings')?.description).toMatch(/month/);
    expect(byName.get('coverflex_get_v2_employee_forms_id')?.description).toMatch(/product_id/);
    expect(byName.get('coverflex_get_employee_charges')?.description).toMatch(
      /returns 401 Invalid token for web-channel tokens in live test \(PT\); probably mobile-only or needs another auth/
    );
  });

  it('lists reimbursements from movements with paging and a cleaned row', async () => {
    let seen = '';
    server.use(
      http.post(`${BASE_URL}/employee/sessions`, () => {
        return HttpResponse.json({ token: 'access', refresh_token: 'refresh' }, { status: 201 });
      }),
      http.get(`${BASE_URL}/employee/movements`, ({ request }) => {
        const url = new URL(request.url);
        seen = url.search;
        expect(url.searchParams.get('filters[subcategory_in][]')).toBe('reimbursement');
        expect(url.searchParams.get('page')).toBe('2');
        expect(url.searchParams.get('per_page')).toBe('25');
        return HttpResponse.json({
          movements: {
            list: [{
              id: 'mov_1',
              name: 'Fnac',
              status: 'completed',
              subcategory: 'reimbursement',
              category: 'technology',
              amount: { amount: 123, currency: 'EUR' },
              executed_at: '2024-05-01T00:00:00Z',
              merchant_name: 'Fnac',
              pocket_id: 'pock_1',
              invoice_number: 'should-drop',
              balance_before: { amount: 1, currency: 'EUR' },
            }],
            page: 2,
            per_page: 25,
            total: 179,
          },
        });
      })
    );

    const result = await dispatchTool('coverflex_list_reimbursements', { page: 2 }, client);
    expect(seen).toContain('filters%5Bsubcategory_in%5D%5B%5D=reimbursement');
    expect(result).toEqual({
      ok: true,
      data: {
        reimbursements: [{
          id: 'mov_1',
          name: 'Fnac',
          status: 'completed',
          subcategory: 'reimbursement',
          category: 'technology',
          amount: { amount: 123, currency: 'EUR' },
          executed_at: '2024-05-01T00:00:00Z',
          merchant_name: 'Fnac',
          pocket_id: 'pock_1',
          order_id: null,
          movement_reference: null,
          movement_status: 'completed',
        }],
        page: 2,
        per_page: 25,
        total: 179,
      },
    });
  });

  it('sends status=pending_invoice on the welfare allocations count tool', async () => {
    server.use(
      http.post(`${BASE_URL}/employee/sessions`, () => {
        return HttpResponse.json({ token: 'access', refresh_token: 'refresh' }, { status: 201 });
      }),
      http.get(`${BASE_URL}/employee/welfare/allocations/count`, ({ request }) => {
        const url = new URL(request.url);
        expect(url.searchParams.get('status')).toBe('pending_invoice');
        return HttpResponse.json({ count: 3 });
      })
    );

    const result = await dispatchTool(
      'coverflex_get_employee_welfare_allocations_count',
      { status: 'pending_invoice' },
      client
    );
    expect(result).toEqual({ ok: true, data: { count: 3 } });
  });
});
