const MOVEMENT_FIELDS = [
  'id',
  'name',
  'status',
  'type',
  'description',
  'category',
  'subcategory',
  'amount',
  'is_debit',
  'pocket_id',
  'executed_at',
  'merchant_name',
] as const;

/** Movement description: "<MOVEMENT_REF> TRANSFER FOR ORDER <UUID>". The UUID is normalised to lowercase. */
const TRANSFER_FOR_ORDER =
  /^(\S+)\s+TRANSFER FOR ORDER\s+([0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12})$/;

/** Parallel order-detail calls. Enough to finish a page without bursting the API. */
const ORDER_DETAIL_CONCURRENCY = 4;

export interface ReimbursementListQuery {
  page?: number;
  per_page?: number;
  pocket_id?: string;
}

export interface ReimbursementOrderClient {
  get(path: string, query?: Record<string, string | number | boolean | undefined>): Promise<unknown>;
}

interface ReimbursementListFilters {
  order_status?: string | string[];
  amount_euros?: number;
  reference?: string;
}

/** GET /employee/movements has no dedicated reimbursement collection. This is the filter the web activity view uses. */
export function reimbursementMovementQuery(input: ReimbursementListQuery): Record<string, string | number> {
  const query: Record<string, string | number> = {
    'filters[subcategory_in][]': 'reimbursement',
  };
  if (input.page !== undefined) query.page = input.page;
  if (input.per_page !== undefined) query.per_page = input.per_page;
  if (input.pocket_id) query.pocket_id = input.pocket_id;
  return query;
}

export function parseTransferForOrder(description: unknown): { movement_reference: string | null; order_id: string | null } {
  if (typeof description !== 'string') {
    return { movement_reference: null, order_id: null };
  }
  const match = description.trim().match(TRANSFER_FOR_ORDER);
  if (!match) return { movement_reference: null, order_id: null };
  return {
    movement_reference: match[1],
    order_id: match[2].toLowerCase(),
  };
}

