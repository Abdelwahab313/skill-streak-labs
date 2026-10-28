import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { OrderRow, Store } from './store.ts';
import { OrdersHandler, withAccount, type OrderV2 } from './v2.ts';

class MemStore implements Store {
  rows: OrderRow[];
  constructor(rows: OrderRow[]) {
    this.rows = rows;
  }
  async listOrders(acct: number, offset: number, limit: number): Promise<OrderRow[]> {
    return this.rows
      .filter((o) => o.account_id === acct)
      .sort((a, b) => b.created_at.getTime() - a.created_at.getTime())
      .slice(offset, offset + limit);
  }
}

const row = (id: number, account: number, number: string, cents: number, createdAt: Date): OrderRow => ({
  id,
  account_id: account,
  number,
  status: 1,
  amount_cents: cents,
  currency: 'USD',
  customer_email: 'buyer@example.com',
  notes: null,
  shipped_at: null,
  created_at: createdAt,
});

async function get(h: OrdersHandler, path: string): Promise<OrderV2[]> {
  const server = createServer((req, res) => {
    withAccount(req, 1);
    void h.listV2(req, res);
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address() as AddressInfo;
  try {
    const res = await fetch(`http://127.0.0.1:${port}${path}`);
    assert.equal(res.status, 200);
    return (await res.json()) as OrderV2[];
  } finally {
    server.closeAllConnections();
    server.close();
  }
}

test('listV2 paginates', async () => {
  const base = Date.UTC(2026, 9, 1, 9);
  const h = new OrdersHandler(
    new MemStore([
      row(1, 1, 'A-1', 1999, new Date(base)),
      row(2, 1, 'A-2', 500, new Date(base + 3_600_000)),
      row(3, 1, 'A-3', 12000, new Date(base + 7_200_000)),
      row(4, 2, 'B-1', 0, new Date(base)),
    ]),
  );

  const p1 = await get(h, '/v2/orders?page=1&per_page=2');
  const p2 = await get(h, '/v2/orders?page=2&per_page=2');

  assert.deepEqual(p1.map((o) => o.number), ['A-3', 'A-2']);
  assert.deepEqual(p2.map((o) => o.number), ['A-1']);
  assert.equal(p2[0].amount, 19.99);
});
