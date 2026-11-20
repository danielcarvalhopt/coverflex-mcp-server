import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import type { CoverflexClient } from './api/client.js';
import { buildToolDefinitions, dispatchTool } from './write/registry.js';
import { toolFailure } from './write/results.js';
import type { ApproveWrite } from './write/approval.js';
import type { ToolPolicy } from './write/policy.js';

export const serverIdentity = JSON.parse(readFileSync(
  new URL('../package.json', import.meta.url), 'utf8'
)) as { name: string; version: string };

export function createCoverflexServer(
  client: CoverflexClient,
  enableWrites: boolean,
  policy: ToolPolicy,
  log = (line: string) => console.error(line),
) {
  const server = new Server(
    { name: serverIdentity.name, version: serverIdentity.version },
    { capabilities: { tools: {} } },
  );
  const tools = buildToolDefinitions(enableWrites, policy);
  const listed = new Set(tools.map((tool) => tool.name));

  server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools }));
  server.setRequestHandler(CallToolRequestSchema, async (request, extra) => {
    const started = performance.now();
    const requestId = randomUUID();
    const name = request.params.name;
    const elicitation = server.getClientCapabilities()?.elicitation;
    // Empty capabilities are the original representation of form elicitation.
    const supportsForm = elicitation && (elicitation.form || Object.keys(elicitation).length === 0);
    const approve: ApproveWrite | undefined = supportsForm ? async (message) => {
      try {
        const answer = await server.elicitInput({
          mode: 'form',
          message,
          requestedSchema: {
            type: 'object',
            properties: { approve: { type: 'boolean', title: 'Approve this exact request', default: false } },
            required: ['approve'],
          },
        }, { relatedRequestId: extra.requestId, signal: extra.signal, timeout: 120_000 });
        return !extra.signal.aborted && answer.action === 'accept' && answer.content?.approve === true;
      } catch {
        return false;
      }
    } : undefined;

    let result: unknown;
    try {
      result = await dispatchTool(name, request.params.arguments ?? {}, client, enableWrites, { policy, approve });
    } catch (error) {
      result = toolFailure(error);
    }
    const payload = result && typeof result === 'object' ? result : { data: result };
    const failed = 'ok' in payload && payload.ok === false;
    const code = 'code' in payload && typeof payload.code === 'string' ? payload.code : failed ? 'INTERNAL_ERROR' : 'OK';
    log(JSON.stringify({
      event: 'coverflex.tool_call',
      request_id: requestId,
      tool: listed.has(name) ? name : 'unavailable',
      code,
      duration_ms: Math.round(performance.now() - started),
    }));
    return {
      content: [{ type: 'text' as const, text: JSON.stringify({ ...payload, request_id: requestId }, null, 2) }],
      ...(failed ? { isError: true } : {}),
    };
  });

  return { server, toolCount: tools.length };
}
