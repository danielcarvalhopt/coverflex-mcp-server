import { readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { type CoverflexClient } from '../api/client.js';
import { executeWrite } from './execute.js';
import { submitReimbursement } from './reimbursement.js';
import { toolFailure } from './results.js';
import { describeFields, planBody } from './schema.js';
import {
  isDestructive,
  moneyWarning,
  normalizeApiPath,
  writesEnabled,
} from './safety.js';
import {
  callableEntries,
  loadWriteSpec,
  pathParamNames,
  writeToolName,
  type WriteSpecEntry,
} from './spec.js';

export interface ToolDefinition {
  name: string;
  description: string;
  inputSchema: {
    type: 'object';
    properties: Record<string, unknown>;
    required?: string[];
  };
  annotations?: {
    readOnlyHint?: boolean;
    destructiveHint?: boolean;
    idempotentHint?: boolean;
    openWorldHint?: boolean;
  };
}

interface ReadEndpoint {
  path: string;
  key: string;
  confidence?: string;
  countrySpecific?: string | null;
  excluded?: string | null;
  isRead?: boolean;
}

const fileSchema = {
  type: 'object',
  properties: {
    path: { type: 'string', description: 'Local file path' },
    base64: { type: 'string', description: 'Base64 contents, if there is no local path' },
    filename: { type: 'string' },
    content_type: {
      type: 'string',
      description: 'Short name (pdf, jpeg, png, heic, webp) or MIME type (application/pdf, image/jpeg, image/png, image/heic, image/webp). Inferred from the filename extension when omitted.',
    },
    field: { type: 'string', description: 'Multipart field name. Defaults to the endpoint file key.' },
  },
};

const confirmSchema = {
  type: 'boolean',
  description: 'Send the request only when true. Omit it, or pass false, to get a dry-run preview.',
};

function readToolName(path: string): string {
  return `coverflex_get_${path
    .replace(/^\//, '')
    .replace(/\//g, '_')
    .replace(/:(\w+)/g, '$1')
    .replace(/-/g, '_')
    .replace(/__+/g, '_')}`;
}

function countrySuffix(entry: { category?: string; path: string; countrySpecific?: string | null }): string {
  if (entry.countrySpecific === 'Germany' || entry.category?.includes('Alemanha') || entry.path.includes('/de/')) {
    return ' [Germany-specific]';
  }
  if (
    entry.countrySpecific === 'Italy' ||
    entry.category?.includes('(IT)') ||
    entry.category?.includes('Welfare') ||
    entry.path.includes('/tfr') ||
    entry.path.includes('/welfare/')
  ) {
    return ' [Italy-specific]';
  }
  return '';
}

const QUERY_NOTES: Record<string, string> = {
  '/employee/movements': 'Query keys in the bundle: pocket_id, page, per_page, pagination (no), filters[movement_from], filters[movement_to], filters[subcategory_in][], filters[subcategory_not_in][], filters[pockets_in].',
  '/employee/operations': 'Query keys in the bundle: page, per_page, pagination, usage (all), filters[type], filters[category], filters[category_not_in], filters[executed_from], filters[executed_to], filters[pocket_id_in], filters[source_id_in], filters[budget_id].',
  '/v2/employee/operations': 'Query keys in the bundle: results_per_page, filters[source_id], filters[product_spec_id], filters[usage_spec_id], filters[inserted_from], filters[inserted_to].',
  '/employee/establishments': 'Query keys in the bundle: filters[type_slug], filters[name].',
  '/employee/reimbursements/reimbursable-items': 'Query keys in the bundle: pagination (no), type (category slug), filters[name]. Used for retirement-investment.',
  '/employee/pension-funds': 'Query keys in the bundle: filters[search].',
  '/employee/savings': 'Query keys in the bundle: format, month, year.',
  '/employee/compensation/spending-breakdown': 'Query keys in the bundle: filters.',
  '/v2/employee/products': 'Query keys in the bundle: product_group_id.',
  '/employee/discounts': 'Query keys in the bundle: pagination (no).',
  '/employee/salary/ewa/calendar': 'Query keys in the bundle: frequency.',
  '/v2/employee/forms/:id': 'Query keys in the bundle: product_id, usage_id.',
  '/employee/welfare/allocations/count': 'The web app calls this with status=pending_invoice.',
  '/v2/employee/cms/query': 'The web app sends query (a GROQ string), actor, language (for example pt-PT), and market (for example pt).',
};

const PT_LIVE_404 = new Set([
  '/employee/compensation',
  '/employee/credits/config/auto-recharge',
  '/employee/salary/ewa/requests',
  '/employee/flexible-benefits/benefits/:slug/summary',
]);

const MOBILE_ONLY = new Set([
  '/employee/card/apple-wallet-extension-token',
  '/employee/card/time-based-otp',
]);

function readDescription(endpoint: ReadEndpoint): string {
  const verified = endpoint.confidence === 'verified' ? 'VERIFIED' : 'UNVERIFIED';
  const notes: string[] = [`${endpoint.key} (${verified})${countrySuffix(endpoint)}`];
  notes.push('Optional query object: string, number, and boolean values are passed through as the query string.');
  const queryNote = QUERY_NOTES[endpoint.path];
  if (queryNote) notes.push(queryNote);
  if (endpoint.path === '/employee/orders/:category/:id') {
    notes.push('Reimbursement orders 404 on this path. Use coverflex_get_employee_orders_reimbursements_category_id (GET /employee/orders/reimbursements/:category/:id), which returns 200 for those orders. A slug such as technology is a reimbursement category, not an orders category.');
  }
  if (endpoint.path === '/employee/orders/:category') {
    notes.push('GET /employee/orders/:category 404s for technology and works for retirement-investment. Reimbursement categories are not orders categories.');
  }
  if (endpoint.path === '/employee/operations/:id') {
    notes.push('Response wraps the record as {operation:{...}}.');
  }
  if (endpoint.path === '/v2/employee/operations/:id') {
    notes.push('Response is the operation object at the top level, not wrapped in {operation}.');
  }
  if (endpoint.path === '/employee/:userId') {
    notes.push('Response is {employee:{...}}. userId is accounts[].id, and the same value as card.owner_id and pocket.owner_id.');
  }
  if (PT_LIVE_404.has(endpoint.path)) {
    notes.push('unverified: returned 404 in live test (PT account)');
  }
  if (MOBILE_ONLY.has(endpoint.path)) {
    notes.push('mobile-app only: live test returned 400 because these need device parameters the web session does not send.');
  }
  if (endpoint.path === '/employee/charges') {
    notes.push('returns 401 Invalid token for web-channel tokens in live test (PT); probably mobile-only or needs another auth');
  }
  return notes.join(' ');
}

function asQuery(value: unknown): Record<string, string | number | boolean | undefined> | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const query: Record<string, string | number | boolean | undefined> = {};
  for (const [key, inner] of Object.entries(value as Record<string, unknown>)) {
    if (typeof inner === 'string' || typeof inner === 'number' || typeof inner === 'boolean') {
      query[key] = inner;
    }
  }
  return query;
}

