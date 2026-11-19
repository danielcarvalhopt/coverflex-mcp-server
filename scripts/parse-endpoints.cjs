#!/usr/bin/env node
const fs = require('fs');
const path = require('path');

// Read the markdown table
const mdPath = path.join(__dirname, '../docs/source/endpoints_table_2a01.md');
const content = fs.readFileSync(mdPath, 'utf-8');

// Parse table rows
const lines = content.split('\n');
const endpoints = [];

for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  if (!line.trim() || !line.includes('|')) continue;
  if (line.startsWith('|---|') || line.startsWith('| Área |')) continue; // Skip headers
  
  const parts = line.split('|').map(p => p.trim().replace(/`/g, '')).filter(p => p);
  if (parts.length < 5) continue;
  
  let [category, key, methods, pathRaw, confidence] = parts;
  if (!category || !key || !methods || !pathRaw) continue;
  
  // Normalize path (handle both :param and {id} styles)
  const pathNormalized = pathRaw.replace(/\{(\w+)\}/g, ':$1');
  
  // Parse methods (handle combined like "GET, PUT", "GET, PATCH", etc.)
  const methodList = methods.split(',').map(m => m.trim()).filter(m => m);
  const hasGet = methodList.includes('GET') || methods.includes('?');
  
  // Determine exclusion reason
  let excluded = null;
  let excludeReason = null;
  
  if (
    pathNormalized.includes('sensitive-details') ||
    pathNormalized.includes('sensitive-pin') ||
    pathNormalized.includes('/pin/one-time-token') ||
    pathNormalized.endsWith('/pin/set') ||
    pathNormalized.includes('/card/:cardId/pin')
  ) {
    excluded = 'security-card-secrets';
    excludeReason = 'Card PAN/CVV/PIN must never be exposed to the model';
  } else if (pathNormalized.startsWith('/candidate/')) {
    excluded = 'pre-hire-offer-flow';
    excludeReason = 'Candidate endpoints are pre-hire offer flow, not employee-facing';
  }
  
  // Determine country/region specificity
  let countrySpecific = null;
  if (category.includes('Alemanha') || category.includes('(DE)') || pathNormalized.includes('/de/')) {
    countrySpecific = 'Germany';
  } else if (category.includes('Welfare (IT)') || category.includes('Poupança') || 
             category.includes('TFR (IT)') || pathNormalized.includes('/tfr')) {
    countrySpecific = 'Italy';
  }
  
  // Only include if it has GET method
  if (hasGet) {
    endpoints.push({
      category,
      key,
      methods,
      path: pathNormalized,
      confidence: confidence.includes('Alta') ? 'verified' : 'unverified',
      excluded,
      excludeReason,
      countrySpecific,
      isRead: true
    });
  }
}

// Remove duplicates by path
const uniqueEndpoints = [];
const seenPaths = new Set();

for (const ep of endpoints) {
  if (!seenPaths.has(ep.path)) {
    seenPaths.add(ep.path);
    uniqueEndpoints.push(ep);
  }
}

// Sort by path
uniqueEndpoints.sort((a, b) => a.path.localeCompare(b.path));

// Count categories
const totalGet = uniqueEndpoints.length;
const excluded = uniqueEndpoints.filter(e => e.excluded).length;
const excludedByReason = {};
uniqueEndpoints.filter(e => e.excluded).forEach(e => {
  excludedByReason[e.excluded] = (excludedByReason[e.excluded] || 0) + 1;
});
const mappable = totalGet - excluded;
const verified = uniqueEndpoints.filter(e => e.confidence === 'verified' && !e.excluded).length;
const byCountry = {
  germany: uniqueEndpoints.filter(e => e.countrySpecific === 'Germany' && !e.excluded).length,
  italy: uniqueEndpoints.filter(e => e.countrySpecific === 'Italy' && !e.excluded).length,
  global: uniqueEndpoints.filter(e => !e.countrySpecific && !e.excluded).length
};

// Output JSON
const output = {
  source: 'Parsed from docs/source/endpoints_table_2a01.md',
  date: new Date().toISOString().split('T')[0],
  total_get_rows: totalGet,
  excluded_count: excluded,
  excluded_by_reason: excludedByReason,
  mappable_endpoints: mappable,
  verified: verified,
  by_country: byCountry,
  endpoints: uniqueEndpoints
};

const outPath = path.join(__dirname, '../docs/parsed-endpoints.json');
fs.writeFileSync(outPath, JSON.stringify(output, null, 2));

console.log(`Parsed ${totalGet} GET rows from source`);
console.log(`  Excluded: ${excluded} (${Object.entries(excludedByReason).map(([k,v]) => `${k}: ${v}`).join(', ')})`);
console.log(`  Mappable: ${mappable}`);
console.log(`  Verified: ${verified}`);
console.log(`  By country: Germany ${byCountry.germany}, Italy ${byCountry.italy}, Global ${byCountry.global}`);
console.log(`Output: ${outPath}`);
