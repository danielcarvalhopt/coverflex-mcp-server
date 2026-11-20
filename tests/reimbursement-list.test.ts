import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { CoverflexClient } from '../src/api/client.js';
import { cleanReimbursementList, parseTransferForOrder } from '../src/write/lists.js';
import { buildToolDefinitions, dispatchTool } from '../src/write/registry.js';

const BASE_URL = 'https://menhir-api.coverflex.com/api';
const server = setupServer();

const ORDER_A = 'AAAAAAAA-BBBB-4CCC-8DDD-EEEEEEEEEEEE';
const ORDER_B = 'BBBBBBBB-CCCC-4DDD-8EEE-FFFFFFFFFFFF';
const ORDER_C = 'CCCCCCCC-DDDD-4EEE-8FFF-000000000001';
const ORDER_D = 'DDDDDDDD-EEEE-4FFF-8000-000000000002';

function movement(input: {
  id: string;
  reference: string;
  orderId: string;
  cents: number;
  category?: string;
  description?: string;
}): Record<string, unknown> {
  return {
    id: input.id,
    name: 'Example Shop',
    status: 'on_hold',
    subcategory: 'reimbursement',
    category: input.category ?? 'technology',
    amount: { amount: input.cents, currency: 'EUR' },
    executed_at: '2024-05-01T00:00:00Z',
    merchant_name: 'Example Shop',
    description: input.description ?? `${input.reference} TRANSFER FOR ORDER ${input.orderId}`,
    invoice_number: 'INV-0001',
    balance_before: { amount: 1, currency: 'EUR' },
  };
}

function orderBody(input: {
  status: string;
  reference: string;
  purchased_at?: string;
  description?: string;
  wrap?: boolean;
}): Record<string, unknown> {
  const order: Record<string, unknown> = {
    status: input.status,
    reference: input.reference,
    invoice_number: 'INV-0001',
  };
  if (input.purchased_at) order.purchased_at = input.purchased_at;
  if (input.description) order.description = input.description;
  if (input.wrap === false) return order;
  return { order };
}

describe('reimbursement movement parsing', () => {
  it('lowercases the order UUID and keeps the movement reference', () => {
    expect(parseTransferForOrder(`CVFX00000001 TRANSFER FOR ORDER ${ORDER_A}`)).toEqual({
      movement_reference: 'CVFX00000001',
      order_id: ORDER_A.toLowerCase(),
    });
    expect(parseTransferForOrder('  CVFX00000002   TRANSFER FOR ORDER   bbbbbbbb-cccc-4ddd-8eee-ffffffffffff  ')).toEqual({
      movement_reference: 'CVFX00000002',
      order_id: 'bbbbbbbb-cccc-4ddd-8eee-ffffffffffff',
    });
    expect(parseTransferForOrder('rent transfer')).toEqual({
      movement_reference: null,
      order_id: null,
    });
    expect(parseTransferForOrder(null)).toEqual({
      movement_reference: null,
      order_id: null,
    });
  });

  it('renames movement status and leaves status in place until an order is known', () => {
    const cleaned = cleanReimbursementList({
      movements: {
        list: [
          movement({ id: 'mov_1', reference: 'CVFX00000001', orderId: ORDER_A, cents: 1050 }),
          {
            id: 'mov_plain',
            status: 'completed',
            description: 'not a transfer',
            category: 'technology',
            amount: { amount: 100, currency: 'EUR' },
          },
        ],
        page: 1,
        per_page: 25,
        total: 2,
      },
    });
    const rows = cleaned.reimbursements as Record<string, unknown>[];
    expect(rows[0]).toMatchObject({
      id: 'mov_1',
      status: 'on_hold',
      movement_status: 'on_hold',
      order_id: ORDER_A.toLowerCase(),
      movement_reference: 'CVFX00000001',
      category: 'technology',
    });
    expect(rows[0]).not.toHaveProperty('invoice_number');
    expect(rows[1]).toMatchObject({
      id: 'mov_plain',
      status: 'completed',
      movement_status: 'completed',
      order_id: null,
      movement_reference: null,
    });
  });
});

