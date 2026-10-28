import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NotificationService } from './notify.ts';
import { FakeClock, FakeProvider, note, register, wantReport } from './testkit.ts';
import { InvalidArgumentError, UnknownTokenError } from './types.ts';

test('stage 1: fan-out reaches all devices of the user', async () => {
  const p = new FakeProvider();
  const s = new NotificationService(p, new FakeClock(), { concurrency: 4 });
  register(s, 'u1', 't1', 't2', 't3');
  register(s, 'u2', 't4');
  wantReport(await s.send(note('n1', 'u1')), { delivered: 3 });
  for (const t of ['t1', 't2', 't3']) assert.equal(p.callsFor(t), 1, t);
  assert.equal(p.callsFor('t4'), 0, "u2's device received u1's notification");
});

test('stage 1: sendToUsers', async () => {
  const p = new FakeProvider();
  const s = new NotificationService(p, new FakeClock(), { concurrency: 4 });
  register(s, 'u1', 't1', 't2');
  register(s, 'u2', 't3');
  register(s, 'u3', 't4');
  wantReport(await s.sendToUsers(['u1', 'u2'], note('n1', '')), { delivered: 3 });
  assert.equal(p.callsFor('t4'), 0, 'u3 was not in the audience');
});

test('stage 1: token reassigned to the new user', async () => {
  const p = new FakeProvider();
  const s = new NotificationService(p, new FakeClock());
  register(s, 'u1', 'shared');
  register(s, 'u2', 'shared');
  assert.deepEqual(s.devices('u1'), []);
  assert.deepEqual(s.devices('u2'), ['shared']);
  wantReport(await s.send(note('n1', 'u1')), {});
  assert.equal(p.totalCalls(), 0, 'old owner still reached the reassigned device');
});

test('stage 1: duplicate registration is idempotent', async () => {
  const s = new NotificationService(new FakeProvider(), new FakeClock());
  register(s, 'u1', 't1', 't1', 't1');
  assert.deepEqual(s.devices('u1'), ['t1']);
  wantReport(await s.send(note('n1', 'u1')), { delivered: 1 });
});

test('stage 1: unregister', async () => {
  const p = new FakeProvider();
  const s = new NotificationService(p, new FakeClock());
  register(s, 'u1', 't2', 't1');
  assert.deepEqual(s.devices('u1'), ['t1', 't2'], 'devices() is sorted');
  s.unregisterDevice('t1');
  assert.throws(() => s.unregisterDevice('t1'), UnknownTokenError);
  wantReport(await s.send(note('n1', 'u1')), { delivered: 1 });
  assert.equal(p.callsFor('t1'), 0, 'unregistered token still received a send');
});

test('stage 1: invalid arguments', async () => {
  const s = new NotificationService(new FakeProvider(), new FakeClock());
  assert.throws(() => s.registerDevice('', 't1'), InvalidArgumentError);
  assert.throws(() => s.registerDevice('u1', ''), InvalidArgumentError);
  await assert.rejects(s.send(note('', 'u1')), InvalidArgumentError);
});
