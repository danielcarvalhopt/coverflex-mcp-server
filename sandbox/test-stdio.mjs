import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const [image, relay, state] = process.argv.slice(2);
const transport = new StdioClientTransport({
  command: 'bash',
  args: ['-c', `
    set -euo pipefail
    source sandbox/container-flags.sh
    configure_worker "$2" "$3"
    { printf '%s\\n' 'sandbox-fixture-password'; exec cat; } |
      docker run --rm -i "${'${sandbox_flags[@]}'}" "${'${worker_args[@]}'}" \\
        --env COVERFLEX_EMAIL=sandbox-fixture@example.invalid \\
        --env COVERFLEX_ENABLE_WRITES=true --env COVERFLEX_WRITE_GROUPS=reimbursements "$1"
  `, 'sandbox-test', image, relay, state],
  stderr: 'pipe',
});
const logs = [];
transport.stderr?.on('data', (chunk) => logs.push(String(chunk)));
const client = new Client({ name: 'sandbox-test', version: '1' });
try {
  await client.connect(transport);
  const { tools } = await client.listTools();
  assert.ok(tools.some(({ name }) => name === 'coverflex_get_employee_pockets'));
  assert.ok(!tools.some(({ name }) => name === 'coverflex_submit_reimbursement'));
  assert.ok(!logs.join('').includes('sandbox-fixture-password'));
  console.log('Sandbox stdio startup verified. The read-only profile overrides write configuration.');
} finally {
  await client.close();
}
