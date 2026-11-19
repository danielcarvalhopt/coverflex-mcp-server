#!/usr/bin/env node
const fs = require('fs');
const path = require('path');

const mdPath = path.join(__dirname, '../docs/source/endpoints_table_2a01.md');
const content = fs.readFileSync(mdPath, 'utf-8');

const lines = content.split('\n');
const endpoints = [];

for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  if (!line.trim() || !line.includes('|')) continue;
  if (line.startsWith('|---|') || line.startsWith('| Área |')) continue;
  
  const parts = line.split('|').map(p => p.trim().replace(/`/g, '')).filter(p => p);
  if (parts.length < 5) continue;
  
  let [category, key, methods, pathRaw, confidence] = parts;
  if (!category || !key || !methods || !pathRaw) continue;
  
  const pathNormalized = pathRaw.replace(/\{(\w+)\}/g, ':$1');
  const methodList = methods.split(',').map(m => m.trim()).filter(m => m);
  
  // Extract write methods
  const writeMethods = methodList.filter(m => ['POST', 'PUT', 'PATCH', 'DELETE'].includes(m));
  
  if (writeMethods.length > 0 && pathNormalized.startsWith('/employee/')) {
    endpoints.push({
      category,
      key,
      methods: writeMethods.join(', '),
      allMethods: methods,
      path: pathNormalized,
      confidence: confidence.includes('Alta') ? 'verified' : 'unverified'
    });
  }
}

// Remove duplicates
const uniqueEndpoints = [];
const seenKeys = new Set();

for (const ep of endpoints) {
  const key = `${ep.path}:${ep.methods}`;
  if (!seenKeys.has(key)) {
    seenKeys.add(key);
    uniqueEndpoints.push(ep);
  }
}

uniqueEndpoints.sort((a, b) => a.path.localeCompare(b.path));

const output = {
  source: 'Parsed from docs/source/endpoints_table_2a01.md',
  date: new Date().toISOString().split('T')[0],
  total_write_endpoints: uniqueEndpoints.length,
  endpoints: uniqueEndpoints
};

const outPath = path.join(__dirname, '../docs/parsed-write-endpoints.json');
fs.writeFileSync(outPath, JSON.stringify(output, null, 2));

console.log(`Parsed ${uniqueEndpoints.length} write endpoints`);
console.log(`Output: ${outPath}`);