function readTools(): ToolDefinition[] {
  const parsed = JSON.parse(readFileSync(
    join(dirname(fileURLToPath(import.meta.url)), '../../docs/parsed-endpoints.json'),
    'utf-8'
  )) as { endpoints: ReadEndpoint[] };

  return parsed.endpoints
    .filter((endpoint) => !endpoint.excluded && endpoint.isRead)
    .map((endpoint) => {
      const params = pathParamNames(endpoint.path);
      const properties: Record<string, unknown> = {};
      for (const param of params) {
        properties[param] = { type: 'string', description: `Path parameter ${param}` };
      }
      properties.query = {
        type: 'object',
        description: 'Optional query string. Values must be strings, numbers, or booleans. Nested filter keys are literal, for example "filters[name]".',
        additionalProperties: true,
      };
      return {
        name: readToolName(endpoint.path),
        description: readDescription(endpoint),
        annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: true },
        inputSchema: {
          type: 'object' as const,
          properties,
          ...(params.length > 0 ? { required: params } : {}),
        },
      };
    });
}

function reimbursementTools(): ToolDefinition[] {
  return [
    {
      name: 'coverflex_submit_reimbursement',
      description: 'Create a reimbursement from invoice files. Uploads POST /employee/orders/reimbursements/:category/files (multipart files[]), then PUT /employee/orders/reimbursements/:category/:order_id. amount_euros is converted to integer cents. purchased_at must be yyyy-MM-dd and not in the future. A 409 whose errors.status includes pending_orders is returned to you; confirm_reimbursement_creation is never set automatically. Pass order_id to skip the upload and only update an existing draft. :category is the benefit slug from GET /employee/benefits. The order response product.rules (receipt_tax_number / receipt_tax_number_type, for example "company" for technology) says whose NIF the invoice must carry. A successful PUT leaves the order status at pending_transfer. Cancel moves it to cancelled.',
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
      inputSchema: {
        type: 'object',
        properties: {
          category: { type: 'string', description: 'Benefit slug, for example health-wellbeing or it-education' },
          files: { type: 'array', items: fileSchema, description: 'Invoice files. Local path or base64.' },
          order_id: { type: 'string', description: 'Existing draft from a previous upload. Skips step 1.' },
          amount_euros: { type: 'number', description: 'Euros, up to 2 decimal places. Sent as integer cents.' },
          purchased_at: { type: 'string', description: 'Invoice date yyyy-MM-dd, not in the future' },
          description: { type: 'string' },
          vat_euros: { type: 'number' },
          invoice_number: { type: 'string' },
          fiscal_year: { type: 'number' },
          beneficiary_person_id: { type: 'string' },
          education_level: { type: 'string', description: 'Required for category it-education' },
          budget_employee_id: { type: 'string' },
          reimbursable_item_id: { type: 'string', description: 'Sent only when category is retirement-investment' },
          custom_fields: { type: 'object', description: 'Map of field id to value. Encoded as custom_fields[][<field_id>].' },
          confirm_reimbursement_creation: { type: 'boolean', description: 'Set true only after a pending_orders 409' },
          support_files: { type: 'array', items: fileSchema },
          idempotency_key: { type: 'string' },
          confirm: confirmSchema,
        },
        required: ['category', 'amount_euros', 'purchased_at'],
      },
    },
    {
      name: writeToolName('POST', '/employee/orders/reimbursements/:category/files'),
      description: 'POST /employee/orders/reimbursements/:category/files. Multipart, repeated key files[], no other fields. Response {order_id}. Body shape derived from the web bundle.',
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
      inputSchema: {
        type: 'object',
        properties: {
          category: { type: 'string' },
          files: { type: 'array', items: fileSchema },
          confirm: confirmSchema,
        },
        required: ['category', 'files'],
      },
    },
    {
      name: writeToolName('PUT', '/employee/orders/reimbursements/:category/:id'),
      description: 'PUT /employee/orders/reimbursements/:category/:id. Multipart: id, amount[amount] integer cents, amount[currency]=EUR, purchased_at, and optional description, vat_amount, invoice_number, fiscal_year, beneficiary_person_id, education_level, budget_employee_id, reimbursable_item_id (retirement-investment only), custom_fields[][<id>], confirm_reimbursement_creation, support_files[]. Sends Idempotency-Key. Body shape derived from the web bundle. The order response product.rules (receipt_tax_number / receipt_tax_number_type, for example "company" for technology) says whose NIF the invoice must carry. After this PUT the order status is pending_transfer. Cancel moves it to cancelled.',
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
      inputSchema: {
        type: 'object',
        properties: {
          category: { type: 'string' },
          id: { type: 'string', description: 'order_id from the upload step' },
          amount_cents: { type: 'integer', description: 'Integer cents, greater than 0' },
          purchased_at: { type: 'string' },
          description: { type: 'string' },
          vat_cents: { type: 'integer' },
          invoice_number: { type: 'string' },
          fiscal_year: { type: 'number' },
          beneficiary_person_id: { type: 'string' },
          education_level: { type: 'string' },
          budget_employee_id: { type: 'string' },
          reimbursable_item_id: { type: 'string' },
          custom_fields: { type: 'object' },
          confirm_reimbursement_creation: { type: 'boolean' },
          support_files: { type: 'array', items: fileSchema },
          idempotency_key: { type: 'string' },
          confirm: confirmSchema,
        },
        required: ['category', 'id', 'amount_cents', 'purchased_at'],
      },
    },
    {
      name: writeToolName('POST', '/employee/orders/reimbursements/:category/:id/cancel'),
      description: 'POST /employee/orders/reimbursements/:category/:id/cancel. No body. Cancels a reimbursement.',
      annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: true },
      inputSchema: {
        type: 'object',
        properties: {
          category: { type: 'string' },
          id: { type: 'string' },
          confirm: confirmSchema,
        },
        required: ['category', 'id'],
      },
    },
  ];
}