function pageValue(source: Record<string, unknown>, key: string, fallback?: number): number | undefined {
  const value = source[key];
  if (typeof value === 'number') return value;
  return fallback;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

/**
 * The movement `status` (often on_hold) is the transfer, not the reimbursement order.
 * `movement_status` keeps that value. `status` stays equal to it until an order detail replaces it.
 */
export function cleanReimbursementList(data: unknown, page?: number, perPage?: number): Record<string, unknown> {
  const root = asRecord(data) ?? {};
  const wrapped = asRecord(root.movements) ?? root;
  const rawList = Array.isArray(wrapped.list) ? wrapped.list : Array.isArray(root.list) ? root.list : [];
  const reimbursements = rawList.map((item) => {
    const record = asRecord(item);
    if (!record) return item;
    const cleaned: Record<string, unknown> = {};
    for (const key of MOVEMENT_FIELDS) {
      if (key in record) cleaned[key] = record[key];
    }
    const parsed = parseTransferForOrder(record.description);
    cleaned.order_id = parsed.order_id;
    cleaned.movement_reference = parsed.movement_reference;
    cleaned.movement_status = 'status' in record ? record.status : null;
    return cleaned;
  });
  const result: Record<string, unknown> = { reimbursements };
  const resolvedPage = pageValue(wrapped, 'page', pageValue(root, 'page', page));
  const resolvedPerPage = pageValue(wrapped, 'per_page', pageValue(root, 'per_page', perPage));
  const total = wrapped.total ?? root.total;
  if (resolvedPage !== undefined) result.page = resolvedPage;
  if (resolvedPerPage !== undefined) result.per_page = resolvedPerPage;
  if (typeof total === 'number') result.total = total;
  return result;
}

function unwrapOrder(data: unknown): Record<string, unknown> | null {
  const root = asRecord(data);
  if (!root) return null;
  const nested = asRecord(root.order);
  if (nested) return nested;
  const wrapped = asRecord(root.data);
  if (wrapped) {
    const nestedData = asRecord(wrapped.order);
    if (nestedData) return nestedData;
    if ('status' in wrapped || 'reference' in wrapped || 'id' in wrapped) return wrapped;
  }
  if ('status' in root || 'reference' in root || 'id' in root) return root;
  return null;
}

function nonEmptyString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function applyOrderDetail(row: Record<string, unknown>, data: unknown): Record<string, unknown> {
  const order = unwrapOrder(data);
  const next: Record<string, unknown> = { ...row };
  const status = order ? nonEmptyString(order.status) : null;
  const reference = order ? nonEmptyString(order.reference) : null;
  next.order_status = status;
  next.order_reference = reference;
  if (status) next.status = status;
  const purchasedAt = order ? nonEmptyString(order.purchased_at) : null;
  const description = order ? nonEmptyString(order.description) : null;
  if (purchasedAt) next.purchased_at = purchasedAt;
  if (description) next.description = description;
  return next;
}

function orderErrorText(error: unknown): string {
  const message = error instanceof Error && error.message
    ? error.message
    : 'Reimbursement order request failed';
  return message.length > 500 ? `${message.slice(0, 500)}…` : message;
}

async function mapWithConcurrency<T, R>(
  items: readonly T[],
  limit: number,
  fn: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  if (items.length === 0) return results;
  let next = 0;
  const workers = Math.min(Math.max(limit, 1), items.length);
  await Promise.all(Array.from({ length: workers }, async () => {
    while (next < items.length) {
      const index = next;
      next += 1;
      results[index] = await fn(items[index], index);
    }
  }));
  return results;
}

async function enrichReimbursementRows(
  rows: unknown[],
  fetchOrder: (category: string, orderId: string) => Promise<unknown>,
): Promise<unknown[]> {
  return mapWithConcurrency(rows, ORDER_DETAIL_CONCURRENCY, async (row) => {
    const record = asRecord(row);
    if (!record) return row;
    const orderId = nonEmptyString(record.order_id);
    const category = nonEmptyString(record.category);
    if (!orderId || !category) return record;
    try {
      const data = await fetchOrder(category, orderId);
      return applyOrderDetail(record, data);
    } catch (error) {
      return {
        ...record,
        order_status: null,
        order_error: orderErrorText(error),
      };
    }
  });
}

function normalizeStatuses(value: string | string[] | undefined): string[] | null {
  if (value === undefined) return null;
  const list = Array.isArray(value) ? value : [value];
  const statuses = list.filter((item) => item.length > 0);
  return statuses.length > 0 ? statuses : null;
}

/** Exact euros, compared as integer cents. 10.5 matches amount.amount 1050. */
function eurosToExactCents(euros: number): number {
  return Math.round(euros * 100);
}

function readAmountCents(amount: unknown): number | null {
  if (typeof amount === 'number' && Number.isFinite(amount)) return amount;
  const record = asRecord(amount);
  if (!record) return null;
  const inner = record.amount;
  if (typeof inner === 'number' && Number.isFinite(inner)) return inner;
  return null;
}

function referenceMatches(record: Record<string, unknown>, expected: string): boolean {
  for (const key of ['movement_reference', 'order_reference'] as const) {
    const value = record[key];
    if (typeof value === 'string' && value.trim().toLowerCase() === expected) return true;
  }
  return false;
}

function filterReimbursementRows(rows: unknown[], filters: ReimbursementListFilters): unknown[] {
  const statuses = normalizeStatuses(filters.order_status);
  const cents = filters.amount_euros === undefined ? null : eurosToExactCents(filters.amount_euros);
  const reference = filters.reference?.trim().toLowerCase() ?? '';
  if (statuses === null && cents === null && reference.length === 0) return rows;
  return rows.filter((row) => {
    const record = asRecord(row);
    if (!record) return false;
    if (statuses && !statuses.includes(typeof record.order_status === 'string' ? record.order_status : '')) {
      return false;
    }
    if (cents !== null && readAmountCents(record.amount) !== cents) return false;
    if (reference.length > 0 && !referenceMatches(record, reference)) return false;
    return true;
  });
}

function readInclude(value: unknown): boolean {
  if (value === undefined || value === null) return true;
  if (typeof value === 'boolean') return value;
  if (value === 'true') return true;
  if (value === 'false') return false;
  throw new Error('include_order_details must be a boolean');
}

function readFinite(value: unknown, label: string): number | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  const parsed = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : Number.NaN;
  if (!Number.isFinite(parsed)) throw new Error(`${label} must be a finite number`);
  return parsed;
}

function readStatusArg(value: unknown): string | string[] | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value === 'string') return value;
  if (Array.isArray(value) && value.every((item) => typeof item === 'string')) return value;
  throw new Error('order_status must be a string or an array of strings');
}

function readReference(value: unknown): string | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value !== 'string') throw new Error('reference must be a string');
  return value;
}

export async function listReimbursements(
  client: ReimbursementOrderClient,
  args: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const page = typeof args.page === 'number' ? args.page : 1;
  const perPage = typeof args.per_page === 'number' ? args.per_page : 25;
  const pocketId = typeof args.pocket_id === 'string' ? args.pocket_id : undefined;
  const includeDetails = readInclude(args.include_order_details);
  const filters: ReimbursementListFilters = {
    order_status: readStatusArg(args.order_status),
    amount_euros: readFinite(args.amount_euros, 'amount_euros'),
    reference: readReference(args.reference),
  };

  const data = await client.get('/employee/movements', reimbursementMovementQuery({
    page,
    per_page: perPage,
    pocket_id: pocketId,
  }));
  const cleaned = cleanReimbursementList(data, page, perPage);
  let reimbursements = Array.isArray(cleaned.reimbursements) ? cleaned.reimbursements : [];
  if (includeDetails) {
    reimbursements = await enrichReimbursementRows(reimbursements, (category, orderId) =>
      client.get(`/employee/orders/reimbursements/${encodeURIComponent(category)}/${encodeURIComponent(orderId)}`)
    );
  }
  reimbursements = filterReimbursementRows(reimbursements, filters);
  return { ...cleaned, reimbursements };
}
