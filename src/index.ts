#!/usr/bin/env node
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { CoverflexAPIError, CoverflexClient, CoverflexOTPRequiredError } from './api/client.js';
import { buildToolDefinitions, dispatchTool } from './write/registry.js';
import { apiFailure, otpRequiredResult } from './write/results.js';
import { writesEnabled } from './write/safety.js';

const server = new Server(
  {
    name: 'coverflex-mcp-server',
    version: '2.4.0',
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

const enableWrites = writesEnabled();
const tools = buildToolDefinitions(enableWrites);

server.setRequestHandler(ListToolsRequestSchema, async () => {
  return { tools };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  try {
    const args = (request.params.arguments ?? {}) as Record<string, unknown>;
    const result = await dispatchTool(request.params.name, args, client, enableWrites);
    const failed = Boolean(result && typeof result === 'object' && 'ok' in result && (result as { ok?: boolean }).ok === false);
    return {
      content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }],
      ...(failed ? { isError: true } : {}),
    };
  } catch (error) {
    const payload = error instanceof CoverflexOTPRequiredError
      ? otpRequiredResult(error)
      : error instanceof CoverflexAPIError
        ? apiFailure(error)
        : { ok: false, error: error instanceof Error ? error.message : 'Unknown error occurred' };
    return {
      content: [{ type: 'text' as const, text: JSON.stringify(payload, null, 2) }],
      isError: true,
    };
  }
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  const writeCount = tools.filter((tool) => tool.annotations?.readOnlyHint === false).length;
  console.error(`Coverflex MCP server v2.4.0 (${tools.length} tools, writes ${enableWrites ? 'enabled' : 'disabled'}, ${writeCount} non-read tools registered)`);
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
