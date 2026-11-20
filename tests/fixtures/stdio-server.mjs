import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CoverflexClient } from '../../dist/api/client.js';
import { createCoverflexServer } from '../../dist/server.js';
import { toolPolicy } from '../../dist/write/policy.js';

const url = new URL(process.env.TEST_HTTP_ORIGIN);
if (url.hostname !== '127.0.0.1') throw new Error('The smoke test requires loopback HTTP');
const client = new CoverflexClient({
  email: 'stdio-test@example.invalid',
  password: 'fixture-password',
  baseUrl: url.href.replace(/\/$/, ''),
  tokenFilePath: process.env.TEST_TOKEN_FILE,
});
const { server } = createCoverflexServer(client, true, toolPolicy(process.env));
await server.connect(new StdioServerTransport());
