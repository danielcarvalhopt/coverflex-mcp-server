import { readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { exclusionFor, normalizeApiPath } from './safety.js';

export interface SpecField {
  name: string;
  type?: string;
  required?: boolean;
  notes?: string;
}

export interface WriteSpecEntry {
  id: string;
  category: string;
  key: string;
  method: string;
  path: string;
  content_type: string;
  web_function?: string;
  body?: SpecField[];
  body_status: 'derived' | 'derived_partial' | 'no_body' | 'unverified';
  notes?: string;
  query?: Record<string, string>;
  idempotency_key?: string;
  response?: string;
  evidence?: string;
}

const specPath = join(dirname(fileURLToPath(import.meta.url)), '../../docs/source/write_spec.json');

let cached: WriteSpecEntry[] | null = null;

export function loadWriteSpec(): WriteSpecEntry[] {
  if (!cached) {
    cached = JSON.parse(readFileSync(specPath, 'utf-8')) as WriteSpecEntry[];
    for (const entry of cached) {
      entry.path = normalizeApiPath(entry.path);
    }
  }
  return cached;
}

export function callableEntries(): WriteSpecEntry[] {
  return loadWriteSpec().filter((entry) => entry.method !== 'unknown' && !exclusionFor(entry.method, entry.path));
}

export function writeToolName(method: string, path: string): string {
  const slug = normalizeApiPath(path)
    .replace(/^\//, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
  return `coverflex_${method.toLowerCase()}_${slug}`;
}

export function pathParamNames(path: string): string[] {
  return [...normalizeApiPath(path).matchAll(/:(\w+)/g)].map((match) => match[1]);
}
