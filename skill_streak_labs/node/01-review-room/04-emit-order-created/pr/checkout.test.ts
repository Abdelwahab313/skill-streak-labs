import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CheckoutService } from './checkout.ts';
import type { Order } from './checkout.ts';
import { MemDB, MemPublisher } from './memory.ts';

const silent = { error: () => {} };

test('checkout publishes order.created', async () => {
  const db = new MemDB();
  const pub = new MemPublisher();
  const svc = new CheckoutService(db, pub, silent);

  const o = await svc.checkout({
    id: 'ord_1', customerId: 'cus_1', customerEmail: '', shippingAddress: '', cardLast4: '',
    fraudScore: 0, totalCents: 4999, status: '', createdAt: new Date(),
    items: [{ sku: 'TSHIRT-M', qty: 1, priceCents: 4999 }],
  });

  assert.ok(db.orders.has(o.id), 'order not saved');
  assert.equal(pub.messages.length, 1);
  assert.equal(pub.messages[0]!.topic, 'order.created');
  const got = JSON.parse(pub.messages[0]!.value.toString()) as Order;
  assert.equal(got.id, 'ord_1');
  assert.equal(got.status, 'placed');
});
