#!/usr/bin/env node
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const reads = JSON.parse(fs.readFileSync(path.join(root, 'docs/parsed-endpoints.json'), 'utf-8'));
const writes = JSON.parse(fs.readFileSync(path.join(root, 'docs/source/write_spec.json'), 'utf-8'));
const exclusions = JSON.parse(fs.readFileSync(path.join(root, 'docs/write-exclusions.json'), 'utf-8'));

function normalize(p) {
  return p.replace(/\{(\w+)\}/g, ':$1');
}
function readTool(p) {
  return 'coverflex_get_' + p.replace(/^\//, '').replace(/\//g, '_').replace(/:(\w+)/g, '$1').replace(/-/g, '_').replace(/_+/g, '_');
}
function writeTool(method, p) {
  const slug = normalize(p).replace(/^\//, '').replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '');
  return `coverflex_${method.toLowerCase()}_${slug}`;
}
function excludedWrite(method, p) {
  const normalized = normalize(p);
  if (normalized.startsWith('/candidate/')) return 'Candidate pre-hire offer flow, not an employee action.';
  const key = method === 'unknown' ? '?' : method;
  const hit = exclusions.find((item) => normalize(item.path) === normalized && (item.method === key || item.method === method));
  return hit ? hit.reason : null;
}

const counts = { derived: 0, derived_partial: 0, no_body: 0, unverified: 0, excluded: 0, tools: 0 };
const lines = [];
lines.push('# Coverflex MCP coverage');
lines.push('');
lines.push('Generated from `docs/source/endpoints_table_2a01.md`, `docs/parsed-endpoints.json`, and `docs/source/write_spec.json`. Do not edit by hand.');
lines.push('');
lines.push('## Reads');
lines.push('');
lines.push('These counts describe the inventory. By default the MCP enables only tools with recorded verification for the configured market. The `coverflex_tool_catalog` tool and `docs/tool-verifications.json` document verification status and dates.');
lines.push('');
lines.push(`- GET rows parsed: **${reads.total_get_rows}**`);
lines.push(`- Excluded: **${reads.excluded_count}** (${Object.entries(reads.excluded_by_reason).map(([k, v]) => `${k}: ${v}`).join(', ')})`);
lines.push(`- Read tools: **${reads.mappable_endpoints}**`);
lines.push(`- Verified by open-source clients: **${reads.verified}**`);
lines.push(`- Germany: ${reads.by_country.germany}, Italy: ${reads.by_country.italy}, other: ${reads.by_country.global}`);
lines.push('');
lines.push('| Path | Tool or exclusion | Methods |');
lines.push('|---|---|---|');
for (const entry of reads.endpoints) {
  const tool = entry.excluded ? `excluded: ${entry.excludeReason}` : `\`${readTool(entry.path)}\``;
  const where = entry.countrySpecific ? ` ${entry.countrySpecific}` : '';
  lines.push(`| \`${entry.path}\` | ${tool}${where} | ${entry.methods} |`);
}

lines.push('');
lines.push('## Extra tools');
lines.push('');
lines.push('`coverflex_list_reimbursements` is not a source-table row. It pages `GET /employee/movements` with `filters[subcategory_in][]=reimbursement`. `movement_status` is the transfer movement (for example `on_hold`) and is not the reimbursement order status. `include_order_details` defaults to true and loads `GET /employee/orders/reimbursements/:category/:id`, then sets `status` from the order when that call succeeds. Coverflex returns no `invoice_number`, so duplicate checks use amount, date, and description.');
lines.push('');
lines.push('## Writes');
lines.push('');
lines.push('Write tools require `COVERFLEX_ENABLE_WRITES=true` and a group selected in `COVERFLEX_WRITE_GROUPS`. `confirm: true` requests interactive approval; omitting it returns a dry-run preview. `coverflex_submit_reimbursement` is an extra high-level tool and is not a separate source row.');
lines.push('');
lines.push('| Method | Path | Tool or exclusion | Body |');
lines.push('|---|---|---|---|');
for (const entry of writes) {
  const reason = excludedWrite(entry.method, entry.path);
  let tool;
  if (reason) {
    tool = `excluded: ${reason}`;
    counts.excluded += 1;
  } else {
    tool = `\`${writeTool(entry.method, entry.path)}\``;
    counts.tools += 1;
    counts[entry.body_status] = (counts[entry.body_status] || 0) + 1;
  }
  lines.push(`| ${entry.method} | \`${normalize(entry.path)}\` | ${tool} | ${reason ? '—' : entry.body_status} |`);
}
lines.push('');
lines.push('### Write counts');
lines.push('');
lines.push(`- Spec rows: **${writes.length}**`);
lines.push(`- Write tools from the spec: **${counts.tools}** plus \`coverflex_submit_reimbursement\``);
lines.push(`- Excluded: **${counts.excluded}**`);
lines.push(`- Body derived: **${counts.derived}**`);
lines.push(`- Body derived_partial (passthrough): **${counts.derived_partial}**`);
lines.push(`- No body: **${counts.no_body}**`);
lines.push(`- Body unverified (passthrough): **${counts.unverified}**`);
lines.push('');
const specKeys = new Set(writes.map((entry) => `${entry.method} ${normalize(entry.path)}`));
const table = fs.readFileSync(path.join(root, 'docs/source/endpoints_table_2a01.md'), 'utf-8');
const extra = [];
for (const line of table.split('\n')) {
  if (!line.startsWith('|') || line.startsWith('|---') || line.startsWith('| Área')) continue;
  const parts = line.split('|').map((part) => part.trim().replace(/`/g, '')).filter(Boolean);
  if (parts.length < 5) continue;
  const methods = parts[2].split(',').map((method) => method.trim());
  const rowPath = normalize(parts[3]);
  for (const method of methods) {
    if (!['POST', 'PUT', 'PATCH', 'DELETE', '?'].includes(method)) continue;
    const key = `${method === '?' ? 'unknown' : method} ${rowPath}`;
    if (specKeys.has(key) || specKeys.has(`${method} ${rowPath}`)) continue;
    if (method !== '?' && specKeys.has(`${method} ${rowPath}`)) continue;
    const reason = excludedWrite(method === '?' ? 'unknown' : method, rowPath);
    if (!writes.some((entry) => normalize(entry.path) === rowPath && (entry.method === method || (method === '?' && entry.method === 'unknown')))) {
      extra.push({ method, path: rowPath, reason: reason || 'Not in the write spec' });
    }
  }
}
if (extra.length) {
  lines.push('Source write or unknown-method rows that are not separate spec entries:');
  lines.push('');
  lines.push('| Method | Path | Reason |');
  lines.push('|---|---|---|');
  for (const row of extra) {
    lines.push(`| ${row.method} | \`${row.path}\` | ${row.reason || 'excluded'} |`);
  }
  lines.push('');
}
lines.push('Card secrets, PIN set, and Stripe card-setup or payment-request calls are excluded. `/employee/sca/send-otp` is excluded because the web app never calls it.');
lines.push('');

fs.writeFileSync(path.join(root, 'COVERAGE.md'), lines.join('\n'));
console.log(JSON.stringify({ reads: reads.mappable_endpoints, ...counts, spec: writes.length }, null, 2));
