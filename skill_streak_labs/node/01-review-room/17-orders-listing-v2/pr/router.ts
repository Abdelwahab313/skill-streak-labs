import type { IncomingMessage, ServerResponse } from 'node:http';
import type { OrdersHandler } from './v2.ts';

export type Handler = (req: IncomingMessage, res: ServerResponse) => void | Promise<void>;
export type Middleware = (next: Handler) => Handler;

/** Provided by the platform package. */
export interface Middlewares {
  auth: Middleware; // validates partner API key, sets account on the request
  rateLimit: Middleware; // per-partner token bucket (600 req/min)
  auditLog: Middleware; // partner data-access audit trail (contractual)
}

/** Minimal router: "METHOD /path" → handler. */
export type Routes = Map<string, Handler>;

export function registerRoutes(routes: Routes, h: OrdersHandler, mw: Middlewares): void {
  const v1 = (next: Handler) => mw.auth(mw.rateLimit(mw.auditLog(next)));
  routes.set('GET /v1/orders', v1(h.listV1));

  routes.set('GET /v2/orders', mw.auth(h.listV2));
}
