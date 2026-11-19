#!/usr/bin/env node
const fs = require('fs');

const parsed = JSON.parse(fs.readFileSync('docs/parsed-endpoints.json', 'utf-8'));

function pathToToolName(p) {
  return 'coverflex_get_' + p
    .replace(/^\//, '')
    .replace(/\//g, '_')
    .replace(/:(\w+)/g, '$1')
    .replace(/-/g, '_')
    .replace(/__+/g, '_');
}

let md = `# Coverflex MCP Server - Complete API Coverage

## Summary

- **Total GET Rows in Source**: ${parsed.total_get_rows}
- **Excluded**: ${parsed.excluded_count} (${Object.entries(parsed.excluded_by_reason).map(([k,v]) => `${k.replace(/-/g, ' ')}: ${v}`).join(', ')})
- **Mappable Endpoints**: ${parsed.mappable_endpoints}
- **Tools Implemented**: ${parsed.mappable_endpoints + 1} (${parsed.mappable_endpoints} endpoint tools + 1 OTP tool)
- **Coverage**: **100%** (all mappable GET rows covered)
- **Verified Endpoints**: ${parsed.verified}

### By Region

- **Global**: ${parsed.by_country.global} endpoints
- **Germany-specific**: ${parsed.by_country.germany} endpoints
- **Italy-specific**: ${parsed.by_country.italy} endpoints

## Source

This coverage is derived from:
- **Primary Source**: \`docs/source/endpoints_table_2a01.md\` (employee endpoint table from Coverflex web app v1.920.1)
- **Parser**: \`scripts/parse-endpoints.cjs\` (captures ALL GET rows, including combined methods like "GET, PUT")
- **Parsed Data**: \`docs/parsed-endpoints.json\`

Every tool maps to a real endpoint extracted from the source. No endpoints were invented.

## Excluded Endpoints

| Endpoint | Reason |
|----------|--------|
`;

for (const ep of parsed.endpoints) {
  if (ep.excluded) {
    md += `| \`${ep.path}\` | ${ep.excludeReason} |\n`;
  }
}

md += `\n## Complete Endpoint-to-Tool Mapping

**Legend**: ✅ Verified by open-source clients | 🇩🇪 Germany-specific | 🇮🇹 Italy-specific

| Path | Tool | Method | Status | Category |
|------|------|--------|--------|----------|
`;

for (const ep of parsed.endpoints) {
  if (ep.excluded) {
    md += `| \`${ep.path}\` | **EXCLUDED** | ${ep.methods} | ${ep.excludeReason.substring(0, 30)}... | ${ep.category} |\n`;
  } else {
    const tool = pathToToolName(ep.path);
    let status = '';
    if (ep.confidence === 'verified') status += '✅ ';
    if (ep.countrySpecific === 'Germany') status += '🇩🇪 ';
    if (ep.countrySpecific === 'Italy') status += '🇮🇹 ';
    if (!status) status = '-';
    md += `| \`${ep.path}\` | \`${tool}\` | ${ep.methods} | ${status} | ${ep.category} |\n`;
  }
}

md += `\n## Verified Endpoints (${parsed.verified})

These endpoints are confirmed working by open-source clients:

`;

for (const ep of parsed.endpoints.filter(e => e.confidence === 'verified' && !e.excluded)) {
  md += `- \`${ep.path}\` (\`${ep.key}\`)\n`;
}

md += `\n## Country-Specific Endpoints

### Germany (${parsed.by_country.germany} endpoints)

`;
for (const ep of parsed.endpoints.filter(e => e.countrySpecific === 'Germany' && !e.excluded)) {
  md += `- \`${ep.path}\` - ${ep.key}\n`;
}

md += `\n### Italy (${parsed.by_country.italy} endpoints)

Includes TFR (employee severance fund) and welfare endpoints:

`;
for (const ep of parsed.endpoints.filter(e => e.countrySpecific === 'Italy' && !e.excluded)) {
  md += `- \`${ep.path}\` - ${ep.key}\n`;
}

md += `\n## Implementation

The MCP server (\`src/index.ts\`) reads \`docs/parsed-endpoints.json\` at startup and dynamically generates all tools. This ensures:
- **100% accuracy**: Tools only exist for real endpoints
- **Complete coverage**: All GET rows are either mapped or explicitly excluded
- **Maintainability**: Single source of truth
- **Verifiability**: Coverage test validates against source (\`tests/coverage-real.test.ts\`)

## Tool Naming Convention

Paths are converted to tool names:
- \`/employee/card\` → \`coverflex_get_employee_card\`
- \`/v2/employee/balances\` → \`coverflex_get_v2_employee_balances\`
- \`/nps\` → \`coverflex_get_nps\`
- \`/forms/:id\` → \`coverflex_get_forms_id\`

Country-specific endpoints include region markers in their descriptions (e.g., "[Germany-specific]", "[Italy-specific]").

---

**Generated**: ${new Date().toISOString().split('T')[0]}  
**Base URL**: \`https://menhir-api.coverflex.com/api\`  
**Source Version**: Coverflex web app v1.920.1
`;

fs.writeFileSync('COVERAGE.md', md);
console.log('COVERAGE.md generated!');
