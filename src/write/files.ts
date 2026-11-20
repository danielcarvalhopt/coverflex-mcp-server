import { constants, promises as fs } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import type { FormFilePart } from '../api/client.js';

const MAX_BYTES = 10 * 1024 * 1024;
const MAX_REQUEST_BYTES = 20 * 1024 * 1024;
export const MAX_REQUEST_FILES = 8;

export function uploadBudget() {
  return { remainingBytes: MAX_REQUEST_BYTES, remainingFiles: MAX_REQUEST_FILES };
}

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

function assertSize(bytes: number, budget: ReturnType<typeof uploadBudget>): void {
  if (bytes <= 0) throw new InputError('Attachment is empty');
  if (bytes > MAX_BYTES) {
    throw new InputError('The attachment exceeds the 10 MiB per-file limit');
  }
  if (bytes > budget.remainingBytes) throw new InputError('Attachments exceed the 20 MiB request limit');
}

async function readAttachment(path: string, budget: ReturnType<typeof uploadBudget>): Promise<Buffer> {
  const configured = process.env.COVERFLEX_UPLOAD_DIR;
  if (!configured) throw new InputError('Local file upload is disabled. Set COVERFLEX_UPLOAD_DIR or use base64.');
  if (!constants.O_NOFOLLOW) throw new InputError('Safe local file upload is not supported on this platform. Use base64.');
  const root = resolve(configured);
  const candidate = resolve(root, path);
  if (dirname(candidate) !== root) {
    throw new InputError('An attachment must be a file directly inside COVERFLEX_UPLOAD_DIR');
  }
  let file;
  try {
    const directory = await fs.realpath(root);
    file = await fs.open(join(directory, basename(candidate)), constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  } catch {
    throw new InputError('Attachment not found or access denied. Symbolic links are not allowed.');
  }
  try {
    const info = await file.stat();
    if (!info.isFile() || info.nlink !== 1) throw new InputError('Attachments must be regular files without hard links');
    assertSize(info.size, budget);

    // Read from the descriptor checked above. Bound the read even if the file grows.
    const bytes = Buffer.allocUnsafe(info.size + 1);
    let offset = 0;
    while (offset < bytes.length) {
      const { bytesRead } = await file.read(bytes, offset, bytes.length - offset);
      if (!bytesRead) break;
      offset += bytesRead;
    }
    const after = await file.stat();
    if (offset !== info.size || after.mtimeMs !== info.mtimeMs || after.ctimeMs !== info.ctimeMs) {
      throw new InputError('The attachment changed while it was being read. Retry with a stable copy.');
    }
    return bytes.subarray(0, offset);
  } finally {
    await file.close();
  }
}

export async function loadFile(
  input: FileInput,
  fallbackField: string,
  budget = uploadBudget(),
): Promise<FormFilePart> {
  if (!input.path && !input.base64) {
    throw new InputError('Each file needs a local path or base64 contents');
  }
  if (input.path && input.base64) {
    throw new InputError('Pass a file path or base64 contents, not both');
  }
  if (budget.remainingFiles <= 0) throw new InputError('At most 8 attachments can be used per request');

  let data: Buffer;
  let filename: string;
  if (input.path) {
    data = await readAttachment(input.path, budget);
    filename = input.filename || basename(input.path);
  } else {
    const cleaned = input.base64!.replace(/^data:[^;]+;base64,/, '');
    const length = cleaned.length - (cleaned.endsWith('==') ? 2 : cleaned.endsWith('=') ? 1 : 0);
    assertSize(Math.floor(length * 6 / 8), budget);
    if (length % 4 === 1 || !/^[A-Za-z0-9+/]+={0,2}$/.test(cleaned) ||
        (length < cleaned.length && cleaned.length % 4 !== 0)) {
      throw new InputError('Attachment must contain valid base64');
    }
    data = Buffer.from(cleaned, 'base64');
    filename = input.filename || 'upload.bin';
  }

  const contentType = typeForName(filename, input.content_type);
  budget.remainingBytes -= data.length;
  budget.remainingFiles -= 1;
  return {
    name: input.field || fallbackField,
    filename,
    contentType,
    data,
  };
}

export async function loadFiles(
  inputs: FileInput[] | undefined,
  fallbackField: string,
  budget = uploadBudget(),
): Promise<FormFilePart[]> {
  if ((inputs?.length ?? 0) > budget.remainingFiles) throw new InputError('At most 8 attachments can be used per request');
  const files: FormFilePart[] = [];
  for (const input of inputs ?? []) {
    files.push(await loadFile(input, fallbackField, budget));
  }
  return files;
}
