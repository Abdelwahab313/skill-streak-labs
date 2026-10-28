import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CachedPricer } from './cache.ts';
import { Checkout } from './checkout.ts';
import type { Price, PriceRequest, Pricer } from './client.ts';

class CountingPricer implements Pricer {
  calls = 0;
  prices: Record<string, number>;
  constructor(prices: Record<string, number>) {
    this.prices = prices;
  }
  async price(req: PriceRequest): Promise<Price> {
    this.calls++;
    return { amount_minor: this.prices[req.sku], currency: req.currency, price_book: 'standard' };
  }
}

test('cache hits within TTL', async () => {
  const up = new CountingPricer({ 'SKU-1': 2599 });
  let now = Date.UTC(2026, 10, 27, 9);
  const c = new CachedPricer(up);
  c.now = () => now;
  const req = { sku: 'SKU-1', currency: 'USD', region: 'us', segment: 'retail' };

  for (let i = 0; i < 5; i++) {
    const p = await c.price(req);
    assert.equal(p.amount_minor, 2599);
  }
  assert.equal(up.calls, 1);

  now += 61_000;
  await c.price(req);
  assert.equal(up.calls, 2, 'upstream calls after TTL');
});

test('checkout total', async () => {
  const up = new CountingPricer({ 'SKU-1': 2599, 'SKU-2': 1000 });
  const co = new Checkout(new CachedPricer(up));
  const total = await co.total({
    currency: 'USD',
    region: 'us',
    segment: 'retail',
    lines: [
      { sku: 'SKU-1', quantity: 2 },
      { sku: 'SKU-2', quantity: 1 },
    ],
  });
  assert.equal(total, 6198);
});
