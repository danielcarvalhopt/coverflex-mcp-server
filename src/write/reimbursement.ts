import type { WriteClient } from './approval.js';
import { randomUUID } from 'crypto';
import {
  CoverflexAPIError,
  CoverflexSCARequiredError,
  type FormFieldPart,
  type FormFilePart,
} from '../api/client.js';
import type { NeedsConfirmationResult, ScaRequiredResult, ToolFailure, ToolSuccess } from '../types/write.js';
import { apiFailure, scaResult, toolFailure } from './results.js';
import {
  InputError,
  assertDateNotFuture,
  assertInvoiceNumber,
  eurosToCents,
  invoiceNumberWarning,
  loadFiles,
  uploadBudget,
  type FileInput,
} from './files.js';
import { confirmed, dryRun, type DryRunPreview } from './safety.js';

export interface ReimbursementInput {
  category: string;
  files?: FileInput[];
  order_id?: string;
  amount_euros: number;
  purchased_at: string;
  description?: string;
  vat_euros?: number;
  invoice_number?: string;
  fiscal_year?: number;
  beneficiary_person_id?: string;
  education_level?: string;
  budget_employee_id?: string;
  reimbursable_item_id?: string;
  custom_fields?: Record<string, string | number | boolean>;
  confirm_reimbursement_creation?: boolean;
  support_files?: FileInput[];
  idempotency_key?: string;
  confirm?: boolean | string;
}

export type ReimbursementResult =
  | ToolSuccess
  | ToolFailure
  | ScaRequiredResult
  | NeedsConfirmationResult
  | DryRunPreview;

function pendingOrders(error: unknown): error is CoverflexAPIError {
  if (!(error instanceof CoverflexAPIError) || error.statusCode !== 409) return false;
  const body = error.response as { errors?: { status?: unknown } } | null;
  const status = body?.errors?.status;
  if (Array.isArray(status)) return status.includes('pending_orders');
  return typeof status === 'string' && status.includes('pending_orders');
}

function pushField(fields: FormFieldPart[], name: string, value: string | number | boolean | undefined | null): void {
  if (value === undefined || value === null || value === '') return;
  fields.push({ name, value: String(value) });
}

/**
 * PUT multipart fields, matching getFormDataFromObject on the web payload.
 * Upload (files[]) does not carry these. Money is integer cents:
 * amount[amount] / amount[currency], and vat_amount[amount] / vat_amount[currency].
 * invoice_number is a top-level string, including hyphens (INV-0001).
 */
export function reimbursementFields(input: {
  orderId: string;
  amountCents: number;
  purchasedAt: string;
  description?: string;
  vatCents?: number;
  invoiceNumber?: string;
  fiscalYear?: number;
  beneficiaryPersonId?: string;
  educationLevel?: string;
  budgetEmployeeId?: string;
  reimbursableItemId?: string;
  category: string;
  customFields?: Record<string, string | number | boolean>;
  confirmCreation?: boolean;
}): FormFieldPart[] {
  const fields: FormFieldPart[] = [];
  pushField(fields, 'id', input.orderId);
  pushField(fields, 'amount[amount]', input.amountCents);
  pushField(fields, 'amount[currency]', 'EUR');
  pushField(fields, 'purchased_at', input.purchasedAt);
  pushField(fields, 'description', input.description);
  if (input.vatCents !== undefined) {
    pushField(fields, 'vat_amount[amount]', input.vatCents);
    pushField(fields, 'vat_amount[currency]', 'EUR');
  }
  if (input.category === 'retirement-investment') {
    pushField(fields, 'reimbursable_item_id', input.reimbursableItemId);
  }
  pushField(fields, 'budget_employee_id', input.budgetEmployeeId);
  pushField(fields, 'invoice_number', input.invoiceNumber);
  pushField(fields, 'fiscal_year', input.fiscalYear);
  pushField(fields, 'beneficiary_person_id', input.beneficiaryPersonId);
  pushField(fields, 'education_level', input.educationLevel);
  if (input.confirmCreation) {
    pushField(fields, 'confirm_reimbursement_creation', 'true');
  }
  for (const [fieldId, value] of Object.entries(input.customFields ?? {})) {
    if (value === undefined || value === null || value === '') continue;
    pushField(fields, `custom_fields[][${fieldId}]`, String(value));
  }
  return fields;
}

/** Required only for the exact slug it-education. PT slugs education and education-training do not use it. */
export function educationLevelError(category: string, educationLevel?: string): string | undefined {
  if (category === 'it-education' && !educationLevel) {
    return 'education_level is required only for the slug it-education, not for education or education-training';
  }
  return undefined;
}

