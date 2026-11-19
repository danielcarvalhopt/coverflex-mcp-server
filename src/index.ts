#!/usr/bin/env node
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { CoverflexClient } from './api/client.js';
import { CoverflexAPI } from './api/endpoints.js';
import { TOOL_DEFINITIONS } from './tools/definitions.js';
import { TOOL_HANDLERS } from './tools/handlers.js';
import * as schemas from './tools/schemas.js';

const server = new Server(
  {
    name: 'coverflex-mcp-server',
    version: '2.0.0',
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

const api = new CoverflexAPI(client);

server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: TOOL_DEFINITIONS,
  };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  try {
    const { name, arguments: args } = request.params;

    // Special handling for OTP submission (requires client access)
    if (name === 'coverflex_submit_otp') {
      const { otp } = schemas.SubmitOTPSchema.parse(args);
      await client.submitOTP(otp);
      return {
        content: [
          {
            type: 'text',
            text: 'OTP submitted successfully. Authentication complete.',
          },
        ],
      };
    }

    // Use handler mapping for all other tools
    const handler = TOOL_HANDLERS[name];
    if (!handler) {
      throw new Error(`Unknown tool: ${name}`);
    }

    const result = await handler(api, args || {});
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
  console.error(`Coverflex MCP server v2.0 running on stdio (${TOOL_DEFINITIONS.length} tools)`);
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
