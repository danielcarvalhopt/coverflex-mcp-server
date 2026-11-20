import type { WriteClient } from './approval.js';
import { randomUUID } from 'crypto';
import {
  CoverflexAPIError,
  CoverflexSCARequiredError,
  type FormFieldPart,
  type FormFilePart,
} from '../api/client.js';
import { InputError, loadFiles, type FileInput } from './files.js';
import {
  cancelReimbursement,
  putReimbursement,
  uploadReimbursementFiles,
  type PutReimbursementInput,
} from './reimbursement.js';
import { apiFailure, scaResult } from './results.js';
import { confirmed, dryRun, moneyWarning, normalizeApiPath } from './safety.js';
import { planBody } from './schema.js';
import { pathParamNames, type WriteSpecEntry } from './spec.js';

function fillPath(path: string, args: Record<string, unknown>): string {
  let filled = normalizeApiPath(path);
  for (const name of pathParamNames(path)) {
    const value = args[name];
    if (typeof value !== 'string' || value.length === 0) {
      throw new InputError(`Missing path parameter ${name}`);
    }
    filled = filled.replace(`:${name}`, encodeURIComponent(value));
  }
  return filled;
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

function asRecord(value: unknown): Record<string, unknown> | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  return value as Record<string, unknown>;
}

async function send(
  client: WriteClient,
  entry: WriteSpecEntry,
  path: string,
  args: Record<string, unknown>,
  payload: { jsonBody?: unknown; formFields?: FormFieldPart[]; formFiles?: FormFilePart[] }
): Promise<unknown> {
  const headers: Record<string, string> = {};
  if (entry.idempotency_key) {
    headers['Idempotency-Key'] = typeof args.idempotency_key === 'string' && args.idempotency_key
      ? args.idempotency_key
      : randomUUID();
  }
  try {
    const data = await client.call({
      method: entry.method,
      path,
      jsonBody: payload.jsonBody,
      formFields: payload.formFields,
      formFiles: payload.formFiles,
      headers: Object.keys(headers).length > 0 ? headers : undefined,
      query: asQuery(args.query),
    });
    return { ok: true, data };
  } catch (error) {
    if (error instanceof CoverflexSCARequiredError) return scaResult(error);
    if (error instanceof CoverflexAPIError) {
      return apiFailure(
        error,
        `${entry.method} ${path} failed (${error.statusCode}): ${JSON.stringify(error.response)}`
      );
    }
    throw error;
  }
}

function reimbursementPutInput(args: Record<string, unknown>): PutReimbursementInput {
  return {
    category: String(args.category ?? ''),
    id: String(args.id ?? ''),
    amount_cents: Number(args.amount_cents),
    purchased_at: String(args.purchased_at ?? ''),
    description: typeof args.description === 'string' ? args.description : undefined,
    vat_cents: args.vat_cents === undefined ? undefined : Number(args.vat_cents),
    invoice_number: typeof args.invoice_number === 'string' ? args.invoice_number : undefined,
    fiscal_year: args.fiscal_year === undefined ? undefined : Number(args.fiscal_year),
    beneficiary_person_id: typeof args.beneficiary_person_id === 'string' ? args.beneficiary_person_id : undefined,
    education_level: typeof args.education_level === 'string' ? args.education_level : undefined,
    budget_employee_id: typeof args.budget_employee_id === 'string' ? args.budget_employee_id : undefined,
    reimbursable_item_id: typeof args.reimbursable_item_id === 'string' ? args.reimbursable_item_id : undefined,
    custom_fields: asRecord(args.custom_fields) as PutReimbursementInput['custom_fields'],
    confirm_reimbursement_creation: args.confirm_reimbursement_creation === true,
    support_files: Array.isArray(args.support_files) ? args.support_files as FileInput[] : undefined,
    idempotency_key: typeof args.idempotency_key === 'string' ? args.idempotency_key : undefined,
    confirm: args.confirm as boolean | string | undefined,
  };
}

