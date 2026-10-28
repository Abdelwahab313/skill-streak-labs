import type { IncomingMessage, OutgoingHttpHeaders, ServerResponse } from 'node:http';

export interface Request extends IncomingMessage {
  tenantId?: string;
}

export type Next = () => Promise<void>;
export type Middleware = (req: Request, res: ServerResponse, next: Next) => Promise<void>;

interface CachedResponse {
  status: number;
  headers: OutgoingHttpHeaders;
  body: Buffer;
  expiresAt: number;
}

// Stands in for Redis: SET key value PX ttl.
export class Store {
  private readonly m = new Map<string, CachedResponse>();
  private readonly ttlMs: number;
  private readonly now: () => number;

  constructor(ttlMs: number, now: () => number = Date.now) {
    this.ttlMs = ttlMs;
    this.now = now;
  }

  get(key: string): CachedResponse | undefined {
    const c = this.m.get(key);
    if (!c || this.now() > c.expiresAt) return undefined;
    return c;
  }

  put(key: string, c: Omit<CachedResponse, 'expiresAt'>): void {
    this.m.set(key, { ...c, expiresAt: this.now() + this.ttlMs });
  }
}

// Replays the stored response when a POST repeats an Idempotency-Key.
export function idempotency(store: Store): Middleware {
  return async (req, res, next) => {
    const key = req.headers['idempotency-key'];
    if (req.method !== 'POST' || typeof key !== 'string' || key === '') return next();

    const hit = store.get(key);
    if (hit) {
      res.writeHead(hit.status, { ...hit.headers, 'idempotent-replayed': 'true' });
      res.end(hit.body);
      return;
    }

    const chunks: Buffer[] = [];
    const end = res.end.bind(res) as (chunk?: unknown) => ServerResponse;
    res.end = ((chunk?: unknown) => {
      if (typeof chunk === 'string' || chunk instanceof Uint8Array) chunks.push(Buffer.from(chunk));
      return end(chunk);
    }) as ServerResponse['end'];

    await next();
    if (res.statusCode < 500) {
      store.put(key, { status: res.statusCode, headers: res.getHeaders(), body: Buffer.concat(chunks) });
    }
  };
}

// Resolves the X-Api-Key header to a tenant id.
export function auth(apiKeys: ReadonlyMap<string, string>): Middleware {
  return async (req, res, next) => {
    const tenant = apiKeys.get(String(req.headers['x-api-key'] ?? ''));
    if (!tenant) {
      res.writeHead(401, { 'content-type': 'application/json' }).end('{"error":"unauthorized"}');
      return;
    }
    req.tenantId = tenant;
    await next();
  };
}

export function compose(...chain: Middleware[]): (req: Request, res: ServerResponse) => Promise<void> {
  return (req, res) => {
    const run = async (i: number): Promise<void> => {
      const mw = chain[i];
      if (mw) await mw(req, res, () => run(i + 1));
    };
    return run(0);
  };
}