function genericWriteTool(entry: WriteSpecEntry): ToolDefinition {
  const plan = planBody(entry);
  const params = pathParamNames(entry.path);
  const properties: Record<string, unknown> = {};
  for (const param of params) {
    properties[param] = { type: 'string', description: `Path parameter ${param}` };
  }
  properties.confirm = confirmSchema;
  if (entry.query) {
    properties.query = {
      type: 'object',
      description: `Optional query string. Bundle hints: ${JSON.stringify(entry.query)}`,
    };
  }
  if (entry.idempotency_key) {
    properties.idempotency_key = {
      type: 'string',
      description: 'Optional Idempotency-Key. A uuid v4 is generated when this is omitted.',
    };
  }
  const fieldText = describeFields(entry.body);
  if (plan.mode === 'typed' || plan.mode === 'passthrough') {
    properties.body = {
      type: 'object',
      description: `${plan.note} ${fieldText}`.trim(),
    };
  }
  if (plan.mode === 'multipart') {
    properties.fields = { type: 'object', description: `${plan.note} ${fieldText}`.trim() };
    properties.files = { type: 'array', items: fileSchema };
  }
  const warning = moneyWarning(entry.method, entry.path);
  let description = `${warning ? `${warning} ` : ''}${entry.method} ${normalizeApiPath(entry.path)} (${entry.key}). ${plan.note}`;
  if (fieldText) description += ` Fields: ${fieldText}.`;
  if (entry.notes) description += ` ${entry.notes}`;
  description += countrySuffix(entry);
  return {
    name: writeToolName(entry.method, entry.path),
    description: description.slice(0, 1800),
    annotations: {
      readOnlyHint: false,
      destructiveHint: isDestructive(entry.method, entry.path),
      idempotentHint: entry.method === 'PUT' || entry.method === 'DELETE',
      openWorldHint: true,
    },
    inputSchema: {
      type: 'object',
      properties,
      ...(params.length > 0 ? { required: params } : {}),
    },
  };
}

