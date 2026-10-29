import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PaymentProcessor } from './payments.ts';
import { create, FakePSP } from './testkit.ts';
import {
  InvalidAmountError, InvalidArgumentError, InvalidTransitionError, NotFoundError, type Payment,
  RefundExceedsCaptureError,
} from './types.ts';

test('stage 1: happy path with partial then full refund', async () => {
  const p = new PaymentProcessor(new FakePSP());
  let pay = await create(p, 1000);
  assert.ok(pay.id, 'created payment has an ID');
  assert.equal(pay.status, 'created');
  pay = await p.authorize(pay.id);
  assert.equal(pay.status, 'authorized');
  pay = await p.capture(pay.id);
  assert.deepEqual([pay.status, pay.captured], ['captured', 1000]);
  pay = await p.refund(pay.id, 300);
  assert.deepEqual([pay.status, pay.refunded], ['captured', 300], 'partial refund keeps it captured');
  pay = await p.refund(pay.id, 700);
  assert.deepEqual([pay.status, pay.refunded], ['refunded', 1000]);
  assert.deepEqual(await p.get(pay.id), pay);
  await assert.rejects(p.refund(pay.id, 1), InvalidTransitionError, 'refund after a full refund');
  assert.deepEqual(await p.get(pay.id), pay, 'rejected refund changed the payment');
});

test('stage 1: void and fail', async () => {
  const p = new PaymentProcessor(new FakePSP());
  const a = await create(p, 500);
  await p.authorize(a.id);
  assert.equal((await p.void(a.id)).status, 'voided');
  const b = await create(p, 500);
  assert.equal((await p.fail(b.id)).status, 'failed');
});

test('stage 1: illegal transitions are rejected and change nothing', async () => {
  const p = new PaymentProcessor(new FakePSP());
  const created = await create(p, 100);
  const authorized = await create(p, 100);
  await p.authorize(authorized.id);
  const captured = await create(p, 100);
  await p.authorize(captured.id);
  await p.capture(captured.id);
  const voided = await create(p, 100);
  await p.authorize(voided.id);
  await p.void(voided.id);
  const failed = await create(p, 100);
  await p.fail(failed.id);

  const cases: Array<[string, () => Promise<Payment>]> = [
    ['capture created', () => p.capture(created.id)],
    ['void created', () => p.void(created.id)],
    ['refund created', () => p.refund(created.id, 1)],
    ['authorize twice', () => p.authorize(authorized.id)],
    ['refund authorized', () => p.refund(authorized.id, 1)],
    ['fail authorized', () => p.fail(authorized.id)],
    ['void captured', () => p.void(captured.id)],
    ['capture twice', () => p.capture(captured.id)],
    ['capture voided', () => p.capture(voided.id)],
    ['authorize failed', () => p.authorize(failed.id)],
  ];
  for (const [name, call] of cases) await assert.rejects(call(), InvalidTransitionError, name);
  const after = await p.get(captured.id);
  assert.deepEqual([after.status, after.captured], ['captured', 100], 'rejected calls changed the payment');
});

test('stage 1: refunds are bounded by the captured amount', async () => {
  const p = new PaymentProcessor(new FakePSP());
  const pay = await create(p, 1000);
  await p.authorize(pay.id);
  await p.capture(pay.id);
  await assert.rejects(p.refund(pay.id, 1001), RefundExceedsCaptureError);
  await p.refund(pay.id, 600);
  await assert.rejects(p.refund(pay.id, 401), RefundExceedsCaptureError);
  await assert.rejects(p.refund(pay.id, 0), InvalidAmountError);
  const got = await p.get(pay.id);
  assert.deepEqual([got.status, got.refunded], ['captured', 600]);
});

test('stage 1: validation', async () => {
  const p = new PaymentProcessor(new FakePSP());
  await assert.rejects(p.create('m1', 0, 'USD'), InvalidAmountError);
  await assert.rejects(p.create('m1', 10.5, 'USD'), InvalidAmountError);
  await assert.rejects(p.create('', 100, 'USD'), InvalidArgumentError);
  await assert.rejects(p.create('m1', 100, ''), InvalidArgumentError);
  await assert.rejects(p.get('nope'), NotFoundError);
  await assert.rejects(p.authorize('nope'), NotFoundError);
});
