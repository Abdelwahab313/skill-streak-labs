import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { RecentOrdersHandler, withUserId, type RecentOrder } from './recent-orders.ts';
import type { LineItem, LineItemRepo, Order, OrderRepo, Product, ProductRepo } from './repos.ts';

class MemOrders implements OrderRepo {
  rows: Order[] = [];
  async listByUser(uid: number): Promise<Order[]> {
    return this.rows.filter((o) => o.user_id === uid);
  }
}

class MemItems implements LineItemRepo {
  rows: LineItem[] = [];
  async listByOrder(oid: number): Promise<LineItem[]> {
    return this.rows.filter((li) => li.order_id === oid);
  }
}

class MemProducts implements ProductRepo {
  rows = new Map<number, Product>();
  async get(id: number): Promise<Product> {
    const p = this.rows.get(id);
    if (!p) throw new Error('not found');
    return p;
  }
}

const order = (id: number, userId: number, createdAt: Date): Order => ({
  id,
  user_id: userId,
  status: 'delivered',
  total_cents: 1000,
  currency: 'EUR',
  shipping_address: '',
  gift_message: '',
  created_at: createdAt,
});

test('recent orders newest first with items', async () => {
  const base = Date.UTC(2026, 9, 1, 12);
  const orders = new MemOrders();
  const items = new MemItems();
  const products = new MemProducts();
  for (let i = 1; i <= 12; i++) {
    orders.rows.push(order(i, 7, new Date(base + i * 3_600_000)));
    items.rows.push({ id: i * 10, order_id: i, product_id: 100, quantity: 1, unit_price_cents: 1000 });
  }
  orders.rows.push(order(99, 8, new Date(base)));
  products.rows.set(100, { id: 100, name: 'Mug', description: '', thumbnail_url: '', image_urls: [], specs_json: '', brand: '' });

  const h = new RecentOrdersHandler(orders, items, products);
  const server = createServer((req, res) => {
    withUserId(req, 7);
    void h.handle(req, res);
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address() as AddressInfo;
  try {
    const res = await fetch(`http://127.0.0.1:${port}/me/recent-orders`);
    assert.equal(res.status, 200);
    const got = (await res.json()) as RecentOrder[];
    assert.equal(got.length, 10);
    assert.equal(got[0].id, 12);
    assert.equal(got[9].id, 3);
    assert.equal(got[0].items.length, 1);
    assert.equal(got[0].items[0].product.name, 'Mug');
  } finally {
    server.closeAllConnections();
    server.close();
  }
});
