import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { CoverflexClient } from '../src/api/client.js';
import { buildToolDefinitions, dispatchTool } from '../src/write/registry.js';
import { exclusionFor, normalizeApiPath } from '../src/write/safety.js';
import { callableEntries, loadWriteSpec, writeToolName } from '../src/write/spec.js';

const BASE_URL = 'https://menhir-api.coverflex.com/api';
const server = setupServer();
const approve = { approve: async () => true };

function parseSourceRows(markdown: string): Array<{ methods: string[]; path: string }> {
  const rows: Array<{ methods: string[]; path: string }> = [];
  for (const line of markdown.split('\n')) {
    if (!line.startsWith('|') || line.startsWith('|---') || line.startsWith('| Área')) continue;
    const parts = line.split('|').map((part) => part.trim().replace(/`/g, '')).filter((part) => part.length > 0);
    if (parts.length < 5) continue;
    const methods = parts[2].split(',').map((method) => method.trim()).filter(Boolean);
    const path = normalizeApiPath(parts[3]);
    rows.push({ methods, path });
  }
  return rows;
}

describe('write coverage against the source table', () => {
  const table = readFileSync(resolve(__dirname, '../docs/source/endpoints_table_2a01.md'), 'utf-8');
  const rows = parseSourceRows(table);
  const tools = buildToolDefinitions(true);
  const toolNames = new Set(tools.map((tool) => tool.name));

  it('maps every POST, PUT, PATCH, and DELETE row to a tool or an exclusion', () => {
    const missing: string[] = [];
    for (const row of rows) {
      for (const method of row.methods) {
        if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) continue;
        const excluded = exclusionFor(method, row.path);
        const name = writeToolName(method, row.path);
        if (!excluded && !toolNames.has(name)) missing.push(`${method} ${row.path}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it('maps every ? row to a read tool or an exclusion', () => {
    const missing: string[] = [];
    for (const row of rows) {
      if (!row.methods.includes('?')) continue;
      const excluded = exclusionFor('?', row.path) || exclusionFor('unknown', row.path);
      const readName = `coverflex_get_${row.path.replace(/^\//, '').replace(/\//g, '_').replace(/:(\w+)/g, '$1').replace(/-/g, '_').replace(/_+/g, '_')}`;
      if (!excluded && !toolNames.has(readName)) missing.push(row.path);
    }
    expect(missing).toEqual([]);
  });

  it('only exposes write tools whose method and path are in the source table', () => {
    const source = new Set<string>();
    for (const row of rows) {
      for (const method of row.methods) source.add(`${method} ${row.path}`);
    }
    const extras: string[] = [];
    for (const entry of callableEntries()) {
      const key = `${entry.method} ${normalizeApiPath(entry.path)}`;
      if (!source.has(key)) extras.push(key);
    }
    expect(extras).toEqual([]);
  });

  it('does not register excluded or unknown-method operations', () => {
    for (const entry of loadWriteSpec()) {
      const name = writeToolName(entry.method, entry.path);
      if (entry.method === 'unknown' || exclusionFor(entry.method, entry.path)) {
        expect(toolNames.has(name)).toBe(false);
      } else {
        expect(toolNames.has(name)).toBe(true);
      }
    }
    expect(toolNames.has('coverflex_post_employee_cards_id_sensitive_details')).toBe(false);
    expect(toolNames.has('coverflex_post_employee_payments_methods_setup')).toBe(false);
    expect(toolNames.has('coverflex_post_employee_card_cardId_pin')).toBe(false);
  });

  it('rejects excluded and unknown operations at dispatch with writes enabled', async () => {
    const noNetwork = {} as CoverflexClient;
    const excluded = loadWriteSpec().filter((entry) => entry.method === 'unknown' || exclusionFor(entry.method, entry.path));
    for (const entry of excluded) {
      const name = writeToolName(entry.method, entry.path);
      expect(await dispatchTool(name, {}, noNetwork, true)).toEqual({ ok: false, code: 'UNKNOWN_TOOL', error: `Unknown tool: ${name}` });
    }
  });

  it('keeps write tools unregistered unless COVERFLEX_ENABLE_WRITES=true', () => {
    const disabled = buildToolDefinitions(false).map((tool) => tool.name);
    expect(disabled).not.toContain('coverflex_submit_reimbursement');
    expect(disabled.some((name) => name.startsWith('coverflex_post_') || name.startsWith('coverflex_put_') || name.startsWith('coverflex_patch_') || name.startsWith('coverflex_delete_'))).toBe(false);
    expect(disabled).toContain('coverflex_sca_submit_otp');
    expect(disabled).toContain('coverflex_get_employee_pockets');
  });

  it('annotates writes as not read-only and warns on money movement', () => {
    const cashout = tools.find((tool) => tool.name === 'coverflex_post_employee_orders_cashouts');
    expect(cashout?.annotations?.readOnlyHint).toBe(false);
    expect(cashout?.description).toMatch(/WARNING: this moves money/);
    const removal = tools.find((tool) => tool.name === 'coverflex_delete_employee_card');
    expect(removal?.annotations?.destructiveHint).toBe(true);
  });
});

describe('generated write tools', () => {
  let client: CoverflexClient;
  let tokenFile: string;

  beforeEach(() => {
    server.listen({ onUnhandledRequest: 'error' });
    tokenFile = join(tmpdir(), `write-${Date.now()}-${Math.random()}.json`);
    client = new CoverflexClient({
      email: 'test@example.com',
      password: 'password123',
      tokenFilePath: tokenFile,
    });
    server.use(
      http.post(`${BASE_URL}/employee/sessions`, () => {
        return HttpResponse.json({ token: 'access', refresh_token: 'refresh' }, { status: 201 });
      })
    );
  });

  afterEach(async () => {
    server.resetHandlers();
    server.close();
    await fs.unlink(tokenFile).catch(() => undefined);
  });

  it('dry-runs a typed body and refuses to send an invalid one', async () => {
    const preview = await dispatchTool(
      'coverflex_post_employee_accounts_switch',
      { body: { company_id: 'co_1' } },
      client,
      true,
      approve
    );
    expect(preview).toMatchObject({ dry_run: true, method: 'POST', path: '/employee/accounts/switch' });

    const invalid = await dispatchTool(
      'coverflex_post_employee_accounts_switch',
      { confirm: true, body: {} },
      client,
      true,
      approve
    );
    expect(invalid).toMatchObject({ ok: false });
  });

  it('sends a derived JSON body and a no-body delete', async () => {
    server.use(
      http.post(`${BASE_URL}/employee/accounts/switch`, async ({ request }) => {
        expect(await request.json()).toEqual({ company_id: 'co_1' });
        return HttpResponse.json({ switched: true });
      }),
      http.delete(`${BASE_URL}/employee/card`, async ({ request }) => {
        expect(await request.text()).toBe('');
        return HttpResponse.json({ deleted: true });
      })
    );

    const switched = await dispatchTool(
      'coverflex_post_employee_accounts_switch',
      { confirm: true, body: { company_id: 'co_1' } },
      client,
      true,
      approve
    );
    expect(switched).toEqual({ ok: true, data: { switched: true } });

    const deleted = await dispatchTool('coverflex_delete_employee_card', { confirm: true }, client, true, approve);
    expect(deleted).toEqual({ ok: true, data: { deleted: true } });
  });

  it('passes an unverified body through and labels it in the tool description', async () => {
    const tool = buildToolDefinitions(true).find((item) => item.name === 'coverflex_post_employee_networks_establishments_request');
    expect(tool?.description).toMatch(/unverified/i);
    server.use(
      http.post(`${BASE_URL}/employee/networks/establishments/request`, async ({ request }) => {
        expect(await request.json()).toEqual({ name: 'Cafe' });
        return HttpResponse.json({ requested: true });
      })
    );
    const result = await dispatchTool(
      'coverflex_post_employee_networks_establishments_request',
      { confirm: true, body: { name: 'Cafe' } },
      client,
      true,
      approve
    );
    expect(result).toEqual({ ok: true, data: { requested: true } });
  });

  it.each([
    ['opt-in/estimate', 'family_members_ids'],
    ['opt-in/confirm', 'family_member_ids'],
    ['upgrade-options', 'family_member_ids'],
  ])('accepts a list of family member IDs for %s', async (endpoint, field) => {
    const path = `/employee/insurances/${endpoint}`;
    const name = writeToolName('POST', path);
    const body = { policy_id: 'policy', payment_method: 'method', [field]: ['member_1', 'member_2'] };
    server.use(http.post(`${BASE_URL}${path}`, async ({ request }) => {
      expect(await request.json()).toEqual(body);
      return HttpResponse.json({ received: true });
    }));
    expect(await dispatchTool(name, { confirm: true, body }, client, true, approve)).toEqual({ ok: true, data: { received: true } });
    expect(await dispatchTool(name, { confirm: true, body: { ...body, [field]: 'member_1' } }, client, true, approve))
      .toMatchObject({ ok: false, error: expect.stringContaining(field) });
  });

  it('advertises JSON and multipart form submissions and sends the selected format', async () => {
    const name = 'coverflex_post_v2_employee_forms_id_submissions';
    const tool = buildToolDefinitions(true).find((item) => item.name === name);
    expect(tool?.inputSchema.properties).toMatchObject({
      body: { type: 'object' },
      fields: { type: 'object' },
      files: { type: 'array' },
    });
    const formValues = { destination: 'Porto' };
    const mediaTypes: string[] = [];
    server.use(http.post(`${BASE_URL}/v2/employee/forms/form-id/submissions`, async ({ request }) => {
      const type = request.headers.get('Content-Type')!;
      mediaTypes.push(type);
      if (type === 'application/json') {
        expect(await request.json()).toEqual(formValues);
      } else {
        const multipart = await request.formData();
        expect(multipart.get('payload')).toBe(JSON.stringify(formValues));
        expect(multipart.get('document')).toMatchObject({ name: 'invoice.pdf' });
      }
      return new HttpResponse(null, { status: 204 });
    }));

    const base = { id: 'form-id', confirm: true };
    const fields = { payload: JSON.stringify(formValues) };
    const files = [{ base64: 'aW52b2ljZQ==', filename: 'invoice.pdf', field: 'document' }];
    expect(await dispatchTool(name, { ...base, body: formValues }, client, true, approve)).toEqual({ ok: true, data: null });
    expect(await dispatchTool(name, { ...base, fields, files }, client, true, approve)).toEqual({ ok: true, data: null });
    expect(await dispatchTool(name, { ...base, body: formValues, fields, files }, client, true, approve)).toMatchObject({ ok: false });
    expect(await dispatchTool(name, base, client, true, approve)).toMatchObject({ ok: false });
    expect(mediaTypes).toEqual(['application/json', expect.stringMatching(/^multipart\/form-data; boundary=/)]);
  });

  it('blocks write dispatch when writes are disabled', async () => {
    const result = await dispatchTool(
      'coverflex_post_employee_accounts_switch',
      { confirm: true, body: { company_id: 'co_1' } },
      client,
      false
    );
    expect(result).toMatchObject({ ok: false, error: expect.stringMatching(/COVERFLEX_ENABLE_WRITES/) });
  });
});
