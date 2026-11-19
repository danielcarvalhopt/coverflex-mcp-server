#!/usr/bin/env node
const fs = require('fs');
const path = require('path');

const parsed = JSON.parse(fs.readFileSync('docs/parsed-endpoints.json', 'utf-8'));

// Generate tool name from path
function pathToToolName(p) {
  return 'coverflex_get_' + p
    .replace('/employee/', '')
    .replace(/\//g, '_')
    .replace(/:(\w+)/g, '$1')
    .replace(/-/g, '_')
    .replace(/__+/g, '_');
}

// Generate handler function name
function pathToMethodName(p) {
  let name = p
    .replace('/employee/', '')
    .replace(/\//g, '_')
    .replace(/:(\w+)/g, 'by_$1')
    .replace(/-/g, '_')
    .replace(/__+/g, '_');
  return 'get' + name.split('_').map(w => w[0].toUpperCase() + w.slice(1)).join('');
}

// Extract parameters from path
function extractParams(p) {
  const matches = p.match(/:(\w+)/g) || [];
  return matches.map(m => m.slice(1));
}

const tools = [];
const apiMethods = [];
const handlers = [];
const schemas = [];

for (const ep of parsed.endpoints) {
  if (ep.excluded || !ep.isRead) continue;
  
  const toolName = pathToToolName(ep.path);
  const methodName = pathToMethodName(ep.path);
  const params = extractParams(ep.path);
  const verified = ep.confidence === 'verified' ? 'VERIFIED' : 'UNVERIFIED';
  
  // Tool definition
  const schemaProps = {};
  const required = [];
  
  for (const param of params) {
    schemaProps[param] = { type: 'string', description: `The ${param}` };
    required.push(param);
  }
  
  tools.push({
    name: toolName,
    description: `${ep.category} - ${ep.key} (${verified} endpoint)`,
    inputSchema: {
      type: 'object',
      properties: schemaProps,
      ...(required.length > 0 && { required })
    }
  });
  
  // API method
  let apiPath = ep.path.replace('/employee', '');
  if (params.length > 0) {
    const paramList = params.map(p => `${p}: string`).join(', ');
    const pathWithParams = ep.path.replace(/:(\w+)/g, '${$1}');
    apiMethods.push(`  async ${methodName}(${paramList}): Promise<unknown> {\n    return this.client.get(\`${pathWithParams}\`);\n  }`);
  } else {
    apiMethods.push(`  async ${methodName}(): Promise<unknown> {\n    return this.client.get('${ep.path}');\n  }`);
  }
  
  // Handler
  if (params.length > 0) {
    const parseParams = params.map(p => `const { ${p} } = args as { ${p}: string };`).join('\n    ');
    const callParams = params.join(', ');
    handlers.push(`  async ${toolName}(api: CoverflexAPI, args: unknown) {\n    ${parseParams}\n    return api.${methodName}(${callParams});\n  }`);
  } else {
    handlers.push(`  async ${toolName}(api: CoverflexAPI) {\n    return api.${methodName}();\n  }`);
  }
}

// Write outputs
fs.writeFileSync('docs/generated-tools.json', JSON.stringify(tools, null, 2));
fs.writeFileSync('docs/generated-api-methods.txt', apiMethods.join('\n\n'));
fs.writeFileSync('docs/generated-handlers.txt', handlers.join(',\n\n'));

console.log(`Generated ${tools.length} tools from ${parsed.total_employee_get_endpoints} endpoints`);
console.log(`Excluded: ${parsed.excluded}`);
console.log(`Mappable: ${tools.length}`);
