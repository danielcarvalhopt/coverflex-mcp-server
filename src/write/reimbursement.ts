import { randomUUID } from 'crypto';
import {
  CoverflexAPIError,
  CoverflexSCARequiredError,
  type CoverflexClient,
  type FormFieldPart,
  type FormFilePart,
} from '../api/client.js';
import type { NeedsConfirmationResult, ScaRequiredResult, ToolFailure, ToolSuccess } from '../types/write.js';
import { apiFailure, scaResult } from './results.js';
import {
  InputError,
  assertDateNotFuture,
  assertInvoiceNumber,
  eurosToCents,
  invoiceNumberWarning,
  loadFiles,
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

function validate(input: ReimbursementInput): {
  amountCents: number;
  vatCents?: number;
  purchasedAt: string;
} {
  if (!input.category?.trim()) throw new InputError('category is required (benefit slug, not the product slug)');
  if (!input.files?.length && !input.order_id) {
    throw new InputError('Provide invoice files, or order_id to update a draft that was already uploaded');
  }
  if (input.category === 'it-education' && !input.education_level) {
    throw new InputError('education_level is required when category is it-education');
  }
  const purchasedAt = assertDateNotFuture(input.purchased_at);
  const amountCents = eurosToCents(input.amount_euros, 'amount_euros');
  const vatCents = input.vat_euros === undefined ? undefined : eurosToCents(input.vat_euros, 'vat_euros');
  return { amountCents, vatCents, purchasedAt };
}

function fieldMap(fields: FormFieldPart[]): Record<string, string> {
  return Object.fromEntries(fields.map((field) => [field.name, field.value]));
}

export async function submitReimbursement(
  client: CoverflexClient,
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
    invoiceFiles = await loadFiles(input.files, 'files[]');
    supportFiles = await loadFiles(input.support_files, 'support_files[]');
  } catch (error) {
    if (error instanceof InputError) return { ok: false, error: error.message };
    throw error;
  }

  if (!confirmed(input as unknown as Record<string, unknown>)) {
    return dryRun({
      method: 'POST then PUT',
      path: `/employee/orders/reimbursements/${input.category}`,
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
      orderId = uploaded.order_id;
      if (!orderId) return { ok: false, error: 'Upload did not return order_id' };
    } catch (error) {
      if (error instanceof CoverflexSCARequiredError) return scaResult(error);
      if (error instanceof CoverflexAPIError) {
        return apiFailure(error, `Invoice upload failed (${error.statusCode}): ${JSON.stringify(error.response)}`);
      }
      throw error;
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
      formFields: putFields,
      formFiles: supportFiles,
      headers: { 'Idempotency-Key': input.idempotency_key || randomUUID() },
    });
    return {
      ok: true,
      data: {
        order_id: updated.order?.id || orderId,
        category: input.category,
      },
    };
  } catch (error) {
    if (error instanceof CoverflexSCARequiredError) return scaResult(error);
    if (pendingOrders(error)) {
      return {
        needs_confirmation: true,
        order_id: orderId,
        status: 409,
        errors: error.response,
        message: 'Coverflex returned pending_orders. Resubmit with the same order_id and confirm_reimbursement_creation: true. The flag was not set automatically.',
      };
    }
    if (error instanceof CoverflexAPIError) {
      return apiFailure(error, `Reimbursement update failed (${error.statusCode}): ${JSON.stringify(error.response)}`);
    }
    throw error;
  }
}

export async function cancelReimbursement(
  client: CoverflexClient,
  input: { category: string; id: string; confirm?: boolean | string }
): Promise<ToolSuccess | ToolFailure | ScaRequiredResult | DryRunPreview> {
  if (!input.category || !input.id) return { ok: false, error: 'category and id are required' };
  const path = `/employee/orders/reimbursements/${input.category}/${input.id}/cancel`;
  if (!confirmed(input as unknown as Record<string, unknown>)) {
    return dryRun({
      method: 'POST',
      path,
      content_type: 'none',
      warning: 'Cancels a reimbursement order.',
    });
  }
  try {
    const data = await client.call({
      method: 'POST',
      path: `/employee/orders/reimbursements/${encodeURIComponent(input.category)}/${encodeURIComponent(input.id)}/cancel`,
    });
    return { ok: true, data };
  } catch (error) {
    if (error instanceof CoverflexSCARequiredError) return scaResult(error);
    if (error instanceof CoverflexAPIError) {
      return apiFailure(error, `Cancel failed (${error.statusCode}): ${JSON.stringify(error.response)}`);
    }
    throw error;
  }
}

export async function uploadReimbursementFiles(
  client: CoverflexClient,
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
  client: CoverflexClient,
  input: PutReimbursementInput
): Promise<ReimbursementResult> {
  if (!input.category || !input.id) return { ok: false, error: 'category and id are required' };
  if (!Number.isInteger(input.amount_cents) || input.amount_cents <= 0) {
    return { ok: false, error: 'amount_cents must be a positive integer (euros × 100)' };
  }
  let purchasedAt: string;
  try {
    purchasedAt = assertDateNotFuture(input.purchased_at);
    if (input.category === 'it-education' && !input.education_level) {
      throw new InputError('education_level is required when category is it-education');
    }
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
      return apiFailure(error, `Reimbursement update failed (${error.statusCode}): ${JSON.stringify(error.response)}`);
    }
    throw error;
  }
}