export async function executeWrite(
  entry: WriteSpecEntry,
  args: Record<string, unknown>,
  client: WriteClient
): Promise<unknown> {
  if (entry.key === 'EMPLOYEE.ORDERS.REIMBURSEMENTS.FILES') {
    return uploadReimbursementFiles(client, {
      category: String(args.category ?? ''),
      files: Array.isArray(args.files) ? args.files as FileInput[] : undefined,
      confirm: args.confirm as boolean | string | undefined,
    });
  }
  if (entry.key === 'EMPLOYEE.ORDERS.REIMBURSEMENTS.DETAIL' && entry.method === 'PUT') {
    return putReimbursement(client, reimbursementPutInput(args));
  }
  if (entry.key === 'EMPLOYEE.ORDERS.REIMBURSEMENTS.CANCEL') {
    return cancelReimbursement(client, {
      category: String(args.category ?? ''),
      id: String(args.id ?? ''),
      confirm: args.confirm as boolean | string | undefined,
    });
  }

  let path: string;
  try {
    path = fillPath(entry.path, args);
  } catch (error) {
    if (error instanceof InputError) return { ok: false, error: error.message };
    throw error;
  }

  const plan = planBody(entry);
  const warning = moneyWarning(entry.method, entry.path);
  const query = asQuery(args.query);
  const queryStrings = query
    ? Object.fromEntries(Object.entries(query).filter(([, value]) => value !== undefined).map(([key, value]) => [key, String(value)]))
    : undefined;

  if (plan.mode === 'none') {
    if (!confirmed(args)) {
      return dryRun({ method: entry.method, path, content_type: 'none', query: queryStrings, warning });
    }
    return send(client, entry, path, args, {});
  }

  const fileInputs = Array.isArray(args.files) ? args.files as FileInput[] : [];
  const rawFields = asRecord(args.fields) ?? {};
  const useJson = plan.jsonAlternative && args.body !== undefined;
  if (useJson && (!asRecord(args.body) || fileInputs.length > 0 || Object.keys(rawFields).length > 0)) {
    return { ok: false, error: 'Pass a JSON object in body, or pass multipart fields and files. Choose one format.' };
  }

  if (plan.mode === 'multipart' && !useJson) {
    if (plan.jsonAlternative) {
      const payload = rawFields.payload;
      if (typeof payload !== 'string' || fileInputs.length === 0) {
        return { ok: false, error: 'Provide fields.payload with JSON form values and at least one file.' };
      }
      try {
        if (!asRecord(JSON.parse(payload))) return { ok: false, error: 'fields.payload must encode a JSON object.' };
      } catch {
        return { ok: false, error: 'fields.payload must encode a JSON object.' };
      }
    }
    const formFields: FormFieldPart[] = [];
    for (const [key, value] of Object.entries(rawFields)) {
      if (value === undefined || value === null || value === '') continue;
      if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
        formFields.push({ name: key, value: String(value) });
      }
    }
    let formFiles: FormFilePart[];
    try {
      formFiles = await loadFiles(fileInputs, 'file');
    } catch (error) {
      if (error instanceof InputError) return { ok: false, error: error.message };
      throw error;
    }
    if (formFields.length === 0 && formFiles.length === 0) {
      return { ok: false, error: plan.jsonAlternative
        ? 'Pass a JSON body or provide multipart fields or files.'
        : 'Provide multipart fields or files.' };
    }
    if (!confirmed(args)) {
      return dryRun({
        method: entry.method,
        path,
        content_type: 'multipart/form-data',
        query: queryStrings,
        fields: Object.fromEntries(formFields.map((field) => [field.name, field.value])),
        files: formFiles.map((file) => ({
          field: file.name,
          filename: file.filename,
          size: file.data.length,
          content_type: file.contentType,
        })),
        headers: entry.idempotency_key ? ['Idempotency-Key'] : undefined,
        warning,
      });
    }
    return send(client, entry, path, args, { formFields, formFiles });
  }

  const body = args.body;
  if (!confirmed(args)) {
    return dryRun({
      method: entry.method,
      path,
      content_type: 'application/json',
      query: queryStrings,
      body: body ?? {},
      headers: entry.idempotency_key ? ['Idempotency-Key'] : undefined,
      warning,
    });
  }
  if (plan.mode === 'typed' && plan.schema) {
    const parsed = plan.schema.safeParse(body ?? {});
    if (!parsed.success) {
      const detail = parsed.error.issues.map((issue) => `${issue.path.join('.') || 'body'}: ${issue.message}`).join('; ');
      return { ok: false, error: `Invalid body. ${detail}` };
    }
    return send(client, entry, path, args, { jsonBody: parsed.data });
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, error: `${plan.note} Pass a JSON object in body.` };
  }
  return send(client, entry, path, args, { jsonBody: body });
}
