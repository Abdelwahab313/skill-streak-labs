import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PaymentProcessor } from './payments.ts';
import { FakePSP, req } from './testkit.ts';
import {
  type ChargeResponse, DeclinedError, IdempotencyMismatchError, InvalidAmountError, InvalidArgumentError,
  OutcomeUnknownError,
} from './types.ts';

test('stage 2: a retry replays the identical response', async () => {
  const psp = new FakePSP();
  const p = new PaymentProcessor(psp);
  const first = await p.charge(req('m1', 'k1', 1000));
  assert.equal(first.status, 'captured');
  assert.ok(first.chargeId && first.paymentId, `response ${JSON.stringify(first)}`);
  assert.equal(first.amount, 1000);
  assert.deepEqual(await p.charge(req('m1', 'k1', 1000)), first);
  assert.equal(psp.calls, 1, 'PSP charge calls');
  const pay = await p.get(first.paymentId);
  assert.deepEqual([pay.status, pay.chargeId, pay.captured], ['captured', first.chargeId, 1000]);
});

test('stage 2: different keys are different payments', async () => {
  const psp = new FakePSP();
  const p = new PaymentProcessor(psp);
  const a = await p.charge(req('m1', 'k1', 1000));
  const b = await p.charge(req('m1', 'k2', 1000));
  assert.notEqual(a.paymentId, b.paymentId);
  assert.equal(psp.totalCharges(), 2);
});

test('stage 2: same key with a different body is rejected', async () => {
  const psp = new FakePSP();
  const p = new PaymentProcessor(psp);
  await p.charge(req('m1', 'k1', 1000));
  await assert.rejects(p.charge(req('m1', 'k1', 2000)), IdempotencyMismatchError);
  await assert.rejects(p.charge(req('m1', 'k1', 1000, 'EUR')), IdempotencyMismatchError);
  assert.equal(psp.calls, 1);
});

test('stage 2: the key is scoped per merchant', async () => {
  const psp = new FakePSP();
  const p = new PaymentProcessor(psp);
  const a = await p.charge(req('merchant-a', 'order-1', 1000));
  const b = await p.charge(req('merchant-b', 'order-1', 2500));
  assert.notEqual(a.paymentId, b.paymentId, 'keys leaked across merchants');
  assert.equal(b.amount, 2500);
  assert.equal(psp.calls, 2);
});

test('stage 2: a decline is replayed, not retried', async () => {
  const psp = new FakePSP(() => 'decline');
  const p = new PaymentProcessor(psp);
  let first: ChargeResponse | undefined;
  await assert.rejects(p.charge(req('m1', 'k1', 1000)), (e: unknown) => {
    assert.ok(e instanceof DeclinedError && e.response, `got ${e}`);
    assert.equal(e.response.status, 'failed');
    assert.ok(e.response.paymentId);
    first = e.response;
    return true;
  });
  await assert.rejects(p.charge(req('m1', 'k1', 1000)), (e: unknown) => {
    assert.ok(e instanceof DeclinedError, `got ${e}`);
    assert.deepEqual(e.response, first);
    return true;
  });
  assert.equal(psp.calls, 1);
  assert.equal((await p.get(first!.paymentId)).status, 'failed');
});

test('stage 2: a lost response is recovered by lookup, not a second charge', async () => {
  const psp = new FakePSP((call) => (call === 1 ? 'lostResponse' : 'ok'));
  const p = new PaymentProcessor(psp);
  await assert.rejects(p.charge(req('m1', 'k1', 1000)), OutcomeUnknownError);
  const resp = await p.charge(req('m1', 'k1', 1000));
  assert.equal(resp.status, 'captured');
  assert.ok(resp.chargeId);
  assert.equal(psp.chargesFor('m1', 'k1'), 1, 'retry must look up before charging');
  assert.ok(psp.lookups > 0, 'retry after an unknown outcome never called lookup');
});

test('stage 2: a timeout before the charge leads to one real charge on retry', async () => {
  const psp = new FakePSP((call) => (call === 1 ? 'failNoCharge' : 'ok'));
  const p = new PaymentProcessor(psp);
  await assert.rejects(p.charge(req('m1', 'k1', 1000)), OutcomeUnknownError);
  const resp = await p.charge(req('m1', 'k1', 1000));
  assert.deepEqual([resp.status, psp.chargesFor('m1', 'k1'), psp.calls], ['captured', 1, 2]);
});

test('stage 2: validation', async () => {
  const p = new PaymentProcessor(new FakePSP());
  await assert.rejects(p.charge(req('m1', '', 1000)), InvalidArgumentError);
  await assert.rejects(p.charge(req('m1', 'k1', 0)), InvalidAmountError);
});
