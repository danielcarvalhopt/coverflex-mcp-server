import { readSync } from 'node:fs';

// The launcher sends the Keychain password once before forwarding MCP stdin.
const bytes = Buffer.alloc(8192);
let size = 0;
try {
  while (size < bytes.length && readSync(0, bytes, size, 1) === 1 && bytes[size] !== 0x0a) size += 1;
  if (size === 0 || size === bytes.length || bytes[size] !== 0x0a) throw new Error();
  process.env.COVERFLEX_PASSWORD = bytes.toString('utf8', 0, size);
} catch {
  console.error('The launcher did not provide a valid credential prelude.');
  process.exit(1);
} finally {
  bytes.fill(0);
}

await import('../dist/index.js');
