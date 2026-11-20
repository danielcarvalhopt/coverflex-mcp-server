import { z } from 'zod/v4';
import type { SpecField, WriteSpecEntry } from './spec.js';

export type BodyMode = 'none' | 'typed' | 'passthrough' | 'multipart';

export interface BodyPlan {
  mode: BodyMode;
  note: string;
  schema?: z.ZodTypeAny;
  jsonAlternative?: boolean;
}

export function bodyInputSchema(schema?: z.ZodTypeAny): Record<string, unknown> {
  if (!schema) return { type: 'object' };
  const json = z.toJSONSchema(schema, { target: 'draft-7', io: 'input', unrepresentable: 'any' });
  delete json.$schema;
  return json;
}

const SIMPLE_NAME = /^[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*)*$/;

function statusNote(status: WriteSpecEntry['body_status']): string {
  if (status === 'derived') return 'Body shape derived from the web bundle.';
  if (status === 'derived_partial') return 'Body shape partial — passthrough. The documented keys are hints from call sites, not a closed schema.';
  if (status === 'unverified') return 'Body shape unverified.';
  return 'No request body.';
}

function zodForField(field: SpecField): z.ZodTypeAny {
  const type = field.type || 'string';
  const lower = type.toLowerCase();
  if (lower === 'string[]') return z.array(z.string());
  const quoted = [...type.matchAll(/'([^']+)'/g)]
    .map((match) => match[1])
    .filter((value) => /^[a-z0-9_-]+$/i.test(value));
  if (quoted.length >= 2 && !lower.includes('money')) {
    return z.enum(quoted as [string, ...string[]]);
  }
  if (lower.includes('money')) {
    return z.object({
      amount: z.number().int(),
      currency: z.string().min(1),
    });
  }
  if (lower.includes('boolean')) return z.boolean();
  if (lower.includes('integer') || lower.includes('number') || lower.includes('cents')) {
    let schema = z.number();
    if (lower.includes('integer') || lower.includes('cents')) schema = schema.int();
    const range = type.match(/(\d+)\s*-\s*(\d+)/);
    if (range) schema = schema.min(Number(range[1])).max(Number(range[2]));
    return schema;
  }
  if (lower.includes('array')) return z.array(z.unknown());
  if (lower.includes('object') || lower.includes('unknown')) return z.record(z.string(), z.unknown());
  if (lower.includes('null')) return z.string().nullable();
  if (lower.includes('yyyy-mm-dd')) return z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
  return z.string();
}

interface Slot {
  required: boolean;
  schema?: z.ZodTypeAny;
  children?: Map<string, Slot>;
}

function slotRequired(slot: Slot): boolean {
  if (slot.required) return true;
  if (!slot.children) return false;
  for (const child of slot.children.values()) {
    if (slotRequired(child)) return true;
  }
  return false;
}

function objectFrom(level: Map<string, Slot>): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const [key, slot] of level) {
    let schema: z.ZodTypeAny = slot.children ? objectFrom(slot.children) : (slot.schema ?? z.unknown());
    if (!slotRequired(slot)) schema = schema.optional();
    shape[key] = schema;
  }
  return z.object(shape).passthrough();
}

export function zodForFields(fields: SpecField[]): z.ZodTypeAny {
  const root = new Map<string, Slot>();
  for (const field of fields) {
    const parts = field.name.split('.');
    let level = root;
    parts.forEach((part, index) => {
      let slot = level.get(part);
      if (!slot) {
        slot = { required: false };
        level.set(part, slot);
      }
      if (index === parts.length - 1) {
        slot.schema = zodForField(field);
        slot.required = Boolean(field.required);
      } else {
        if (!slot.children) slot.children = new Map();
        level = slot.children;
      }
    });
  }
  return objectFrom(root);
}

export function describeFields(fields: SpecField[] | undefined): string {
  if (!fields?.length) return '';
  return fields
    .map((field) => {
      const required = field.required ? 'required' : 'optional';
      const notes = field.notes ? ` (${field.notes})` : '';
      return `${field.name} [${required}, ${field.type || 'string'}]${notes}`;
    })
    .join('; ');
}

export function planBody(entry: WriteSpecEntry): BodyPlan {
  const fields = entry.body ?? [];
  const note = statusNote(entry.body_status);
  if (entry.body_status === 'no_body' || entry.content_type === 'none') {
    return { mode: 'none', note };
  }
  if (entry.content_type.includes('multipart')) {
    const jsonAlternative = entry.content_type.includes('json');
    return {
      mode: 'multipart',
      jsonAlternative,
      note: `${note} ${jsonAlternative ? 'Use body for JSON, or ' : 'Pass '}text parts in fields and uploads in files for multipart.`,
    };
  }
  const complex = fields.some((field) => !SIMPLE_NAME.test(field.name));
  if (entry.body_status !== 'derived' || complex || fields.length === 0) {
    return {
      mode: 'passthrough',
      note,
      schema: z.record(z.string(), z.unknown()),
    };
  }
  return { mode: 'typed', note, schema: zodForFields(fields) };
}
