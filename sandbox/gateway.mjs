import { createCoverflexGateway } from '../dist/api/gateway.js';

process.umask(0o077);
const server = createCoverflexGateway();
server.on('error', () => {
  console.error('Could not start the Coverflex egress relay.');
  process.exit(1);
});
server.listen('/run/coverflex-relay/proxy.sock');