function validate(input: ReimbursementInput): {
  amountCents: number;
  vatCents?: number;
  purchasedAt: string;
} {
  if (!input.category?.trim()) throw new InputError('category is required (benefit slug, not the product slug)');
  if (!input.files?.length && !input.order_id) {
    throw new InputError('Provide invoice files, or order_id to update a draft that was already uploaded');
  }
  const education = educationLevelError(input.category, input.education_level);
  if (education) throw new InputError(education);
  const purchasedAt = assertDateNotFuture(input.purchased_at);
  const amountCents = eurosToCents(input.amount_euros, 'amount_euros');
  const vatCents = input.vat_euros === undefined ? undefined : eurosToCents(input.vat_euros, 'vat_euros');
  return { amountCents, vatCents, purchasedAt };
}

function fieldMap(fields: FormFieldPart[]): Record<string, string> {
  return Object.fromEntries(fields.map((field) => [field.name, field.value]));
}

export async function submitReimbursement(
  client: WriteClient,
  input: ReimbursementInput
): Promise<ReimbursementResult> {
  let checked: ReturnType<typeof validate>;
  try {
    checked = validate(input);
  } catch (error) {
    if (error instanceof InputError) return { ok: false, error: error.message };
    throw error;
  }

  const orderIdForPreview = input.order_id || '<order_id from step 1>';
  const fields = reimbursementFields({
    orderId: orderIdForPreview,
    amountCents: checked.amountCents,
    purchasedAt: checked.purchasedAt,
    description: input.description,
    vatCents: checked.vatCents,
    invoiceNumber: input.invoice_number,
    fiscalYear: input.fiscal_year,
    beneficiaryPersonId: input.beneficiary_person_id,
    educationLevel: input.education_level,
    budgetEmployeeId: input.budget_employee_id,
    reimbursableItemId: input.reimbursable_item_id,
    category: input.category,
    customFields: input.custom_fields,
    confirmCreation: input.confirm_reimbursement_creation === true,
  });

  let invoiceFiles: FormFilePart[] = [];
  let supportFiles: FormFilePart[] = [];
  try {
    const budget = uploadBudget();
    if (!input.order_id) invoiceFiles = await loadFiles(input.files, 'files[]', budget);
    supportFiles = await loadFiles(input.support_files, 'support_files[]', budget);
  } catch (error) {
    if (error instanceof InputError) return { ok: false, error: error.message };
    throw error;
  }

  if (!confirmed(input as unknown as Record<string, unknown>)) {
    return dryRun({
      method: input.order_id ? 'PUT' : 'POST then PUT',
      path: `/employee/orders/reimbursements/${input.category}${input.order_id ? `/${input.order_id}` : ''}`,
      content_type: 'multipart/form-data',
      headers: ['Idempotency-Key'],
      fields: fieldMap(fields),
      files: [
        ...invoiceFiles.map((file) => ({
          field: 'files[]',
          filename: file.filename,
          size: file.data.length,
          content_type: file.contentType,
        })),
        ...supportFiles.map((file) => ({
          field: 'support_files[]',
          filename: file.filename,
          size: file.data.length,
          content_type: file.contentType,
        })),
      ],
      warning: [
        'Creates a reimbursement order. A 409 pending_orders response must be confirmed explicitly; it is never auto-confirmed.',
        invoiceNumberWarning(input.invoice_number),
      ].filter(Boolean).join(' '),
    });
  }

  try {
    assertInvoiceNumber(input.invoice_number);
  } catch (error) {
    if (error instanceof InputError) return { ok: false, error: error.message };
    throw error;
  }

  let orderId = input.order_id;
  if (!orderId) {
    try {
      const uploaded = await client.call<{ order_id: string }>({
        method: 'POST',
        path: `/employee/orders/reimbursements/${encodeURIComponent(input.category)}/files`,
        formFiles: invoiceFiles.map((file) => ({ ...file, name: 'files[]' })),
      });
      orderId = uploaded?.order_id;
      if (typeof orderId !== 'string' || !orderId) return { ok: false, error: 'Upload did not return order_id' };
    } catch (error) {
      if (error instanceof CoverflexAPIError) {
        return apiFailure(error, `Invoice upload failed (${error.statusCode}): ${JSON.stringify(error.response)}`);
      }
      return toolFailure(error);
    }
  }

  const putFields = reimbursementFields({
    orderId,
    amountCents: checked.amountCents,
    purchasedAt: checked.purchasedAt,
    description: input.description,
    vatCents: checked.vatCents,
    invoiceNumber: input.invoice_number,
    fiscalYear: input.fiscal_year,
    beneficiaryPersonId: input.beneficiary_person_id,
    educationLevel: input.education_level,
    budgetEmployeeId: input.budget_employee_id,
    reimbursableItemId: input.reimbursable_item_id,
    category: input.category,
    customFields: input.custom_fields,
    confirmCreation: input.confirm_reimbursement_creation === true,
  });

  try {
    const updated = await client.call<{ order?: { id?: string } }>({
      method: 'PUT',
      path: `/employee/orders/reimbursements/${encodeURIComponent(input.category)}/${encodeURIComponent(orderId)}`,
      recoveryOrderId: orderId,
      formFields: putFields,
      formFiles: supportFiles,
      headers: { 'Idempotency-Key': input.idempotency_key || randomUUID() },
    });
    return {
      ok: true,
      data: {
        order_id: updated?.order?.id || orderId,
        category: input.category,
        // invoice_number and vat_amount are PUT fields, not files[] fields.
        // vat_amount.amount is integer cents, the same unit as amount[amount].
        submitted: {
          invoice_number: input.invoice_number ?? null,
          vat_amount: checked.vatCents === undefined ? null : { amount: checked.vatCents, currency: 'EUR' },
        },
        order: updated?.order ?? null,
      },
    };
  } catch (error) {
    if (error instanceof CoverflexSCARequiredError) return { ...scaResult(error), order_id: orderId };
    if (pendingOrders(error)) {
      return {
        needs_confirmation: true,
        order_id: orderId,
        status: 409,
        errors: error.response,
        message: 'Coverflex returned pending_orders. Resubmit with the same order_id and confirm_reimbursement_creation: true. The flag was not set automatically.',
      };
    }
    const failure = error instanceof CoverflexAPIError
      ? apiFailure(error, `Reimbursement update failed (${error.statusCode}): ${JSON.stringify(error.response)}`)
      : toolFailure(error);
    return { ...failure, order_id: orderId };
  }
}

