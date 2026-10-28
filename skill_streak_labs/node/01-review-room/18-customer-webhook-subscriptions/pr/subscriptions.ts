import { randomBytes } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

export interface Subscription {
  id: string;
  account_id: number;
  url: string;
  events: string[];
  secret: string;
  created_at: string;
}

export interface Store {
  create(s: Subscription): Promise<void>;
  listByAccount(accountId: number): Promise<Subscription[]>;
  delete(id: string): Promise<void>;
}

const accounts = new WeakMap<IncomingMessage, number>();

/** Set by the platform auth middleware once the API key is validated. */
export function withAccount(req: IncomingMessage, id: number): void {
  accounts.set(req, id);
}

function accountFrom(req: IncomingMessage): number {
  return accounts.get(req) ?? 0;
}

export interface PingResult {
  status_code?: number;
  body?: string;
  error?: string;
}

export function validateUrl(raw: string): void {
  const u = new URL(raw);
  if (!u.protocol.startsWith('http')) {
    throw new Error('url must be http(s)');
  }
  if (u.hostname === '' || u.hostname === 'localhost') {
    throw new Error('invalid host');
  }
}

export class SubscriptionsHandler {
  private readonly store: Store;

  constructor(store: Store) {
    this.store = store;
  }

  /**
   * Handles POST /v2/webhooks. Stores the subscription and immediately sends a
   * test ping so the customer can see whether their endpoint works.
   */
  create = async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    let body: { url: string; events: string[] };
    try {
      body = JSON.parse(await readBody(req));
    } catch {
      return send(res, 400, { error: 'bad request' });
    }
    try {
      validateUrl(body.url);
    } catch (err) {
      return send(res, 400, { error: (err as Error).message });
    }

    const sub: Subscription = {
      id: `whsub_${randomHex(8)}`,
      account_id: accountFrom(req),
      url: body.url,
      events: body.events,
      secret: `whsec_${randomHex(24)}`,
      created_at: new Date().toISOString(),
    };
    try {
      await this.store.create(sub);
    } catch {
      return send(res, 500, { error: 'internal error' });
    }

    const ping = await this.ping(sub);
    send(res, 201, { subscription: sub, ping });
  };

  private async ping(sub: Subscription): Promise<PingResult> {
    const payload = JSON.stringify({ type: 'ping', subscription_id: sub.id, sent_at: new Date().toISOString() });
    try {
      const resp = await fetch(sub.url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: payload,
      });
      return { status_code: resp.status, body: await resp.text() };
    } catch (err) {
      return { error: String((err as Error).cause ?? err) };
    }
  }

  /** Handles GET /v2/webhooks. */
  list = async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    try {
      send(res, 200, await this.store.listByAccount(accountFrom(req)));
    } catch {
      send(res, 500, { error: 'internal error' });
    }
  };

  /** Handles DELETE /v2/webhooks/:id. */
  delete = async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    const id = new URL(req.url ?? '/', 'http://localhost').pathname.split('/').pop() ?? '';
    try {
      await this.store.delete(id);
    } catch {
      return send(res, 404, { error: 'not found' });
    }
    res.writeHead(204).end();
  };
}

function randomHex(n: number): string {
  return randomBytes(n).toString('hex');
}

async function readBody(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  return Buffer.concat(chunks).toString('utf8');
}

function send(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
}
