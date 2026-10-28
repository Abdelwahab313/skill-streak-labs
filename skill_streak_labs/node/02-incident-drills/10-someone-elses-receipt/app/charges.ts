import { createServer, type Server, type ServerResponse } from 'node:http';
import { auth, compose, idempotency, Store, type Middleware, type Request } from './idempotency.ts';

export interface Charge {
  id: string;
  tenant_id: string;
  amount_cents: number;
  currency: string;
  status: 'succeeded';
}

export class ChargeAPI {
  private seq = 0;
  private readonly charges: Charge[] = [];

  count(tenant: string): number {
    return this.charges.filter((c) => c.tenant_id === tenant).length;
  }

  readonly create: Middleware = async (req: Request, res: ServerResponse) => {
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk as Buffer);
    let input: { amount_cents?: unknown; currency?: unknown };
    try {
      input = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    } catch {
      input = {};
    }
    const amount = input.amount_cents;
    const currency = input.currency;
    if (typeof amount !== 'number' || !(amount > 0) || typeof currency !== 'string' || currency.length !== 3) {
      res.writeHead(400, { 'content-type': 'application/json' }).end('{"error":"invalid charge"}');
      return;
    }
    this.seq++;
    const c: Charge = {
      id: `ch_${String(this.seq).padStart(5, '0')}`,
      tenant_id: req.tenantId ?? '',
      amount_cents: amount,
      currency,
      status: 'succeeded',
    };
    this.charges.push(c);
    res.setHeader('content-type', 'application/json');
    res.setHeader('location', `/charges/${c.id}`);
    res.writeHead(201);
    res.end(JSON.stringify(c));
  };
}

// POST /charges wired as: auth -> idempotency -> handler.
export function newServer(apiKeys: ReadonlyMap<string, string>, now: () => number = Date.now): { server: Server; api: ChargeAPI } {
  const api = new ChargeAPI();
  const store = new Store(24 * 60 * 60 * 1000, now);
  const charges = compose(auth(apiKeys), idempotency(store), api.create);
  const server = createServer((req, res) => {
    if (req.method === 'POST' && req.url === '/charges') {
      charges(req, res).catch(() => {
        if (!res.headersSent) res.writeHead(500);
        res.end();
      });
      return;
    }
    res.writeHead(404).end();
  });
  return { server, api };
}
