import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { ElicitRequestSchema } from '@modelcontextprotocol/sdk/types.js';

const dir = await mkdtemp(join(tmpdir(), 'coverflex-stdio-'));
const target = process.env.COVERFLEX_SMOKE_ENTRY ?? 'dist/index.js';
const packageJson = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));

async function withMcp(script, env, approve, task) {
  const client = new Client({ name: 'coverflex-stdio-validation', version: '1' }, {
    capabilities: approve ? { elicitation: { form: {} } } : {},
  });
  if (approve) client.setRequestHandler(ElicitRequestSchema, async ({ params }) => approve(params.message));
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [resolve(script)],
    env,
    stderr: 'pipe',
  });
  const lines = [];
  transport.stderr?.on('data', (chunk) => lines.push(String(chunk)));
  try {
    await client.connect(transport);
    return await task(client, lines);
  } finally {
    await client.close();
  }
}

async function call(client, name, args = {}) {
  const response = await client.callTool({ name, arguments: args });
  const result = JSON.parse(response.content[0].text);
  assert.match(result.request_id, /^[a-f0-9-]{36}$/);
  return result;
}

const calls = [];
let initialIdempotencyKey;
let updateCount = 0;

const upstream = createServer(async (req, res) => {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const body = Buffer.concat(chunks).toString();
  const { method, url } = req;
  calls.push(`${method} ${url}`);
  const send = (status, value, headers = {}) => {
    res.writeHead(status, { 'Content-Type': 'application/json', ...headers });
    res.end(JSON.stringify(value));
  };
  if (method === 'POST' && url === '/employee/sessions') {
    return send(201, { token: 'fixture-access', refresh_token: 'fixture-refresh' });
  }
  if (req.headers.authorization !== 'Bearer fixture-access') return send(401, {});
  if (method === 'POST' && url === '/employee/sca/authenticate') {
    const parsed = JSON.parse(body);
    if (parsed.otp !== '867530' || parsed.operation_id !== 'fixture-op') return send(422, {});
    return send(200, { token: 'fixture-sca' });
  }
  const draft = '/employee/orders/reimbursements/technology/draft-fixture';
  if (method === 'POST' && url === '/employee/orders/reimbursements/technology/files') {
    return body.includes('synthetic-document-bytes')
      ? send(200, { order_id: 'draft-fixture' })
      : send(422, {});
  }
  if (method === 'PUT' && url === draft) {
    updateCount += 1;
    const key = req.headers['idempotency-key'];
    if (!key || !body.includes('1234') || !body.includes('fixture-reference')) return send(422, {});
    if (updateCount === 1) {
      initialIdempotencyKey = key;
      return send(401, { operation_id: 'fixture-op', otp_channel: 'sms' }, { 'WWW-Authenticate': 'SCA claim=reimbursement' });
    }
    if (key !== initialIdempotencyKey || req.headers['x-coverflex-sca-token'] !== 'Bearer fixture-sca') return send(422, {});
    return send(200, { order: { id: 'draft-fixture', status: 'pending_approval' } });
  }
  if (method === 'POST' && url === `${draft}/cancel`) return send(200, { status: 'cancelled' });
  return send(404, {});
});