/** About 10s: 0.5s + 1s + 2s + 4s, then one last attempt. */
export const CANCEL_RETRY_DELAYS_MS = [500, 1000, 2000, 4000];

function invalidSubStatus(error: unknown): boolean {
  if (!(error instanceof CoverflexAPIError) || error.statusCode !== 422) return false;
  const body = typeof error.response === 'string' ? error.response : JSON.stringify(error.response ?? '');
  return `${error.message} ${body}`.toLowerCase().includes('invalid sub status');
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Right after submit the order is pending_transfer and cancel returns 422
 * "invalid sub status". A few seconds later it is pending_approval and the
 * same call succeeds. Only that 422 is retried, for about 10 seconds.
 */
export async function cancelReimbursement(
  client: WriteClient,
  input: { category: string; id: string; confirm?: boolean | string },
  retryDelaysMs: number[] = CANCEL_RETRY_DELAYS_MS
): Promise<ToolSuccess | ToolFailure | ScaRequiredResult | DryRunPreview> {
  if (!input.category || !input.id) return { ok: false, error: 'category and id are required' };
  const path = `/employee/orders/reimbursements/${input.category}/${input.id}/cancel`;
  if (!confirmed(input as unknown as Record<string, unknown>)) {
    return dryRun({
      method: 'POST',
      path,
      content_type: 'none',
      warning: 'Cancels a reimbursement order. While status is pending_transfer this returns 422 invalid sub status; the tool retries that error for about 10 seconds, until the order is pending_approval.',
    });
  }
  const attempts = retryDelaysMs.length + 1;
  let last: unknown;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      const data = await client.call({
        method: 'POST',
        path: `/employee/orders/reimbursements/${encodeURIComponent(input.category)}/${encodeURIComponent(input.id)}/cancel`,
        recoveryOrderId: input.id,
      });
      return { ok: true, data };
    } catch (error) {
      if (error instanceof CoverflexSCARequiredError) return scaResult(error);
      last = error;
      const delay = retryDelaysMs[attempt];
      if (!invalidSubStatus(error) || delay === undefined) break;
      await wait(delay);
    }
  }
  if (last instanceof CoverflexAPIError) {
    return { ...apiFailure(last, `Cancel failed (${last.statusCode}): ${JSON.stringify(last.response)}`), order_id: input.id };
  }
  return { ...toolFailure(last), order_id: input.id };
}

