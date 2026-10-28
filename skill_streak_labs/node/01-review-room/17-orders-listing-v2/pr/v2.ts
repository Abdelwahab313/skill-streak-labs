import type { IncomingMessage, ServerResponse } from 'node:http';
import type { OrderRow, Store } from './store.ts';

const accounts = new WeakMap<IncomingMessage, number>();

/** Set by the platform auth middleware once the partner API key is validated. */
export function withAccount(req: IncomingMessage, id: number): void {
  accounts.set(req, id);
}

function accountFrom(req: IncomingMessage): number {
  return accounts.get(req) ?? 0;
}

/** The public v2 representation. Field names cleaned up from v1. */
export interface OrderV2 {
  orderId: string;
  number: string;
  status: number;
  amount: number;
  customer_email: string;
  created_at: string;
  shipped_at?: string;
  notes: string | null;
}

const pad = (n: number) => String(n).padStart(2, '0');

function formatTimestamp(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function toV2(o: OrderRow): OrderV2 {
  const v: OrderV2 = {
    orderId: String(o.id),
    number: o.number,
    status: o.status,
    amount: o.amount_cents / 100,
    customer_email: o.customer_email,
    created_at: formatTimestamp(o.created_at),
    notes: o.notes,
  };
  if (o.shipped_at) v.shipped_at = formatTimestamp(o.shipped_at);
  return v;
}

export class OrdersHandler {
  private readonly store: Store;

  constructor(store: Store) {
    this.store = store;
  }

  /** Serves GET /v2/orders?page=N&per_page=M. Same semantics as v1. */
  listV2 = async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    const q = new URL(req.url ?? '/', 'http://localhost').searchParams;
    let page = Number.parseInt(q.get('page') ?? '', 10);
    if (!(page >= 1)) page = 1;
    let perPage = Number.parseInt(q.get('per_page') ?? '', 10);
    if (!(perPage > 0)) perPage = 25;

    try {
      const rows = await this.store.listOrders(accountFrom(req), (page - 1) * perPage, perPage);
      send(res, 200, rows.map(toV2));
    } catch {
      send(res, 500, { error: 'internal error' });
    }
  };

  /** The existing v1 handler (unchanged), kept for reference. */
  listV1 = async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    const q = new URL(req.url ?? '/', 'http://localhost').searchParams;
    let page = Number.parseInt(q.get('page') ?? '', 10);
    if (!(page >= 1)) page = 1;
    try {
      const rows = await this.store.listOrders(accountFrom(req), (page - 1) * 25, 25);
      send(res, 200, rows);
    } catch {
      send(res, 500, { error: 'internal error' });
    }
  };
}

function send(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
}
