import { readFileSync } from 'node:fs';
import { isMoneyMoving } from './safety.js';

export const WRITE_GROUPS = ['reimbursements', 'finance', 'account', 'benefits'] as const;
export type WriteGroup = typeof WRITE_GROUPS[number];

export interface ToolPolicy {
  market: string;
  experimental: boolean;
  writeGroups: ReadonlySet<WriteGroup>;
}

interface Verification {
  market: string;
  verified_on: string;
  evidence: string;
  tools: string[];
}

const { records } = JSON.parse(readFileSync(
  new URL('../../docs/tool-verifications.json', import.meta.url), 'utf8'
)) as { records: Verification[] };

const verificationByTool = new Map<string, Verification[]>();
for (const record of records) {
  for (const name of record.tools) {
    verificationByTool.set(name, [...verificationByTool.get(name) ?? [], record]);
  }
}

export function toolPolicy(env = process.env): ToolPolicy {
  const names = (env.COVERFLEX_WRITE_GROUPS ?? '').split(',').map((name) => name.trim()).filter(Boolean);
  const invalid = names.find((name) => !WRITE_GROUPS.some((group) => group === name));
  if (invalid) throw new Error('COVERFLEX_WRITE_GROUPS must contain only reimbursements, finance, account, or benefits');
  const market = (env.COVERFLEX_MARKET ?? 'PT').toUpperCase();
  if (!/^[A-Z]{2}$/.test(market)) throw new Error('COVERFLEX_MARKET must be a two-letter country code');
  return {
    market,
    experimental: env.COVERFLEX_ENABLE_EXPERIMENTAL === 'true',
    writeGroups: new Set(names as WriteGroup[]),
  };
}

export function writeGroup(method: string, path: string): WriteGroup {
  if (path.includes('/reimbursements/')) return 'reimbursements';
  if (isMoneyMoving(method, path) ||
      /\/(orders|charges|credits|payments|salary|recurrence|pension-funds|vouchers|welfare|marketplace)(\/|$)/.test(path)) return 'finance';
  if (/\/(accounts|card|cards|communication-preferences|family|identifications|profile|sessions|security-phone|tax-profile|update-email-verification|users)(\/|$)/.test(path)
      || /\/employee\/:userId(\/|$)/.test(path)) return 'account';
  return 'benefits';
}

export function verificationStatus(name: string, market: string) {
  const matching = verificationByTool.get(name)?.filter((record) => record.market === market);
  const latest = matching?.sort((a, b) => b.verified_on.localeCompare(a.verified_on))[0];
  return latest
    ? { status: 'verified' as const, market, last_verified: latest.verified_on, evidence: latest.evidence }
    : { status: 'experimental' as const, market, last_verified: null };
}