export async function uploadReimbursementFiles(
  client: WriteClient,
  input: { category: string; files?: FileInput[]; confirm?: boolean | string }
): Promise<ToolSuccess | ToolFailure | ScaRequiredResult | DryRunPreview> {
  if (!input.category) return { ok: false, error: 'category is required' };
  let files: FormFilePart[];
  try {
    files = await loadFiles(input.files, 'files[]');
  } catch (error) {
    if (error instanceof InputError) return { ok: false, error: error.message };
    throw error;
  }
  if (files.length === 0) return { ok: false, error: 'At least one invoice file is required' };
  const path = `/employee/orders/reimbursements/${input.category}/files`;
  if (!confirmed(input as unknown as Record<string, unknown>)) {
    return dryRun({
      method: 'POST',
      path,
      content_type: 'multipart/form-data',
      files: files.map((file) => ({
        field: 'files[]',
        filename: file.filename,
        size: file.data.length,
        content_type: file.contentType,
      })),
    });
  }
  try {
    const data = await client.call({
      method: 'POST',
      path: `/employee/orders/reimbursements/${encodeURIComponent(input.category)}/files`,
      formFiles: files.map((file) => ({ ...file, name: 'files[]' })),
    });
    return { ok: true, data };
  } catch (error) {
    if (error instanceof CoverflexSCARequiredError) return scaResult(error);
    if (error instanceof CoverflexAPIError) {
      return apiFailure(error, `Invoice upload failed (${error.statusCode}): ${JSON.stringify(error.response)}`);
    }
    throw error;
  }
}

export interface PutReimbursementInput {
  category: string;
  id: string;
  amount_cents: number;
  purchased_at: string;
  description?: string;
  vat_cents?: number;
  invoice_number?: string;
  fiscal_year?: number;
  beneficiary_person_id?: string;
  education_level?: string;
  budget_employee_id?: string;
  reimbursable_item_id?: string;
  custom_fields?: Record<string, string | number | boolean>;
  confirm_reimbursement_creation?: boolean;
  support_files?: FileInput[];
  idempotency_key?: string;
  confirm?: boolean | string;
}

export async function putReimbursement(
  client: WriteClient,
  input: PutReimbursementInput
): Promise<ReimbursementResult> {
  if (!input.category || !input.id) return { ok: false, error: 'category and id are required' };
  if (!Number.isInteger(input.amount_cents) || input.amount_cents <= 0) {
    return { ok: false, error: 'amount_cents must be a positive integer (euros × 100)' };
  }
  let purchasedAt: string;
  try {
    purchasedAt = assertDateNotFuture(input.purchased_at);
    const education = educationLevelError(input.category, input.education_level);
    if (education) throw new InputError(education);
  } catch (error) {
    if (error instanceof InputError) return { ok: false, error: error.message };
    throw error;
  }
  let support: FormFilePart[] = [];
  try {
    support = await loadFiles(input.support_files, 'support_files[]');
  } catch (error) {
    if (error instanceof InputError) return { ok: false, error: error.message };
    throw error;
  }
  const fields = reimbursementFields({
    orderId: input.id,
    amountCents: input.amount_cents,
    purchasedAt,
    description: input.description,
    vatCents: input.vat_cents,
    invoiceNumber: input.invoice_number,
    fiscalYear: input.fiscal_year,
    beneficiaryPersonId: input.beneficiary_person_id,
    educationLevel: input.education_level,
    budgetEmployeeId: input.budget_employee_id,
    reimbursableItemId: input.reimbursable_item_id,
    category: input.category,
    customFields: input.custom_fields,
    confirmCreation: input.confirm_reimbursement_creation === true,
  });
  const path = `/employee/orders/reimbursements/${input.category}/${input.id}`;
  if (!confirmed(input as unknown as Record<string, unknown>)) {
    return dryRun({
      method: 'PUT',
      path,
      content_type: 'multipart/form-data',
      headers: ['Idempotency-Key'],
      fields: Object.fromEntries(fields.map((field) => [field.name, field.value])),
      files: support.map((file) => ({
        field: 'support_files[]',
        filename: file.filename,
        size: file.data.length,
        content_type: file.contentType,
      })),
      warning: invoiceNumberWarning(input.invoice_number),
    });
  }
  try {
    assertInvoiceNumber(input.invoice_number);
  } catch (error) {
    if (error instanceof InputError) return { ok: false, error: error.message };
    throw error;
  }
  try {
    const data = await client.call({
      method: 'PUT',
      path: `/employee/orders/reimbursements/${encodeURIComponent(input.category)}/${encodeURIComponent(input.id)}`,
      recoveryOrderId: input.id,
      formFields: fields,
      formFiles: support,
      headers: { 'Idempotency-Key': input.idempotency_key || randomUUID() },
    });
    return { ok: true, data };
  } catch (error) {
    if (error instanceof CoverflexSCARequiredError) return scaResult(error);
    if (pendingOrders(error)) {
      return {
        needs_confirmation: true,
        order_id: input.id,
        status: 409,
        errors: error.response,
        message: 'Coverflex returned pending_orders. Call this tool again with confirm_reimbursement_creation: true. The flag was not set automatically.',
      };
    }
    if (error instanceof CoverflexAPIError) {
      return { ...apiFailure(error, `Reimbursement update failed (${error.statusCode}): ${JSON.stringify(error.response)}`), order_id: input.id };
    }
    return { ...toolFailure(error), order_id: input.id };
  }
}
