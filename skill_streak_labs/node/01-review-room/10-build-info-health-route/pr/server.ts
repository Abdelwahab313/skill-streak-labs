import { createServer } from 'node:http';
import type { IncomingMessage, Server, ServerResponse } from 'node:http';

type Handler = (req: IncomingMessage, res: ServerResponse) => void;

// newInternalServer serves operational endpoints on the internal listener
// (port 9090, reachable only from the VPC: ALB health checks, uptime probes,
// Prometheus). Public API routes live on a separate server.
export function newInternalServer(health: Handler): Server {
  const server = createServer((req, res) => {
    const path = new URL(req.url ?? '/', 'http://local').pathname;
    if (path !== '/healthz') {
      res.statusCode = 404;
      res.end();
      return;
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.statusCode = 405;
      res.setHeader('Allow', 'GET, HEAD');
      res.end();
      return;
    }
    health(req, res);
  });
  server.headersTimeout = 2_000;
  server.requestTimeout = 5_000;
  server.keepAliveTimeout = 60_000;
  return server;
}
