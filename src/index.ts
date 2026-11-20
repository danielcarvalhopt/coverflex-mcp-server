#!/usr/bin/env node
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CoverflexClient } from './api/client.js';
import { coverflexDispatcher } from './api/gateway.js';
import { createCoverflexServer, serverIdentity } from './server.js';
import { toolPolicy } from './write/policy.js';
import { writesEnabled } from './write/safety.js';

async function main() {
  const email = process.env.COVERFLEX_EMAIL;
  const password = process.env.COVERFLEX_PASSWORD;
  if (!email || !password) throw new Error('COVERFLEX_EMAIL and COVERFLEX_PASSWORD must be set');
  delete process.env.COVERFLEX_PASSWORD;

  const timeout = process.env.COVERFLEX_REQUEST_TIMEOUT_MS;
  const readOnly = process.env.COVERFLEX_READ_ONLY === 'true';
  const proxySocket = process.env.COVERFLEX_PROXY_SOCKET;
  const client = new CoverflexClient({
    email,
    password,
    tokenFilePath: process.env.COVERFLEX_TOKEN_FILE,
    timeoutMs: timeout === undefined ? undefined : Number(timeout),
    readOnly,
    dispatcher: proxySocket ? coverflexDispatcher(proxySocket) : undefined,
  });
  const { server, toolCount } = createCoverflexServer(client, !readOnly && writesEnabled(), toolPolicy());
  await server.connect(new StdioServerTransport());
  console.error(`${serverIdentity.name} v${serverIdentity.version} (${toolCount} tools)`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'The server could not start');
  process.exitCode = 1;
});
