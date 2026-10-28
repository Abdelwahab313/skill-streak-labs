import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { OrderService, Store } from './orders.ts';
import { seed } from './fixtures.ts';

test('single page is newest first', () => {
  const s = new Store();
  seed(s, 'cus_1', 3);
  const p = new OrderService(s).listOrders('cus_1', 1, 10);
  assert.equal(p.items.length, 3);
  assert.equal(p.items[0]?.id, 'ord_0003');
  assert.equal(p.nextPage, undefined);
});

test('results are scoped to the customer', () => {
  const s = new Store();
  seed(s, 'cus_1', 2);
  seed(s, 'cus_2', 4);
  const p = new OrderService(s).listOrders('cus_1', 1, 10);
  for (const o of p.items) assert.equal(o.customerId, 'cus_1');
});

test('advertises the next page', () => {
  const s = new Store();
  seed(s, 'cus_1', 25);
  const p = new OrderService(s).listOrders('cus_1', 1, 10);
  assert.equal(p.nextPage, 2);
});

test('handler requires a customer', async () => {
  const srv = new OrderService(new Store()).server();
  await new Promise<void>((resolve) => srv.listen(0, resolve));
  try {
    const { port } = srv.address() as AddressInfo;
    const res = await fetch(`http://127.0.0.1:${port}/orders`);
    assert.equal(res.status, 401);
  } finally {
    srv.close();
  }
});
