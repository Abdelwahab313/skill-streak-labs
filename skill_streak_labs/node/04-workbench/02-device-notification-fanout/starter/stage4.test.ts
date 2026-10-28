import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NotificationService } from './notify.ts';
import { FakeClock, FakeProvider, note, register, t0, wantReport } from './testkit.ts';
import { InvalidTokenError } from './types.ts';

const unavailable = () => new Error('provider: 503 unavailable');
const HOUR = 3_600_000;

test('stage 4: transient error retried with exponential backoff and jitter', async () => {
  let n = 0;
  const p = new FakeProvider(() => { if (++n <= 2) throw unavailable(); });
  const clock = new FakeClock();
  const s = new NotificationService(p, clock, { maxAttempts: 5, baseBackoffMs: 100 });
  register(s, 'u1', 't1');
  wantReport(await s.send(note('n1', 'u1')), { delivered: 1 });
  assert.equal(p.callsFor('t1'), 3);
  assert.equal(clock.sleeps.length, 2, `sleeps = ${clock.sleeps}`);
  const [a, b] = clock.sleeps as [number, number];
  assert.ok(a >= 100 && a <= 150, `1st backoff ${a} ms, want [100, 150]`);
  assert.ok(b >= 200 && b <= 300, `2nd backoff ${b} ms, want [200, 300]`);
});

test('stage 4: invalid token is removed and not retried', async () => {
  const p = new FakeProvider((token) => { if (token === 'dead') throw new InvalidTokenError('BadDeviceToken'); });
  const clock = new FakeClock();
  const s = new NotificationService(p, clock, { maxAttempts: 5, baseBackoffMs: 100 });
  register(s, 'u1', 'alive', 'dead');
  wantReport(await s.send(note('n1', 'u1')), { delivered: 1, failed: 1 });
  assert.equal(p.callsFor('dead'), 1, 'permanent errors are not retried');
  assert.deepEqual(clock.sleeps, [], 'backed off on a permanent error');
  assert.deepEqual(s.devices('u1'), ['alive'], 'dead token removed');
});

test('stage 4: max attempts, then failed; token kept', async () => {
  const p = new FakeProvider(() => { throw unavailable(); });
  const clock = new FakeClock();
  const s = new NotificationService(p, clock, { maxAttempts: 3, baseBackoffMs: 10 });
  register(s, 'u1', 't1');
  wantReport(await s.send(note('n1', 'u1')), { failed: 1 });
  assert.equal(p.callsFor('t1'), 3);
  assert.equal(clock.sleeps.length, 2);
  assert.deepEqual(s.devices('u1'), ['t1'], 'transient failures must not remove the token');
});

test('stage 4: expired notification dropped before any call', async () => {
  const p = new FakeProvider();
  const s = new NotificationService(p, new FakeClock());
  register(s, 'u1', 't1', 't2');
  wantReport(await s.send(note('n1', 'u1', { createdAt: t0 - 2 * HOUR, ttlMs: HOUR })), { expired: 2 });
  assert.equal(p.totalCalls(), 0, 'expired notification reached the provider');
});

test('stage 4: expires during retries', async () => {
  const p = new FakeProvider(() => { throw unavailable(); });
  const s = new NotificationService(p, new FakeClock(), { maxAttempts: 10, baseBackoffMs: 100 });
  register(s, 'u1', 't1');
  wantReport(await s.send(note('n1', 'u1', { ttlMs: 250 })), { expired: 1 });
  assert.equal(p.callsFor('t1'), 2, 'attempt at t0, at ~100-150 ms, then the TTL passes');
});

test('stage 4: zero TTL never expires', async () => {
  const s = new NotificationService(new FakeProvider(), new FakeClock());
  register(s, 'u1', 't1');
  wantReport(await s.send(note('n1', 'u1', { createdAt: t0 - 365 * 24 * HOUR, ttlMs: 0 })), { delivered: 1 });
});
