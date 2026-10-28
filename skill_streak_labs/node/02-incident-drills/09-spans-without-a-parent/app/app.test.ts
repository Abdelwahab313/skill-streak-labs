import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newFixture } from './fixtures.ts';

test('db span is a child of the request span', async (t) => {
  const f = newFixture();
  t.after(() => f.bg.close());
  await f.svc.createOrder({ id: 'ord_1', customerEmail: 'a@x.io', totalCents: 1200 });
  await f.bg.idle();

  const root = f.tracer.byName('orders.create');
  const db = f.tracer.byName('db.insert_order');
  assert.ok(root && db, 'missing spans');
  assert.equal(db.traceId, root.traceId);
  assert.equal(db.parentId, root.spanId);
});

test('sends the email and writes the audit entry', async (t) => {
  const f = newFixture();
  t.after(() => f.bg.close());
  await f.svc.createOrder({ id: 'ord_2', customerEmail: 'b@x.io', totalCents: 500 });
  await f.bg.idle();

  assert.deepEqual(f.mailer.sent, ['b@x.io']);
  assert.deepEqual(f.audit.events, ['order.created']);
  assert.ok(f.tracer.byName('email.send'), 'email.send span missing');
});

test('rejects an invalid order', async (t) => {
  const f = newFixture();
  t.after(() => f.bg.close());
  await assert.rejects(f.svc.createOrder({ id: 'ord_3', customerEmail: 'c@x.io', totalCents: 0 }), /invalid order/);
});
