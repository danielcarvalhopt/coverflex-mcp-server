import { createServer } from 'node:http';
import { connect, Socket } from 'node:net';
import { ProxyAgent } from 'undici';
import { COVERFLEX_HOST } from './origin.js';

const target = `${COVERFLEX_HOST}:443`;

export function createCoverflexGateway(dial = () => connect({ host: COVERFLEX_HOST, port: 443 })) {
  const server = createServer({ headersTimeout: 5_000, maxHeaderSize: 4_096 }, (_request, response) => {
    response.writeHead(405, { Connection: 'close' }).end();
  });
  server.maxConnections = 32;
  server.on('connect', (request, socket, head) => {
    socket.on('error', () => socket.destroy());
    if (request.url !== target) {
      socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');
      return;
    }

    const upstream = dial();
    socket.on('close', () => upstream.destroy());
    if (socket instanceof Socket) socket.setTimeout(90_000, () => socket.destroy());
    upstream.once('connect', () => {
      upstream.setTimeout(90_000, () => upstream.destroy());
      socket.write('HTTP/1.1 200 Connection Established\r\n\r\n');
      if (head.length) upstream.write(head);
      socket.pipe(upstream).pipe(socket);
    });
    upstream.setTimeout(5_000, () => upstream.destroy());
    upstream.on('error', () => socket.destroy());
    upstream.on('close', () => socket.destroy());
  });
  return server;
}

export function coverflexDispatcher(socketPath: string) {
  // The proxy URI is only an HTTP label. The dispatcher opens a Unix socket.
  return new ProxyAgent({
    uri: 'http://localhost',
    proxyTls: { socketPath },
  });
}
