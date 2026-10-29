import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate as yieldToLoop } from 'node:timers/promises';
import { PaymentProcessor } from './payments.ts';
import { create, eventTypes, FakePSP, range, req } from './testkit.ts';
import { OutcomeUnknownError, type PaymentEvent, RelayError } from './types.ts';

const dbDown = new Error('db: commit failed');

test('stage 4: every state change writes its events in the same commit', async () => {
  const p = new PaymentProcessor(new FakePSP());
  const resp = await p.charge(req('m1', 'k1', 1000));
  await p.refund(resp.paymentId, 400);
  const evs = p.pending();
  assert.deepEqual(eventTypes(evs), ['payment.authorized', 'payment.captured', 'payment.refunded']);
  for (const [i, e] of evs.entries()) {
    assert.equal(e.paymentId, resp.paymentId);
    assert.ok(e.id, 'event has an ID');
    if (i > 0) assert.ok(e.seq > evs[i - 1]!.seq, 'seq strictly increases');
  }
  await p.charge(req('m1', 'k1', 1000));
  assert.equal(p.pending().length, 3, 'a replayed retry emitted events');
});

test('stage 4: a failed commit leaves no state change and no event', async () => {
  let failing = false;
  const p = new PaymentProcessor(new FakePSP(), { commitHook: () => { if (failing) throw dbDown; } });
  const pay = await create(p, 1000);
  failing = true;
  await assert.rejects(p.authorize(pay.id), (e: unknown) => e === dbDown);
  assert.equal((await p.get(pay.id)).status, 'created');
  assert.equal(p.pending().length, 0, 'events written for a rolled-back change');
  failing = false;
  await p.authorize(pay.id);
  assert.deepEqual(eventTypes(p.pending()), ['payment.authorized']);
});

test('stage 4: a failed commit after a successful PSP charge recovers without a double charge', async () => {
  let failNext = true;
  const psp = new FakePSP();
  const p = new PaymentProcessor(psp, {
    commitHook: (next) => {
      if (next.status === 'captured' && failNext) {
        failNext = false;
        throw dbDown;
      }
    },
  });
  await assert.rejects(p.charge(req('m1', 'k1', 1000)), (e: unknown) => {
    assert.ok(e instanceof OutcomeUnknownError, `got ${e}, want OutcomeUnknownError`);
    assert.equal(e.cause, dbDown, 'cause is the commit hook error');
    return true;
  });
  assert.equal(p.pending().length, 0, 'events for a failed commit');
  const resp = await p.charge(req('m1', 'k1', 1000));
  assert.equal(resp.status, 'captured');
  assert.equal(psp.chargesFor('m1', 'k1'), 1, 'charged twice');
  assert.deepEqual(eventTypes(p.pending()), ['payment.authorized', 'payment.captured']);
});

test('stage 4: relay publishes in order and marks events sent', async () => {
  const p = new PaymentProcessor(new FakePSP());
  await p.charge(req('m1', 'k1', 1000));
  const got: PaymentEvent[] = [];
  assert.equal(await p.relay(async (e) => { got.push(e); }), 2);
  assert.deepEqual(eventTypes(got), ['payment.authorized', 'payment.captured']);
  assert.equal(p.pending().length, 0);
  assert.equal(await p.relay(async () => {}), 0, 'second relay republished');
});

test('stage 4: relay is at-least-once', async () => {
  const p = new PaymentProcessor(new FakePSP());
  await p.charge(req('m1', 'k1', 1000));
  const deliveries: string[] = [];
  let crashOnSecond = true;
  const publish = async (e: PaymentEvent) => {
    deliveries.push(e.id); // the broker accepted it
    if (crashOnSecond && deliveries.length === 2) {
      crashOnSecond = false;
      throw new Error('relay crashed before marking sent');
    }
  };
  await assert.rejects(p.relay(publish), (e: unknown) => e instanceof RelayError && e.sent === 1);
  assert.equal(p.pending().length, 1, 'the unmarked event must stay pending');
  assert.equal(await p.relay(publish), 1);
  assert.equal(deliveries.length, 3, '3 deliveries');
  assert.equal(new Set(deliveries).size, 2, 'of 2 distinct events (consumers dedup by ID)');
});

test('stage 4: concurrent charges and a relay loop keep per-payment order', async () => {
  const p = new PaymentProcessor(new FakePSP());
  const seen = new Set<string>();
  const order = new Map<string, string[]>();
  const publish = async (e: PaymentEvent) => {
    await yieldToLoop();
    if (seen.has(e.id)) return;
    seen.add(e.id);
    order.set(e.paymentId, [...(order.get(e.paymentId) ?? []), e.type]);
  };
  let stop = false;
  const relayLoop = (async () => {
    while (!stop) {
      await p.relay(publish);
      await yieldToLoop();
    }
  })();
  await Promise.all(range(100).map((i) => p.charge(req('m1', `k${i}`, 100))));
  stop = true;
  await relayLoop;
  await p.relay(publish);
  assert.deepEqual([seen.size, order.size], [200, 100], 'events published, payments');
  for (const [pay, types] of order) {
    assert.deepEqual(types, ['payment.authorized', 'payment.captured'], `payment ${pay}`);
  }
});