const REIMBURSEMENT_KEYS = new Set([
  'EMPLOYEE.ORDERS.REIMBURSEMENTS.FILES',
  'EMPLOYEE.ORDERS.REIMBURSEMENTS.DETAIL',
  'EMPLOYEE.ORDERS.REIMBURSEMENTS.CANCEL',
]);

export function buildToolDefinitions(enableWrites = writesEnabled()): ToolDefinition[] {
  const tools: ToolDefinition[] = [
    {
      name: 'coverflex_submit_otp',
      description: 'Submit the login OTP after POST /employee/sessions returns 202. Sends immediately: this tool has no confirm flag and no dry-run. Call it only when the code should be submitted.',
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
      inputSchema: {
        type: 'object',
        properties: {
          otp: { type: 'string', description: 'Code from SMS or email' },
        },
        required: ['otp'],
      },
    },
    {
      name: 'coverflex_sca_submit_otp',
      description: 'Submit the SCA one-time code. Sends immediately: this tool has no confirm flag and no dry-run. Calls POST /employee/sca/authenticate with {action, otp, operation_id?} and replays the original request with header x-coverflex-sca-token: Bearer <token>. Does not call /employee/sca/send-otp. To resend a code, repeat the original request.',
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
      inputSchema: {
        type: 'object',
        properties: {
          otp: { type: 'string', description: '6-digit code' },
          operation_id: { type: 'string', description: 'operation_id from the sca_required result. Required if more than one challenge is pending.' },
        },
        required: ['otp'],
      },
    },
    ...readTools(),
  ];

  if (!enableWrites) return tools;

  const special = new Set(reimbursementTools().map((tool) => tool.name));
  tools.push(...reimbursementTools());
  for (const entry of callableEntries()) {
    const name = writeToolName(entry.method, entry.path);
    if (special.has(name) || REIMBURSEMENT_KEYS.has(entry.key)) continue;
    tools.push(genericWriteTool(entry));
  }
  return tools;
}

