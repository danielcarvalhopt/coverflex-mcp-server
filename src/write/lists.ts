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

export interface ReimbursementListQuery {
  page?: number;
  per_page?: number;
  pocket_id?: string;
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

function pageValue(source: Record<string, unknown>, key: string, fallback?: number): number | undefined {
  const value = source[key];
  if (typeof value === 'number') return value;
  return fallback;
}

export function cleanReimbursementList(data: unknown, page?: number, perPage?: number): Record<string, unknown> {
  const root = data && typeof data === 'object' ? data as Record<string, unknown> : {};
  const wrapped = root.movements && typeof root.movements === 'object'
    ? root.movements as Record<string, unknown>
    : root;
  const rawList = Array.isArray(wrapped.list) ? wrapped.list : Array.isArray(root.list) ? root.list : [];
  const reimbursements = rawList.map((item) => {
    if (!item || typeof item !== 'object') return item;
    const record = item as Record<string, unknown>;
    const cleaned: Record<string, unknown> = {};
    for (const key of MOVEMENT_FIELDS) {
      if (key in record) cleaned[key] = record[key];
    }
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