async function fixtureIntegration() {
  await new Promise((done) => upstream.listen(0, '127.0.0.1', done));
  const env = {
    TEST_HTTP_ORIGIN: `http://127.0.0.1:${upstream.address().port}`,
    TEST_TOKEN_FILE: join(dir, 'fixture-tokens.json'),
    COVERFLEX_MARKET: 'PT',
    COVERFLEX_ENABLE_EXPERIMENTAL: 'false',
    COVERFLEX_WRITE_GROUPS: 'reimbursements',
  };
  const script = 'tests/fixtures/stdio-server.mjs';
  const input = {
    category: 'technology',
    amount_euros: 12.34,
    purchased_at: '2025-01-01',
    invoice_number: 'fixture-reference',
    files: [{ filename: 'fixture-invoice.pdf', base64: Buffer.from('synthetic-document-bytes').toString('base64') }],
  };
  await withMcp(script, env, undefined, async (client) => {
    assert.equal((await call(client, 'coverflex_submit_reimbursement', { ...input, confirm: true })).code, 'APPROVAL_REQUIRED');
    assert.deepEqual(calls, []);
  });
  const prompts = [];
  let approve = false;
  await withMcp(script, env, (message) => {
    prompts.push(message);
    return approve ? { action: 'accept', content: { approve: true } } : { action: 'decline' };
  }, async (client, log) => {
    assert.equal((await call(client, 'coverflex_submit_reimbursement', input)).dry_run, true);
    assert.equal(prompts.length, 0);
    assert.equal((await call(client, 'coverflex_submit_reimbursement', { ...input, confirm: true })).code, 'APPROVAL_DECLINED');
    assert.equal((await call(client, 'coverflex_submit_reimbursement', { ...input, amount_euros: '12.34' })).code, 'INVALID_INPUT');
    assert.deepEqual(calls, []);
    approve = true;
    const pending = await call(client, 'coverflex_submit_reimbursement', { ...input, confirm: true });
    assert.equal(pending.code, 'SCA_REQUIRED');
    assert.equal(pending.order_id, 'draft-fixture');
    assert.match(prompts.at(-1), /1234/);
    assert.match(prompts.at(-1), /EUR/);
    assert.match(prompts.at(-1), /draft-fixture/);
    const replay = await call(client, 'coverflex_sca_submit_otp', { otp: '867530', operation_id: pending.operation_id });
    assert.equal(replay.data.order.status, 'pending_approval');
    const cancelled = await call(client, 'coverflex_post_employee_orders_reimbursements_category_id_cancel', {
      category: 'technology', id: 'draft-fixture', confirm: true,
    });
    assert.equal(cancelled.data.status, 'cancelled');
    assert.equal(prompts.length, 4);
    assert.equal(updateCount, 2);
    const output = log.join('');
    assert.match(output, /"request_id":".+","tool":".+","code":".+","duration_ms":\d+/);
    for (const secret of ['fixture-password', 'fixture-access', 'fixture-refresh', 'fixture-sca', '867530', 'fixture-invoice.pdf', 'synthetic-document-bytes', 'fixture-reference']) {
      assert.ok(!output.includes(secret));
    }
  });
}

try {
  await withMcp(target, {
    COVERFLEX_EMAIL: 'stdio-test@example.invalid',
    COVERFLEX_PASSWORD: 'fixture-password',
    COVERFLEX_TOKEN_FILE: join(dir, 'startup-tokens.json'),
    COVERFLEX_ENABLE_WRITES: 'false',
    COVERFLEX_ENABLE_EXPERIMENTAL: 'false',
  }, undefined, async (client) => {
    assert.equal(client.getServerVersion().version, packageJson.version);
    const { tools } = await client.listTools();
    assert.ok(tools.some((tool) => tool.name === 'coverflex_get_employee_pockets'));
    assert.ok(!tools.some((tool) => tool.name === 'coverflex_get_employee_charges'));
    assert.ok(!tools.some((tool) => tool.name === 'coverflex_submit_reimbursement'));
    assert.equal((await call(client, 'coverflex_get_employee_charges')).code, 'EXPERIMENTAL_DISABLED');
    const catalog = await call(client, 'coverflex_tool_catalog', { market: 'PT' });
    assert.equal(catalog.data.find((tool) => tool.name === 'coverflex_get_employee_charges').status, 'experimental');
  });
  if (!process.env.COVERFLEX_SMOKE_ENTRY) await fixtureIntegration();
  console.log('MCP stdio validation passed (loopback fixtures only).');
} finally {
  if (upstream.listening) await new Promise((done) => upstream.close(done));
  await rm(dir, { recursive: true, force: true });
}
