import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PaymentProcessor } from './payments.ts';
import { FakePSP, range, req, waitEntered, within } from './testkit.ts';
import { IdempotencyMismatchError, OutcomeUnknownError } from './types.ts';

test('stage 3: 100 concurrent identical requests charge once and all get the same response', async () => {
  const psp = new FakePSP();
  psp.delayMs = 20;
  const p = new PaymentProcessor(psp);
  const results = await Promise.allSettled(range(100).map(() => p.charge(req('m1', 'double-tap', 1000))));
  const rejected = results.filter((r) => r.status === 'rejected');
  assert.equal(rejected.length, 0, `callers got errors: ${(rejected[0] as PromiseRejectedResult | undefined)?.reason}`);
  const resps = results.map((r) => (r as PromiseFulfilledResult<unknown>).value);
  for (const r of resps) assert.deepEqual(r, resps[0]);
  assert.deepEqual([psp.calls, psp.chargesFor('m1', 'double-tap')], [1, 1], 'PSP calls, charges');
});

test("stage 3: distinct keys don't wait for an in-flight key", async () => {
  const psp = new FakePSP();
  psp.hold('slow');
  const p = new PaymentProcessor(psp);
  const slow = p.charge(req('m1', 'slow', 50));
  await waitEntered(psp, slow);
  try {
    const resps = await within(Promise.all(range(100).map((i) => p.charge(req('m1', `k${i}`, 100 + i)))),
      5_000, 'charges on other keys while "slow" is held (one lock or queue for every key?)');
    assert.equal(new Set(resps.map((r) => r.paymentId)).size, 100, 'payment IDs not unique');
  } finally {
    psp.release();
    await slow.catch(() => {});
  }
  await slow;
  assert.equal(psp.totalCharges(), 101);
});

test('stage 3: a different body for an in-flight key is rejected right away', async () => {
  const psp = new FakePSP();
  psp.hold('k1');
  const p = new PaymentProcessor(psp);
  const first = p.charge(req('m1', 'k1', 1000));
  await waitEntered(psp, first);
  try {
    await within(assert.rejects(p.charge(req('m1', 'k1', 9999)), IdempotencyMismatchError), 2_000,
      'a mismatched body for an in-flight key');
  } finally {
    psp.release();
    await first.catch(() => {});
  }
  await first;
  assert.equal(psp.calls, 1);
});

test('stage 3: 100 concurrent retries after a lost response recover once', async () => {
  const psp = new FakePSP((call) => (call === 1 ? 'lostResponse' : 'ok'));
  const p = new PaymentProcessor(psp);
  await assert.rejects(p.charge(req('m1', 'k1', 1000)), OutcomeUnknownError);
  const resps = await Promise.all(range(100).map(() => p.charge(req('m1', 'k1', 1000))));
  for (const r of resps) assert.deepEqual(r, resps[0]);
  assert.equal(resps[0]!.status, 'captured');
  assert.equal(psp.chargesFor('m1', 'k1'), 1, 'card charged more than once');
  assert.equal(psp.calls, 1, 'recovery must use lookup, not charge');
});