export async function dispatchTool(
  name: string,
  args: Record<string, unknown>,
  client: CoverflexClient,
  enableWrites = writesEnabled()
): Promise<unknown> {
  if (name === 'coverflex_submit_otp') {
    const otp = args.otp;
    if (typeof otp !== 'string' || otp.length === 0) return { ok: false, error: 'otp is required' };
    try {
      await client.submitOTP(otp);
      return { ok: true, data: { submitted: true, user_agent_trusted: true } };
    } catch (error) {
      return toolFailure(error);
    }
  }

  if (name === 'coverflex_sca_submit_otp') {
    const otp = args.otp;
    if (typeof otp !== 'string' || otp.length === 0) return { ok: false, error: 'otp is required' };
    try {
      const data = await client.submitScaOtp(otp, typeof args.operation_id === 'string' ? args.operation_id : undefined);
      return { ok: true, data };
    } catch (error) {
      return toolFailure(error);
    }
  }

  if (name.startsWith('coverflex_get_')) {
    const endpoint = readTools().find((tool) => tool.name === name);
    if (!endpoint) return { ok: false, error: `Unknown tool: ${name}` };
    const parsed = JSON.parse(readFileSync(
      join(dirname(fileURLToPath(import.meta.url)), '../../docs/parsed-endpoints.json'),
      'utf-8'
    )) as { endpoints: ReadEndpoint[] };
    const match = parsed.endpoints.find((item) => readToolName(item.path) === name && !item.excluded && item.isRead);
    if (!match) return { ok: false, error: `Unknown tool: ${name}` };
    let path = match.path;
    for (const param of pathParamNames(path)) {
      const value = args[param];
      if (typeof value !== 'string' || value.length === 0) {
        return { ok: false, error: `Missing path parameter ${param}` };
      }
      path = path.replace(`:${param}`, encodeURIComponent(value));
    }
    try {
      return { ok: true, data: await client.get(path, asQuery(args.query)) };
    } catch (error) {
      return toolFailure(error);
    }
  }

  if (!enableWrites) {
    return { ok: false, error: 'Write tools are disabled. Set COVERFLEX_ENABLE_WRITES=true to register and call them.' };
  }

  if (name === 'coverflex_submit_reimbursement') {
    return submitReimbursement(client, args as unknown as Parameters<typeof submitReimbursement>[1]);
  }

  const entry = loadWriteSpec().find((item) => writeToolName(item.method, item.path) === name);
  if (!entry || entry.method === 'unknown') return { ok: false, error: `Unknown tool: ${name}` };
  return executeWrite(entry, args, client);
}
