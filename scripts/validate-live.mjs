import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { CoverflexClient } from '../dist/api/client.js';
import { coverflexDispatcher } from '../dist/api/gateway.js';
import { dispatchTool } from '../dist/write/registry.js';
import { toolFailure } from '../dist/write/results.js';

const checks = [];
const { COVERFLEX_PROXY_SOCKET: proxySocket, COVERFLEX_BUILD_REVISION: revision, COVERFLEX_LIVE_REPORT_DIR: reportDir } = process.env;

async function hiddenInput(label) {
  if (!process.stdin.isTTY) throw new Error('INTERACTIVE_TERMINAL_REQUIRED');
  const silent = new Writable({ write(_chunk, _encoding, done) { done(); } });
  const terminal = createInterface({ input: process.stdin, output: silent, terminal: true, historySize: 0 });
  try {
    process.stderr.write(label);
    return (await terminal.question('')).trim();
  } finally {
    terminal.close();
    process.stderr.write('\n');
  }
}

function record(name, passed, code) {
  checks.push({ name, result: passed ? 'pass' : 'fail', ...(code ? { code } : {}) });
  process.stdout.write(`${name}: ${passed ? 'pass' : 'fail'}${code ? ` (${code})` : ''}\n`);
  return passed;
}

async function check(name, task) {
  try {
    const passed = await task();
    return record(name, passed, passed ? undefined : 'VALIDATION_FAILED');
  } catch (error) {
    return record(name, false, toolFailure(error).code);
  }
}

async function validate(email, password) {
  const sessionDir = await mkdtemp(join(tmpdir(), 'coverflex-live-'));
  const dispatcher = coverflexDispatcher(proxySocket);
  try {
    const client = new CoverflexClient({
      email, password, readOnly: true, tokenFilePath: join(sessionDir, 'session-tokens.json'),
      dispatcher,
    });
    const readPolicy = { market: 'PT', experimental: false, writeGroups: new Set() };
    const run = (name, args = {}) => dispatchTool(name, args, client, false, { policy: readPolicy });

    const loginOk = await check('login', async () => {
      const login = await client.initialize();
      if (login === 'otp_required') await client.submitOTP(await hiddenInput('Coverflex login OTP: '), false);
      return client.isAuthenticated();
    });
    if (!loginOk) return;

    await check('refresh_isolated_session', () => client.renewSession());
    for (const [name, tool, args] of [
      ['balances', 'coverflex_get_employee_pockets', {}],
      ['movements', 'coverflex_get_employee_movements', { query: { page: 1, per_page: 1 } }],
      ['reimbursement_list', 'coverflex_list_reimbursements', { page: 1, per_page: 1, include_order_details: false }],
    ]) {
      const result = await run(tool, args);
      record(name, result.ok === true, result.ok === true ? undefined : result.code);
    }

    const history = await run('coverflex_get_employee_movements_history');
    if (history.sca_required) {
      await check('sca_read', async () => {
        const result = await run('coverflex_sca_submit_otp', {
          otp: await hiddenInput('Coverflex SCA OTP (read-only history): '),
          operation_id: history.operation_id,
        });
        return result.ok === true;
      });
    } else if (history.ok) {
      checks.push({ name: 'sca_read', result: 'not_exercised', code: 'CHALLENGE_NOT_ISSUED' });
      process.stdout.write('sca_read: not exercised (Coverflex did not request SCA)\n');
    } else {
      record('sca_read', false, history.code);
    }

    const preview = await dispatchTool('coverflex_submit_reimbursement', {
      category: 'health-wellbeing',
      files: [{ filename: 'validation-fixture.pdf', base64: 'JVBERi0xLjcK' }],
      amount_euros: 1,
      purchased_at: '2025-01-01',
      confirm: false,
    }, client, true, {
      policy: { ...readPolicy, writeGroups: new Set(['reimbursements']) },
    });
    record('reimbursement_preview', preview.dry_run === true, preview.dry_run ? undefined : preview.code);
  } finally {
    try {
      await dispatcher.close();
    } finally {
      await rm(sessionDir, { recursive: true, force: true });
    }
  }
}

if (!process.argv.includes('--production-read-only') || !proxySocket || !/^[a-f0-9]{40}$/.test(revision ?? '') || !reportDir) {
  process.stderr.write('Use npm run validate:live to run production validation through the sandbox.\n');
  process.exitCode = 2;
} else if (!process.stdin.isTTY) {
  process.stderr.write('Run live validation in an interactive terminal. Do not paste credentials into chat.\n');
  process.exitCode = 2;
} else {
  const email = process.env.COVERFLEX_LIVE_EMAIL ?? await hiddenInput('Coverflex email: ');
  const password = process.env.COVERFLEX_LIVE_PASSWORD ?? await hiddenInput('Coverflex password: ');
  if (!email || !password) {
    process.stderr.write('Coverflex credentials are required. No request was sent.\n');
    process.exitCode = 2;
  } else {
    try {
      await validate(email, password);
    } catch {
      record('runner', false, 'VALIDATION_FAILED');
    }
    const time = new Date().toISOString();
    const dir = reportDir;
    const path = join(dir, `PT-${time.replace(/[:.]/g, '-')}.json`);
    await mkdir(dir, { recursive: true, mode: 0o700 });
    await writeFile(path, JSON.stringify({ market: 'PT', environment: 'production-read-only', revision, time, checks }, null, 2) + '\n', {
      flag: 'wx', mode: 0o600,
    });
    process.stdout.write(`Report: ${path}\n`);
    if (checks.some((entry) => entry.result !== 'pass')) process.exitCode = 1;
  }
}
