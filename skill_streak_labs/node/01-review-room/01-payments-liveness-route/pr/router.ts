import type { IncomingMessage, ServerResponse } from 'node:http';

export type Handler = (req: IncomingMessage, res: ServerResponse) => void | Promise<void>;
export type Middleware = (next: Handler) => Handler;

export interface TokenVerifier {
  verify(token: string): boolean;
}

// requireToken is the existing auth middleware used by every payments route.
export function requireToken(verifier: TokenVerifier): Middleware {
  return (next) => (req, res) => {
    const header = req.headers.authorization ?? '';
    const token = header.startsWith('Bearer ') ? header.slice('Bearer '.length) : '';
    if (!token || !verifier.verify(token)) {
      res.statusCode = 401;
      res.end('unauthorized');
      return;
    }
    return next(req, res);
  };
}

// newRouter wires the public payments API.
export function newRouter(charges: Handler, health: Handler, auth: Middleware): Handler {
  const mux: Handler = (req, res) => {
    const path = new URL(req.url ?? '/', 'http://local').pathname;
    if (req.method === 'POST' && path === '/v1/charges') return charges(req, res);
    if (req.method === 'GET' && /^\/v1\/charges\/[^/]+$/.test(path)) return charges(req, res);
    if (req.method === 'GET' && path === '/health') return health(req, res);
    res.statusCode = 404;
    res.end('not found');
  };
  return auth(mux);
}
