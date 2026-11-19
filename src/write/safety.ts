import { readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

export interface WriteExclusion {
  method: string;
  path: string;
  reason: string;
}

export function writesEnabled(): boolean {
  return process.env.COVERFLEX_ENABLE_WRITES === 'true';
}

export function normalizeApiPath(path: string): string {
  return path.replace(/\{(\w+)\}/g, ':$1');
}

let cachedExclusions: WriteExclusion[] | null = null;

export function writeExclusions(): WriteExclusion[] {
  if (!cachedExclusions) {
    const raw = readFileSync(join(root, 'docs/write-exclusions.json'), 'utf-8');
    cachedExclusions = JSON.parse(raw) as WriteExclusion[];
  }
  return cachedExclusions;
}

export function exclusionFor(method: string, path: string): WriteExclusion | undefined {
  const normalized = normalizeApiPath(path);
  if (normalized.startsWith('/candidate/')) {
    return {
      method,
      path: normalized,
      reason: 'Candidate pre-hire offer flow, not an employee action.',
    };
  }
  const methodKey = method === 'unknown' ? '?' : method;
  return writeExclusions().find((item) => {
    const itemMethod = item.method === 'unknown' ? '?' : item.method;
    return normalizeApiPath(item.path) === normalized && (itemMethod === methodKey || itemMethod === '*');
  });
}

const MONEY_WARNING =
  'WARNING: this moves money or creates a financial order. Send it only after the user has explicitly confirmed the amount and the recipient.';

export function isMoneyMoving(method: string, path: string): boolean {
  if (method === 'DELETE') return false;
  const normalized = normalizeApiPath(path);
  if (normalized.includes('/reimbursements/')) return false;
  if (/\/employee\/orders(\/|$)/.test(normalized)) return true;
  if (normalized === '/employee/marketplace/apple/stores/apple/orders') return true;
  if (normalized === '/employee/salary/ewa/request') return true;
  if (normalized === '/employee/credits/withdrawal') return true;
  if (normalized === '/employee/pension-funds/contribution') return true;
  if (normalized.includes('/employee/payments/')) return true;
  if (normalized === '/employee/welfare/fringe/topup') return true;
  return false;
}

export function moneyWarning(method: string, path: string): string | undefined {
  return isMoneyMoving(method, path) ? MONEY_WARNING : undefined;
}

export function isDestructive(method: string, path: string): boolean {
  if (method === 'DELETE') return true;
  if (path.endsWith('/cancel') || path.endsWith('/cancellation')) return true;
  if (path.endsWith('/opt-out') || path.endsWith('/exclusions')) return true;
  if (path.includes('/lock/')) return true;
  return false;
}

const SECRET_TOKENS = new Set(['pin', 'pan', 'cvv', 'otp', 'token', 'password', 'iban']);

const SECRET_PHRASES = [
  ['card', 'number'],
  ['bank', 'account'],
  ['account', 'number'],
  ['verification', 'code'],
  ['security', 'code'],
];

function keyTokens(key: string): string[] {
  const split = key
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1_$2');
  return split.split(/[^a-zA-Z0-9]+/).map((token) => token.toLowerCase()).filter((token) => token.length > 0);
}

export function isSecretKey(key: string): boolean {
  const tokens = keyTokens(key);
  if (tokens.some((token) => SECRET_TOKENS.has(token))) return true;
  return SECRET_PHRASES.some((phrase) => tokens.some((_, index) => (
    index + phrase.length <= tokens.length && phrase.every((part, offset) => tokens[index + offset] === part)
  )));
}

export function redactValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map((item) => redactValue(item));
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, inner] of Object.entries(value as Record<string, unknown>)) {
      out[key] = isSecretKey(key) ? '***' : redactValue(inner);
    }
    return out;
  }
  return value;
}

export function confirmed(args: Record<string, unknown>): boolean {
  return args.confirm === true || args.confirm === 'true';
}

export interface DryRunPreview {
  dry_run: true;
  method: string;
  path: string;
  content_type: string;
  query?: Record<string, string>;
  headers?: string[];
  body?: unknown;
  fields?: Record<string, string>;
  files?: Array<{ field: string; filename: string; size: number; content_type: string }>;
  warning?: string;
  message: string;
}

export function dryRun(preview: Omit<DryRunPreview, 'dry_run' | 'message'>): DryRunPreview {
  return {
    dry_run: true,
    ...preview,
    body: preview.body === undefined ? undefined : redactValue(preview.body),
    fields: preview.fields === undefined ? undefined : redactValue(preview.fields) as Record<string, string>,
    message: 'Nothing was sent. Pass confirm: true to perform this request.',
  };
}
