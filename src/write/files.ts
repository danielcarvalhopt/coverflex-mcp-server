import { promises as fs } from 'fs';
import { basename } from 'path';
import type { FormFilePart } from '../api/client.js';

const MAX_BYTES = 10 * 1024 * 1024;

const EXTENSION_TYPES: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.heic': 'image/heic',
  '.webp': 'image/webp',
};

const CANONICAL_TYPES: Record<string, string> = {
  pdf: 'application/pdf',
  'application/pdf': 'application/pdf',
  jpeg: 'image/jpeg',
  jpg: 'image/jpeg',
  'image/jpeg': 'image/jpeg',
  'image/jpg': 'image/jpeg',
  png: 'image/png',
  'image/png': 'image/png',
  heic: 'image/heic',
  'image/heic': 'image/heic',
  webp: 'image/webp',
  'image/webp': 'image/webp',
};

export interface FileInput {
  path?: string;
  base64?: string;
  filename?: string;
  content_type?: string;
  field?: string;
}

export class InputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InputError';
  }
}

export function eurosToCents(euros: number, label = 'amount'): number {
  if (typeof euros !== 'number' || !Number.isFinite(euros)) {
    throw new InputError(`${label} must be a number of euros`);
  }
  if (euros <= 0) {
    throw new InputError(`${label} must be greater than 0`);
  }
  if (/\.\d{3,}/.test(String(euros))) {
    throw new InputError(`${label} must have at most 2 decimal places`);
  }
  const cents = Math.round(euros * 100);
  if (cents <= 0) {
    throw new InputError(`${label} must be greater than 0`);
  }
  return cents;
}

export function assertDateNotFuture(value: string, label = 'purchased_at', now = new Date()): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new InputError(`${label} must be yyyy-MM-dd`);
  }
  const [year, month, day] = value.split('-').map((part) => Number(part));
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    throw new InputError(`${label} is not a real calendar date`);
  }
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  if (value > today) {
    throw new InputError(`${label} cannot be in the future (invoice date max is today)`);
  }
  return value;
}

const INVOICE_NUMBER = /^[a-zA-Z0-9 _'"´'",;.#()/ºª-]*$/;

/**
 * Letters, digits, spaces, '-', '/', and '.' are accepted, along with the
 * punctuation in the web form's regex. Other characters are not known to be
 * rejected by Coverflex (the form regex already omitted '-'), so a dry-run
 * keeps the preview and adds the returned warning. confirm: true still refuses
 * to send them.
 */
export function invoiceNumberWarning(value: string | undefined): string | undefined {
  if (value === undefined || value === '') return undefined;
  if (INVOICE_NUMBER.test(value)) return undefined;
  const odd = [...new Set([...value].filter((char) => !INVOICE_NUMBER.test(char)))].join('');
  return `invoice_number contains ${JSON.stringify(odd)}. Letters, digits, spaces, '-', '/', and '.' are allowed. Coverflex is not known to reject this character, so the dry-run preview is still returned. confirm: true will not send it.`;
}

export function assertInvoiceNumber(value: string | undefined): void {
  const warning = invoiceNumberWarning(value);
  if (warning) {
    throw new InputError(`invoice_number contains characters outside the allowed set. ${warning}`);
  }
}

function typeForName(filename: string, explicit?: string): string {
  if (explicit) {
    const canonical = CANONICAL_TYPES[explicit.trim().toLowerCase()];
    if (!canonical) {
      throw new InputError(`Unsupported file type ${explicit}. Use pdf, jpeg, png, heic, or webp.`);
    }
    return canonical;
  }
  const dot = filename.lastIndexOf('.');
  const ext = dot >= 0 ? filename.slice(dot).toLowerCase() : '';
  const guessed = EXTENSION_TYPES[ext];
  if (!guessed) {
    throw new InputError(`Cannot tell the type of ${filename}. Use a pdf, jpeg, png, heic, or webp file.`);
  }
  return guessed;
}

function assertSize(bytes: number, filename: string): void {
  if (bytes <= 0) throw new InputError(`${filename} is empty`);
  if (bytes > MAX_BYTES) {
    throw new InputError(`${filename} is ${bytes} bytes. The limit checked locally is 10MB.`);
  }
}

export async function loadFile(input: FileInput, fallbackField: string): Promise<FormFilePart> {
  if (!input.path && !input.base64) {
    throw new InputError('Each file needs a local path or base64 contents');
  }
  if (input.path && input.base64) {
    throw new InputError('Pass a file path or base64 contents, not both');
  }

  let data: Buffer;
  let filename: string;
  if (input.path) {
    let stat;
    try {
      stat = await fs.stat(input.path);
    } catch {
      throw new InputError(`File not found: ${input.path}`);
    }
    if (!stat.isFile()) throw new InputError(`Not a file: ${input.path}`);
    assertSize(stat.size, input.path);
    data = await fs.readFile(input.path);
    filename = input.filename || basename(input.path);
  } else {
    const cleaned = input.base64!.replace(/^data:[^;]+;base64,/, '');
    data = Buffer.from(cleaned, 'base64');
    if (data.length === 0) throw new InputError('base64 file decoded to empty contents');
    filename = input.filename || 'upload.bin';
    assertSize(data.length, filename);
  }

  return {
    name: input.field || fallbackField,
    filename,
    contentType: typeForName(filename, input.content_type),
    data,
  };
}

export async function loadFiles(inputs: FileInput[] | undefined, fallbackField: string): Promise<FormFilePart[]> {
  const files: FormFilePart[] = [];
  for (const input of inputs ?? []) {
    files.push(await loadFile(input, fallbackField));
  }
  return files;
}