describe('coverflex_list_reimbursements order details', () => {
  let client: CoverflexClient;
  let tokenFilePath: string;

  beforeEach(() => {
    server.listen({ onUnhandledRequest: 'error' });
    tokenFilePath = join(tmpdir(), `reimb-list-${Date.now()}-${Math.random()}.json`);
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

  function useSession(): void {
    server.use(
      http.post(`${BASE_URL}/employee/sessions`, () => {
        return HttpResponse.json({ token: 'access', refresh_token: 'refresh' }, { status: 201 });
      }),
    );
  }

  it('parses the order id from the movement and does not fetch when details are off', async () => {
    let orderCalls = 0;
    useSession();
    server.use(
      http.get(`${BASE_URL}/employee/movements`, ({ request }) => {
        const url = new URL(request.url);
        expect(url.searchParams.get('filters[subcategory_in][]')).toBe('reimbursement');
        expect(url.searchParams.get('order_status')).toBeNull();
        expect(url.searchParams.get('reference')).toBeNull();
        return HttpResponse.json({
          movements: {
            list: [
              movement({ id: 'mov_1', reference: 'CVFX00000001', orderId: ORDER_A, cents: 1050 }),
              movement({
                id: 'mov_2',
                reference: 'CVFX00000002',
                orderId: ORDER_B,
                cents: 2000,
                description: 'not a transfer sentence',
              }),
            ],
            page: 1,
            per_page: 25,
            total: 2,
          },
        });
      }),
      http.get(`${BASE_URL}/employee/orders/reimbursements/:category/:orderId`, () => {
        orderCalls += 1;
        return HttpResponse.json({ order: { status: 'cancelled' } });
      }),
    );

    const result = await dispatchTool('coverflex_list_reimbursements', {
      include_order_details: false,
    }, client) as { ok: boolean; data: { reimbursements: Record<string, unknown>[] } };

    expect(orderCalls).toBe(0);
    expect(result.ok).toBe(true);
    expect(result.data.reimbursements[0]).toMatchObject({
      order_id: ORDER_A.toLowerCase(),
      movement_reference: 'CVFX00000001',
      movement_status: 'on_hold',
      status: 'on_hold',
    });
    expect(result.data.reimbursements[0]).not.toHaveProperty('order_status');
    expect(result.data.reimbursements[1]).toMatchObject({
      order_id: null,
      movement_reference: null,
      movement_status: 'on_hold',
      status: 'on_hold',
    });
  });

  it('replaces movement status with the reimbursement order status', async () => {
    const paths: string[] = [];
    useSession();
    server.use(
      http.get(`${BASE_URL}/employee/movements`, () => {
        return HttpResponse.json({
          movements: {
            list: [
              movement({ id: 'mov_1', reference: 'CVFX00000001', orderId: ORDER_A, cents: 1500 }),
              movement({ id: 'mov_2', reference: 'CVFX00000002', orderId: ORDER_B, cents: 2500 }),
              movement({ id: 'mov_3', reference: 'CVFX00000003', orderId: ORDER_C, cents: 3500, category: 'health-wellbeing' }),
              movement({ id: 'mov_4', reference: 'CVFX00000004', orderId: ORDER_D, cents: 4500 }),
            ],
            page: 1,
            per_page: 25,
            total: 4,
          },
        });
      }),
      http.get(`${BASE_URL}/employee/orders/reimbursements/:category/:orderId`, ({ request, params }) => {
        paths.push(new URL(request.url).pathname);
        const id = String(params.orderId);
        const orders: Record<string, Record<string, unknown>> = {
          [ORDER_A.toLowerCase()]: orderBody({
            status: 'cancelled',
            reference: 'ORDERREF0001',
            purchased_at: '2024-04-02',
            description: 'keyboard',
          }),
          [ORDER_B.toLowerCase()]: orderBody({
            status: 'cancelled',
            reference: 'ORDERREF0002',
            purchased_at: '2024-04-03',
            description: 'monitor',
          }),
          [ORDER_C.toLowerCase()]: orderBody({
            status: 'cancelled',
            reference: 'ORDERREF0003',
            purchased_at: '2024-04-04',
            description: 'headset',
          }),
          [ORDER_D.toLowerCase()]: orderBody({
            status: 'cancelled',
            reference: 'ORDERREF0004',
            wrap: false,
          }),
        };
        return HttpResponse.json(orders[id] ?? { order: {} });
      }),
    );

    const result = await dispatchTool('coverflex_list_reimbursements', {}, client) as {
      ok: boolean;
      data: { reimbursements: Record<string, unknown>[]; total: number };
    };

    expect(result.ok).toBe(true);
    expect(result.data.total).toBe(4);
    expect(paths).toEqual([
      `/api/employee/orders/reimbursements/technology/${ORDER_A.toLowerCase()}`,
      `/api/employee/orders/reimbursements/technology/${ORDER_B.toLowerCase()}`,
      `/api/employee/orders/reimbursements/health-wellbeing/${ORDER_C.toLowerCase()}`,
      `/api/employee/orders/reimbursements/technology/${ORDER_D.toLowerCase()}`,
    ]);
    expect(result.data.reimbursements.map((row) => row.status)).toEqual([
      'cancelled', 'cancelled', 'cancelled', 'cancelled',
    ]);
    expect(result.data.reimbursements.map((row) => row.movement_status)).toEqual([
      'on_hold', 'on_hold', 'on_hold', 'on_hold',
    ]);
    expect(result.data.reimbursements[0]).toMatchObject({
      order_id: ORDER_A.toLowerCase(),
      movement_reference: 'CVFX00000001',
      order_status: 'cancelled',
      order_reference: 'ORDERREF0001',
      purchased_at: '2024-04-02',
      description: 'keyboard',
    });
    expect(result.data.reimbursements[0]).not.toHaveProperty('invoice_number');
    expect(JSON.stringify(result.data.reimbursements[0])).not.toContain('INV-0001');
    expect(result.data.reimbursements[3]).toMatchObject({
      order_status: 'cancelled',
      order_reference: 'ORDERREF0004',
      description: `CVFX00000004 TRANSFER FOR ORDER ${ORDER_D}`,
    });
    expect(result.data.reimbursements[3]).not.toHaveProperty('purchased_at');
  });

  it('keeps a row when one order fetch fails', async () => {
    useSession();
    server.use(
      http.get(`${BASE_URL}/employee/movements`, () => {
        return HttpResponse.json({
          movements: {
            list: [
              movement({ id: 'mov_ok', reference: 'CVFX00000001', orderId: ORDER_A, cents: 1050 }),
              movement({ id: 'mov_bad', reference: 'CVFX00000002', orderId: ORDER_B, cents: 1050 }),
            ],
            page: 1,
            per_page: 25,
            total: 2,
          },
        });
      }),
      http.get(`${BASE_URL}/employee/orders/reimbursements/:category/:orderId`, ({ params }) => {
        if (String(params.orderId) === ORDER_B.toLowerCase()) {
          return HttpResponse.json({ error: 'missing' }, { status: 404 });
        }
        return HttpResponse.json(orderBody({
          status: 'cancelled',
          reference: 'ORDERREF0001',
          purchased_at: '2024-04-02',
          description: 'keyboard',
        }));
      }),
    );

    const result = await dispatchTool('coverflex_list_reimbursements', {}, client) as {
      ok: boolean;
      data: { reimbursements: Record<string, unknown>[] };
    };

    expect(result.ok).toBe(true);
    expect(result.data.reimbursements).toHaveLength(2);
    expect(result.data.reimbursements[0]).toMatchObject({
      id: 'mov_ok',
      status: 'cancelled',
      movement_status: 'on_hold',
      order_status: 'cancelled',
    });
    expect(result.data.reimbursements[1]).toMatchObject({
      id: 'mov_bad',
      status: 'on_hold',
      movement_status: 'on_hold',
      order_status: null,
    });
    expect(result.data.reimbursements[1].order_error).toEqual(expect.stringContaining('404'));
    expect(result.data.reimbursements[1]).not.toHaveProperty('order_reference');
  });

  it('filters the page by order status, amount in cents, and either reference', async () => {
    const orderCalls: string[] = [];
    useSession();
    server.use(
      http.get(`${BASE_URL}/employee/movements`, ({ request }) => {
        const url = new URL(request.url);
        expect(url.searchParams.get('page')).toBe('1');
        expect(url.searchParams.get('per_page')).toBe('25');
        expect(url.searchParams.has('amount_euros')).toBe(false);
        return HttpResponse.json({
          movements: {
            list: [
              movement({ id: 'mov_1', reference: 'CVFX00000001', orderId: ORDER_A, cents: 1050 }),
              movement({ id: 'mov_2', reference: 'CVFX00000002', orderId: ORDER_B, cents: 2000 }),
              movement({ id: 'mov_3', reference: 'CVFX00000003', orderId: ORDER_C, cents: 1050 }),
            ],
            page: 1,
            per_page: 25,
            total: 9,
          },
        });
      }),
      http.get(`${BASE_URL}/employee/orders/reimbursements/:category/:orderId`, ({ params }) => {
        orderCalls.push(String(params.orderId));
        const id = String(params.orderId);
        const orders: Record<string, Record<string, unknown>> = {
          [ORDER_A.toLowerCase()]: orderBody({
            status: 'cancelled',
            reference: 'ORDERREF0001',
            purchased_at: '2024-04-02',
            description: 'keyboard',
          }),
          [ORDER_B.toLowerCase()]: orderBody({
            status: 'pending_approval',
            reference: 'ORDERREF0002',
            purchased_at: '2024-04-03',
            description: 'monitor',
          }),
          [ORDER_C.toLowerCase()]: orderBody({
            status: 'cancelled',
            reference: 'ORDERREF0003',
            purchased_at: '2024-04-04',
            description: 'headset',
          }),
        };
        return HttpResponse.json(orders[id]);
      }),
    );

    const byStatus = await dispatchTool('coverflex_list_reimbursements', {
      order_status: 'cancelled',
    }, client) as { ok: boolean; data: { reimbursements: Record<string, unknown>[]; total: number } };
    expect(byStatus.ok).toBe(true);
    expect(byStatus.data.total).toBe(9);
    expect(byStatus.data.reimbursements.map((row) => row.id)).toEqual(['mov_1', 'mov_3']);

    const byMovementStatus = await dispatchTool('coverflex_list_reimbursements', {
      order_status: 'on_hold',
    }, client) as { data: { reimbursements: unknown[] } };
    expect(byMovementStatus.data.reimbursements).toEqual([]);

    const byStatuses = await dispatchTool('coverflex_list_reimbursements', {
      order_status: ['cancelled', 'pending_approval'],
    }, client) as { data: { reimbursements: Record<string, unknown>[] } };
    expect(byStatuses.data.reimbursements.map((row) => row.id)).toEqual(['mov_1', 'mov_2', 'mov_3']);

    const byAmount = await dispatchTool('coverflex_list_reimbursements', {
      amount_euros: 10.5,
    }, client) as { data: { reimbursements: Record<string, unknown>[] } };
    expect(byAmount.data.reimbursements.map((row) => row.id)).toEqual(['mov_1', 'mov_3']);

    const byOtherAmount = await dispatchTool('coverflex_list_reimbursements', {
      amount_euros: 10.51,
    }, client) as { data: { reimbursements: unknown[] } };
    expect(byOtherAmount.data.reimbursements).toEqual([]);

    const byMovementRef = await dispatchTool('coverflex_list_reimbursements', {
      reference: 'cvfx00000002',
    }, client) as { data: { reimbursements: Record<string, unknown>[] } };
    expect(byMovementRef.data.reimbursements.map((row) => row.id)).toEqual(['mov_2']);

    const byOrderRef = await dispatchTool('coverflex_list_reimbursements', {
      reference: 'orderref0001',
    }, client) as { data: { reimbursements: Record<string, unknown>[] } };
    expect(byOrderRef.data.reimbursements.map((row) => row.order_reference)).toEqual(['ORDERREF0001']);

    const combined = await dispatchTool('coverflex_list_reimbursements', {
      order_status: 'cancelled',
      amount_euros: 10.5,
      reference: 'ORDERREF0003',
    }, client) as { data: { reimbursements: Record<string, unknown>[] } };
    expect(combined.data.reimbursements.map((row) => row.id)).toEqual(['mov_3']);
    expect(orderCalls.length).toBeGreaterThan(0);
  });

  it('fetches order details a few at a time', async () => {
    const ids = [ORDER_A, ORDER_B, ORDER_C, ORDER_D, 'EEEEEEEE-FFFF-4000-8111-000000000003', 'FFFFFFFF-0000-4111-8222-000000000004'];
    let inFlight = 0;
    let maxInFlight = 0;
    useSession();
    server.use(
      http.get(`${BASE_URL}/employee/movements`, () => {
        return HttpResponse.json({
          movements: {
            list: ids.map((orderId, index) => movement({
              id: `mov_${index}`,
              reference: `CVFX0000000${index}`,
              orderId,
              cents: 1000 + index,
            })),
            total: ids.length,
          },
        });
      }),
      http.get(`${BASE_URL}/employee/orders/reimbursements/:category/:orderId`, async () => {
        inFlight += 1;
        maxInFlight = Math.max(maxInFlight, inFlight);
        await new Promise((resolve) => setTimeout(resolve, 40));
        inFlight -= 1;
        return HttpResponse.json(orderBody({
          status: 'cancelled',
          reference: 'ORDERREF0001',
        }));
      }),
    );

    const result = await dispatchTool('coverflex_list_reimbursements', {}, client) as {
      ok: boolean;
      data: { reimbursements: Record<string, unknown>[] };
    };
    expect(result.ok).toBe(true);
    expect(result.data.reimbursements).toHaveLength(ids.length);
    expect(result.data.reimbursements.every((row) => row.status === 'cancelled')).toBe(true);
    expect(maxInFlight).toBeGreaterThan(1);
    expect(maxInFlight).toBeLessThanOrEqual(4);
  });

  it('describes movement status, order status, and the missing invoice number', () => {
    const list = buildToolDefinitions(false).find((tool) => tool.name === 'coverflex_list_reimbursements');
    expect(list?.description).toMatch(/filters\[subcategory_in\]\[\]=reimbursement/);
    expect(list?.description).toMatch(/no list endpoint/);
    expect(list?.description).toMatch(/movement_status/);
    expect(list?.description).toMatch(/on_hold/);
    expect(list?.description).toMatch(/does not follow the reimbursement order/);
    expect(list?.description).toMatch(/Coverflex returns no invoice_number, so duplicate checks should use amount, date, and description/);
    expect(list?.inputSchema.properties.include_order_details).toMatchObject({ default: true });
    expect(list?.inputSchema.properties.order_status).toBeTruthy();
    expect(list?.inputSchema.properties.amount_euros).toBeTruthy();
    expect(list?.inputSchema.properties.reference).toBeTruthy();
  });
});
