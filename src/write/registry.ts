import { readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { AjvJsonSchemaValidator } from '@modelcontextprotocol/sdk/validation/ajv';
import type { JsonSchemaType, JsonSchemaValidator } from '@modelcontextprotocol/sdk/validation';
import { type CoverflexClient } from '../api/client.js';
import { approvalWriter, type ApproveWrite } from './approval.js';
import { executeWrite } from './execute.js';
import { listReimbursements } from './lists.js';
import { submitReimbursement } from './reimbursement.js';
import { classifyFailure, toolFailure } from './results.js';
import { bodyInputSchema, describeFields, planBody } from './schema.js';
import { toolPolicy, verificationStatus, writeGroup, type ToolPolicy, type WriteGroup } from './policy.js';
import {
  isDestructive,
  moneyWarning,
  normalizeApiPath,
  writesEnabled,
} from './safety.js';
import {
  callableEntries,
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
    additionalProperties?: boolean;
    oneOf?: Record<string, unknown>[];
  };
  annotations?: {
    readOnlyHint?: boolean;
    destructiveHint?: boolean;
    idempotentHint?: boolean;
    openWorldHint?: boolean;
  };
  _meta?: Record<string, unknown>;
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
  additionalProperties: false,
  oneOf: [{ required: ['path'] }, { required: ['base64'] }],
  properties: {
    path: { type: 'string', minLength: 1, description: 'Local file path' },
    base64: { type: 'string', minLength: 1, description: 'Base64 contents, if there is no local path' },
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
  description: 'Request an interactive approval before execution. Omit it, or pass false, to get a dry-run preview.',
};
const pathArgument = { type: 'string', minLength: 1, pattern: '^(?!\\.{1,2}$).+$' };
const queryArgument = {
  type: 'object',
  additionalProperties: { anyOf: [{ type: 'string' }, { type: 'number' }, { type: 'boolean' }] },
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
  '/employee/welfare/allocations/count': 'status is required. Known value: pending_invoice (the value the web app sends, and the one that succeeds in live test). Other statuses are not documented; pass them through with the status argument. A call without status fails.',
  '/v2/employee/cms/query': 'The web app sends query (a GROQ string), actor, language (for example pt-PT), and market (for example pt).',
};

const PT_LIVE_404 = new Set([
  '/employee/credits/config/auto-recharge',
  '/employee/salary/ewa/requests',
  '/employee/flexible-benefits/benefits/:slug/summary',
]);

const LIVE_400 = new Set([
  '/employee/compensation',
  '/employee/flexible-benefits/rollover',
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
    notes.push('mobile-app only: live test returned 400 because these need device parameters the web session does not send. No web query parameter is documented for them.');
  }
  if (LIVE_400.has(endpoint.path)) {
    notes.push('live test returned 400. No extra query parameter is documented for this path.');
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

function readEndpoints(): Map<string, ReadEndpoint> {
  const parsed = JSON.parse(readFileSync(
    join(dirname(fileURLToPath(import.meta.url)), '../../docs/parsed-endpoints.json'),
    'utf-8'
  )) as { endpoints: ReadEndpoint[] };

  return new Map(parsed.endpoints
    .filter((endpoint) => !endpoint.excluded && endpoint.isRead)
    .map((endpoint) => [readToolName(endpoint.path), endpoint]));
}

const endpoints = readEndpoints();

function readTools(): ToolDefinition[] {
  return [...endpoints].map(([name, endpoint]) => {
      const params = pathParamNames(endpoint.path);
      const properties: Record<string, unknown> = {};
      for (const param of params) {
        properties[param] = { ...pathArgument, description: `Path parameter ${param}` };
      }
      properties.query = {
        ...queryArgument,
        ...(endpoint.path === '/employee/movements' ? {
          properties: {
            page: { type: 'integer', minimum: 1 },
            per_page: { type: 'integer', minimum: 1, maximum: 100 },
          },
        } : {}),
        description: 'Optional query string. Values must be strings, numbers, or booleans. Nested filter keys are literal, for example "filters[name]".',
      };
      if (endpoint.path === '/employee/welfare/allocations/count') {
        properties.status = {
          type: 'string',
          description: 'Required by the API. Known value: pending_invoice. Other statuses are not documented and are passed through. Overrides query.status when both are set.',
        };
      }
      return {
        name,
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
      description: 'Create a reimbursement from invoice files. Uploads POST /employee/orders/reimbursements/:category/files (multipart files[] only; invoice_number and VAT are not upload fields), then PUT /employee/orders/reimbursements/:category/:order_id. amount_euros and vat_euros are converted to integer cents on that PUT: amount[amount]/amount[currency]=EUR and vat_amount[amount]/vat_amount[currency]=EUR. vat_euros 1.23 is sent as vat_amount[amount]=123. invoice_number is a top-level PUT string and is sent unchanged, including hyphens such as INV-0001. purchased_at must be yyyy-MM-dd and not in the future. education_level is required only for the slug it-education, not for the PT slugs education or education-training. A 409 whose errors.status includes pending_orders is returned to you; confirm_reimbursement_creation is never set automatically. Pass order_id to skip the upload and only update an existing draft. :category is the benefit slug from GET /employee/benefits. The order response product.rules (receipt_tax_number / receipt_tax_number_type, for example "company" for technology) says whose NIF the invoice must carry. vat_amount is included when vat_euros is set; the web form only shows it when product.vatReimbursementEnabled. A successful PUT leaves the order status at pending_transfer. Cancel returns 422 invalid sub status until the order moves to pending_approval a few seconds later; the cancel tool retries that 422 for about 10 seconds, then the status becomes cancelled.',
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
      inputSchema: {
        type: 'object',
        properties: {
          category: { ...pathArgument, description: 'Benefit slug, for example health-wellbeing or it-education' },
          files: { type: 'array', items: fileSchema, description: 'Invoice files. Local path or base64.' },
          order_id: { ...pathArgument, description: 'Existing draft from a previous upload. Skips step 1.' },
          amount_euros: { type: 'number', exclusiveMinimum: 0, description: 'Euros, up to 2 decimal places. Sent as integer cents.' },
          purchased_at: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$', description: 'Invoice date yyyy-MM-dd, not in the future' },
          description: { type: 'string' },
          vat_euros: {
            type: 'number',
            description: 'Euros, up to 2 decimal places. Not a form field named vat_euros. Sent on the PUT as vat_amount[amount] integer cents and vat_amount[currency]=EUR. 1.23 becomes 123. Omitted from the files[] upload.',
          },
          invoice_number: {
            type: 'string',
            description: 'Top-level PUT field invoice_number. Not sent on the files[] upload. Hyphens are kept (INV-0001).',
          },
          fiscal_year: { type: 'number' },
          beneficiary_person_id: { type: 'string' },
          education_level: {
            type: 'string',
            description: 'Required only when category is exactly it-education. Do not send it for the PT slugs education or education-training.',
          },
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
          category: pathArgument,
          files: { type: 'array', items: fileSchema },
          confirm: confirmSchema,
        },
        required: ['category', 'files'],
      },
    },
    {
      name: writeToolName('PUT', '/employee/orders/reimbursements/:category/:id'),
      description: 'PUT /employee/orders/reimbursements/:category/:id. Multipart, not the files[] upload: id, amount[amount] integer cents, amount[currency]=EUR, purchased_at, and optional description, vat_amount[amount] integer cents, vat_amount[currency]=EUR, invoice_number (top-level string, hyphens kept), fiscal_year, beneficiary_person_id, education_level (required only for slug it-education, not for education or education-training), budget_employee_id, reimbursable_item_id (retirement-investment only), custom_fields[][<id>], confirm_reimbursement_creation, support_files[]. Sends Idempotency-Key. Body shape derived from the web bundle. The order response product.rules (receipt_tax_number / receipt_tax_number_type, for example "company" for technology) says whose NIF the invoice must carry. After this PUT the order status is pending_transfer. Cancel returns 422 invalid sub status until pending_approval, then moves it to cancelled.',
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
      inputSchema: {
        type: 'object',
        properties: {
          category: pathArgument,
          id: { ...pathArgument, description: 'order_id from the upload step' },
          amount_cents: { type: 'integer', minimum: 1, description: 'Integer cents, greater than 0' },
          purchased_at: { type: 'string' },
          description: { type: 'string' },
          vat_cents: { type: 'integer' },
          invoice_number: { type: 'string' },
          fiscal_year: { type: 'number' },
          beneficiary_person_id: { type: 'string' },
          education_level: {
            type: 'string',
            description: 'Required only when category is exactly it-education. Not used by education or education-training.',
          },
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
      description: 'POST /employee/orders/reimbursements/:category/:id/cancel. No body. Immediately after submit, while status is pending_transfer, Coverflex returns 422 invalid sub status. This tool retries only that 422 with backoff for about 10 seconds (500ms, 1s, 2s, 4s). The same call succeeds once the order is pending_approval, and the status becomes cancelled. Any other error is returned on the first response.',
      annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: true },
      inputSchema: {
        type: 'object',
        properties: {
          category: pathArgument,
          id: pathArgument,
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
    properties[param] = { ...pathArgument, description: `Path parameter ${param}` };
  }
  properties.confirm = confirmSchema;
  if (entry.query) {
    properties.query = {
      ...queryArgument,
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
  if (plan.mode === 'typed' || plan.mode === 'passthrough' || plan.jsonAlternative) {
    properties.body = {
      ...bodyInputSchema(plan.schema),
      description: plan.jsonAlternative
        ? 'JSON body for requests without file uploads. Use body alone, or fields and files for multipart.'
        : `${plan.note} ${fieldText}`.trim(),
    };
  }
  if (plan.mode === 'multipart') {
    properties.fields = {
      ...queryArgument,
      ...(plan.jsonAlternative ? {
        properties: { payload: { type: 'string', minLength: 1, description: 'JSON-encoded object with the form values.' } },
        required: ['payload'],
      } : {}),
      description: `${plan.note} ${fieldText}`.trim(),
    };
    properties.files = { type: 'array', items: fileSchema, ...(plan.jsonAlternative ? { minItems: 1 } : {}) };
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
      ...(plan.jsonAlternative ? {
        oneOf: [
          { required: ['body'], not: { anyOf: [{ required: ['fields'] }, { required: ['files'] }] } },
          { required: ['fields', 'files'], not: { required: ['body'] } },
        ],
      } : {}),
    },
  };
}

const REIMBURSEMENT_KEYS = new Set([
  'EMPLOYEE.ORDERS.REIMBURSEMENTS.FILES',
  'EMPLOYEE.ORDERS.REIMBURSEMENTS.DETAIL',
  'EMPLOYEE.ORDERS.REIMBURSEMENTS.CANCEL',
]);

function allToolDefinitions(): ToolDefinition[] {
  const tools: ToolDefinition[] = [
    {
      name: 'coverflex_tool_catalog',
      description: 'List tools and their verification status for the selected market, including experimental tools that are disabled.',
      annotations: { readOnlyHint: true, openWorldHint: false },
      inputSchema: { type: 'object', properties: { market: { type: 'string', pattern: '^[A-Za-z]{2}$' } } },
    },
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
    {
      name: 'coverflex_list_reimbursements',
      description: 'List employee reimbursement movements. There is no reimbursement collection endpoint, so this calls GET /employee/movements with filters[subcategory_in][]=reimbursement. Each row is a transfer movement. movement_status is that transfer (for example on_hold) and does not follow the reimbursement order: the order can be cancelled while the movement stays on_hold. status stays equal to movement_status until the order is known, then status is the order status. The movement description format is "<MOVEMENT_REF> TRANSFER FOR ORDER <UUID>"; order_id is that UUID lowercased and movement_reference is the CVFX code. include_order_details defaults to true and fetches GET /employee/orders/reimbursements/:category/:order_id (category is the movement category), about 4 at a time. The order adds order_status, order_reference (for example 7N6V76Y8460M), and purchased_at and description when the order has them. A failed order fetch keeps the row, sets order_status to null, and adds order_error. Coverflex returns no invoice_number, so duplicate checks should use amount, date, and description. Optional filters apply to this page after enrichment: order_status (string or array of order statuses, not movement_status), amount_euros (exact euros, compared in cents), and reference (exact match on movement_reference or order_reference). page defaults to 1 and per_page to 25; pass a higher page until a page comes back short. Apple orders and v2 requests have no list endpoint in the API (only GET /employee/marketplace/apple/orders/:orderId and GET /v2/employee/requests/:id).',
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: true },
      inputSchema: {
        type: 'object',
        properties: {
          page: { type: 'integer', minimum: 1, description: '1-based page. Default 1.' },
          per_page: { type: 'integer', minimum: 1, maximum: 100, description: 'Page size, at most 100. Default 25.' },
          pocket_id: { type: 'string', description: 'Optional pocket_id query, the same key as GET /employee/movements.' },
          include_order_details: {
            type: 'boolean',
            default: true,
            description: 'Fetch GET /employee/orders/reimbursements/:category/:order_id for each parsed order, about 4 at a time. Default true. A failed fetch keeps the row with order_status null and order_error.',
          },
          order_status: {
            description: 'Client-side filter on this page, applied to the order status after enrichment, not to movement_status. One status or an array of statuses, for example "cancelled".',
            anyOf: [
              { type: 'string' },
              { type: 'array', items: { type: 'string' } },
            ],
          },
          amount_euros: {
            type: 'number',
            description: 'Client-side exact amount in euros on this page. Compared as integer cents against amount.amount, so 10.5 matches 1050.',
          },
          reference: {
            type: 'string',
            description: 'Client-side exact match, case-insensitive, against movement_reference (the CVFX code) or order_reference.',
          },
        },
      },
    },
    ...readTools(),
  ];

  tools.push(...reimbursementDefinitions);
  for (const [name, entry] of writeEntries) {
    if (reimbursementNames.has(name) || REIMBURSEMENT_KEYS.has(entry.key)) continue;
    tools.push(genericWriteTool(entry));
  }
  return tools;
}

const writeEntries = new Map(callableEntries().map((entry) => [writeToolName(entry.method, entry.path), entry]));
const reimbursementDefinitions = reimbursementTools();
const reimbursementNames = new Set(reimbursementDefinitions.map((tool) => tool.name));
const definitions = new Map(allToolDefinitions().map((tool) => [tool.name, tool]));
const internalTools = new Set(['coverflex_tool_catalog', 'coverflex_submit_otp', 'coverflex_sca_submit_otp']);

interface DispatchOptions {
  policy?: ToolPolicy;
  approve?: ApproveWrite;
}

function groupFor(name: string): WriteGroup | undefined {
  if (reimbursementNames.has(name)) return 'reimbursements';
  const entry = writeEntries.get(name);
  return entry && writeGroup(entry.method, entry.path);
}

function availability(name: string, enableWrites: boolean, policy: ToolPolicy) {
  const group = groupFor(name);
  if (group && (!enableWrites || !policy.writeGroups.has(group))) return 'WRITE_DISABLED';
  if (!internalTools.has(name) && !policy.experimental && verificationStatus(name, policy.market).status === 'experimental') {
    return 'EXPERIMENTAL_DISABLED';
  }
  return undefined;
}

function catalogEntry(name: string, enableWrites: boolean, policy: ToolPolicy) {
  const disabled = availability(name, enableWrites, policy);
  return {
    name,
    ...(internalTools.has(name)
      ? { status: 'internal' as const, market: policy.market, last_verified: null }
      : verificationStatus(name, policy.market)),
    write_group: groupFor(name),
    available: disabled === undefined,
    ...(disabled ? { disabled_reason: disabled } : {}),
  };
}

export function buildToolDefinitions(enableWrites = writesEnabled(), policy = toolPolicy()): ToolDefinition[] {
  return [...definitions.values()].flatMap((tool) => {
    const item = catalogEntry(tool.name, enableWrites, policy);
    return item.available ? [{
      ...tool,
      inputSchema: { ...tool.inputSchema, additionalProperties: false },
      _meta: { 'coverflex.dev/catalog': item },
    }] : [];
  });
}

const validators = new Map<string, JsonSchemaValidator<Record<string, unknown>>>();
const validator = new AjvJsonSchemaValidator();

export async function dispatchTool(
  name: string,
  args: Record<string, unknown>,
  client: CoverflexClient,
  enableWrites = writesEnabled(),
  { policy = toolPolicy(), approve }: DispatchOptions = {},
): Promise<unknown> {
  const definition = definitions.get(name);
  if (!definition) return { ok: false, code: 'UNKNOWN_TOOL', error: `Unknown tool: ${name}` };
  const disabled = availability(name, enableWrites, policy);
  if (disabled) {
    return { ok: false, code: disabled, error: disabled === 'WRITE_DISABLED'
      ? 'Enable COVERFLEX_ENABLE_WRITES and select this group in COVERFLEX_WRITE_GROUPS.'
      : 'This tool is experimental for the selected market. Set COVERFLEX_ENABLE_EXPERIMENTAL=true to enable it.' };
  }
  let check = validators.get(name);
  if (!check) {
    check = validator.getValidator({ ...definition.inputSchema, additionalProperties: false } as JsonSchemaType);
    validators.set(name, check);
  }
  const checked = check(args);
  if (!checked.valid) return { ok: false, code: 'INVALID_INPUT', error: checked.errorMessage };
  if (name === 'coverflex_tool_catalog') {
    const market = typeof args.market === 'string' ? args.market.toUpperCase() : policy.market;
    return { ok: true, data: [...definitions.keys()].map((key) => catalogEntry(key, enableWrites, { ...policy, market })) };
  }
  if (name === 'coverflex_submit_otp') {
    const otp = args.otp;
    if (typeof otp !== 'string' || otp.length === 0) return { ok: false, error: 'otp is required' };
    try {
      const trusted = await client.submitOTP(otp);
      return { ok: true, data: { submitted: true, user_agent_trusted: trusted } };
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

  if (name === 'coverflex_list_reimbursements') {
    try {
      return { ok: true, data: await listReimbursements(client, args) };
    } catch (error) {
      return toolFailure(error);
    }
  }

  const match = endpoints.get(name);
  if (match) {
    let path = match.path;
    for (const param of pathParamNames(path)) {
      const value = args[param];
      if (typeof value !== 'string' || value.length === 0) {
        return { ok: false, error: `Missing path parameter ${param}` };
      }
      path = path.replace(`:${param}`, encodeURIComponent(value));
    }
    try {
      const query = asQuery(args.query) ?? {};
      if (match.path === '/employee/welfare/allocations/count' && typeof args.status === 'string' && args.status) {
        query.status = args.status;
      }
      return { ok: true, data: await client.get(path, query) };
    } catch (error) {
      return toolFailure(error);
    }
  }

  const writer = approvalWriter(client, approve);
  try {
    if (name === 'coverflex_submit_reimbursement') {
      return classifyFailure(await submitReimbursement(writer, args as unknown as Parameters<typeof submitReimbursement>[1]));
    }
    const entry = writeEntries.get(name);
    if (!entry) return { ok: false, code: 'UNKNOWN_TOOL', error: `Unknown tool: ${name}` };
    return classifyFailure(await executeWrite(entry, args, writer));
  } catch (error) {
    return toolFailure(error);
  }
}
