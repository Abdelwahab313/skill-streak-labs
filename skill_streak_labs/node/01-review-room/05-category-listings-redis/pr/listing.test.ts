import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { listingHandler } from './listing.ts';
import type { Product, Repo } from './listing.ts';
import { MemCache } from './memory.ts';

class CountingRepo implements Repo {
  calls = 0;
  async listByCategory(): Promise<Product[]> {
    this.calls++;
    return [{ id: 'p1', name: 'Desk lamp', priceCents: 2999, currency: 'EUR', inStock: true, imageUrl: '' }];
  }
}

const silent = { error: () => {}, warn: () => {} };

test('listing: second request served from cache', async () => {
  const repo = new CountingRepo();
  const handler = listingHandler(new MemCache(), repo, silent);
  const server = createServer((req, res) => { void handler(req, res); });
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  try {
    for (let i = 0; i < 2; i++) {
      const res = await fetch(`${base}/categories/lighting/products`);
      assert.equal(res.status, 200);
      await res.arrayBuffer();
    }
    assert.equal(repo.calls, 1);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
