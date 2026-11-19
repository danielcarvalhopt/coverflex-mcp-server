#!/usr/bin/env node
const fs = require('fs');
const path = require('path');

// Read the markdown table
const mdPath = path.join(__dirname, '../docs/source/endpoints_table_2a01.md');
const content = fs.readFileSync(mdPath, 'utf-8');

// Parse table rows (skip header)
const lines = content.split('\n');
const endpoints = [];

for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  if (!line.trim() || !line.includes('|')) continue;
  if (line.startsWith('|---|') || line.startsWith('| Área |')) continue; // Skip headers
  
  const parts = line.split('|').map(p => p.trim().replace(/`/g, '')).filter(p => p);
  if (parts.length < 5) continue;
  
  // Handle line numbers (some lines start with numbers like "   10||")
  let [category, key, methods, path, confidence] = parts;
  if (!category || !key || !methods || !path) continue;
  
  // Skip if not employee path or if it's Germany/Italy specific
  if (!path.startsWith('/employee/')) continue;
  if (category.includes('Alemanha') || category.includes('(DE)')) continue;
  if (category.includes('(IT)')) continue; // Italy-specific
  if (key.startsWith('CANDIDATE.')) continue; // Candidate endpoints
  if (key.startsWith('CATALOG.')) continue;
  if (key.startsWith('FORMS')) continue;
  if (key.startsWith('GENERIC_DOCUMENTS')) continue;
  if (key.startsWith('NPS.')) continue;
  if (key.startsWith('EXTERNAL_INTEGRATIONS')) continue;
  if (key.startsWith('USERS.')) continue;
  
  // Parse methods
  const methodList = methods.split(',').map(m => m.trim()).filter(m => m);
  const hasGet = methodList.includes('GET') || methods.includes('?');
  
  // Mark excluded (security-sensitive card details)
  const excluded = 
    path.includes('sensitive-details') ? 'security-pan-cvv' :
    path.includes('sensitive-pin') ? 'security-pin' :
    null;
  
  // Extract if it's a GET or read-only endpoint
  if (hasGet || methods === '?') {
    endpoints.push({
      category,
      key,
      methods,
      path,
      confidence: confidence.includes('Alta') ? 'verified' : 'unverified',
      excluded,
      isRead: true
    });
  } else if (excluded) {
    // Include excluded endpoints in the list even if they're not GET
    endpoints.push({
      category,
      key,
      methods,
      path,
      confidence: confidence.includes('Alta') ? 'verified' : 'unverified',
      excluded,
      isRead: false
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

// Output JSON
const output = {
  source: 'Parsed from docs/source/endpoints_table_2a01.md',
  date: new Date().toISOString().split('T')[0],
  total_employee_get_endpoints: uniqueEndpoints.length,
  excluded: uniqueEndpoints.filter(e => e.excluded).length,
  verified: uniqueEndpoints.filter(e => e.confidence === 'verified').length,
  endpoints: uniqueEndpoints
};

const outPath = path.join(__dirname, '../docs/parsed-endpoints.json');
fs.writeFileSync(outPath, JSON.stringify(output, null, 2));

console.log(`Parsed ${uniqueEndpoints.length} GET employee endpoints`);
console.log(`Excluded: ${output.excluded}`);
console.log(`Verified: ${output.verified}`);
console.log(`Output: ${outPath}`);
