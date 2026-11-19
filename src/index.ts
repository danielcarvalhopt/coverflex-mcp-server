#!/usr/bin/env node
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { CoverflexClient } from './api/client.js';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load parsed endpoints from source
const parsedEndpoints = JSON.parse(
  readFileSync(join(__dirname, '../docs/parsed-endpoints.json'), 'utf-8')
);

const server = new Server(
  {
    name: 'coverflex-mcp-server',
    version: '2.1.0',
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

const email = process.env.COVERFLEX_EMAIL;
const password = process.env.COVERFLEX_PASSWORD;
const tokenFilePath = process.env.COVERFLEX_TOKEN_FILE || '.coverflex-tokens.json';

if (!email || !password) {
  console.error('Error: COVERFLEX_EMAIL and COVERFLEX_PASSWORD must be set');
  process.exit(1);
}

const client = new CoverflexClient({
  email,
  password,
  tokenFilePath,
});

// Helper to convert path to tool name
function pathToToolName(path: string): string {
  const toolName = 'coverflex_get_' + path
    .replace(/^\//, '') // Remove leading slash
    .replace(/\//g, '_')
    .replace(/:(\w+)/g, '$1')
    .replace(/-/g, '_')
    .replace(/__+/g, '_');
  return toolName;
}

// Helper to extract params from path
function extractParams(path: string): string[] {
  const matches = path.match(/:(\w+)/g) || [];
  return matches.map(m => m.slice(1));
}

// Generate tool definitions
const tools = parsedEndpoints.endpoints
  .filter((ep: any) => !ep.excluded && ep.isRead)
  .map((ep: any) => {
    const toolName = pathToToolName(ep.path);
    const params = extractParams(ep.path);
    const verified = ep.confidence === 'verified' ? 'VERIFIED' : 'UNVERIFIED';
    
    const properties: Record<string, any> = {};
    params.forEach(p => {
      properties[p] = { type: 'string', description: `The ${p}` };
    });
    
    // Build description with country marker if applicable
    let description = ep.key.replace(/EMPLOYEE\./g, '').replace(/V2\./g, 'v2 ').replace(/\./g, ' ');
    if (ep.countrySpecific) {
      description += ` [${ep.countrySpecific}-specific]`;
    }
    description += ` (${verified})`;
    
    return {
      name: toolName,
      description,
      inputSchema: {
        type: 'object' as const,
        properties,
        ...(params.length > 0 && { required: params })
      }
    };
  });

// Add OTP tool
tools.unshift({
  name: 'coverflex_submit_otp',
  description: 'Submit OTP code after login requires SMS verification',
  inputSchema: {
    type: 'object' as const,
    properties: {
      otp: { type: 'string', description: 'The OTP code received via SMS' }
    },
    required: ['otp']
  }
});

server.setRequestHandler(ListToolsRequestSchema, async () => {
  return { tools };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  try {
    const { name, arguments: args } = request.params;

    // Handle OTP specially
    if (name === 'coverflex_submit_otp') {
      const { otp } = args as { otp: string };
      await client.submitOTP(otp);
      return {
        content: [{ type: 'text', text: 'OTP submitted successfully' }],
      };
    }

    // Find endpoint for this tool
    const toolPrefix = 'coverflex_get_';
    if (!name.startsWith(toolPrefix)) {
      throw new Error(`Unknown tool: ${name}`);
    }

    const endpoint = parsedEndpoints.endpoints.find(
      (ep: any) => pathToToolName(ep.path) === name && !ep.excluded && ep.isRead
    );

    if (!endpoint) {
      throw new Error(`No endpoint found for tool: ${name}`);
    }

    // Build the path with parameters
    let path = endpoint.path;
    const params = extractParams(path);
    
    for (const param of params) {
      const value = (args as Record<string, string>)[param];
      if (!value) {
        throw new Error(`Missing required parameter: ${param}`);
      }
      path = path.replace(`:${param}`, value);
    }

    // Make the request
    const result = await client.get(path);
    
    return {
      content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
    };
  } catch (error) {
    if (error instanceof Error) {
      return {
        content: [{ type: 'text', text: `Error: ${error.message}` }],
        isError: true,
      };
    }
    return {
      content: [{ type: 'text', text: 'Unknown error occurred' }],
      isError: true,
    };
  }
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error(`Coverflex MCP server v2.1 (${tools.length} tools from ${parsedEndpoints.total_get_rows} GET rows, ${parsedEndpoints.excluded_count} excluded)`);
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
