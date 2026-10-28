import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate as yieldToLoop, setTimeout as sleep } from 'node:timers/promises';
import { NotificationService } from './notify.ts';
import { FakeClock, FakeProvider, note, range, register, tokens, wantReport } from './testkit.ts';
import { AbortedError, InvalidTokenError } from './types.ts';

test('stage 3: in-flight provider calls never exceed the limit', async () => {
  let inflight = 0, peak = 0;
  const p = new FakeProvider(async () => {
    inflight++;
    peak = Math.max(peak, inflight);
    await yieldToLoop();
    inflight--;
  });
  const s = new NotificationService(p, new FakeClock(), { concurrency: 20 });
  const users = range(2000).map((i) => `u${String(i).padStart(4, '0')}`);
  for (const u of users) register(s, u, ...tokens(u, 5));
  wantReport(await s.sendToUsers(users, note('n1', '')), { delivered: 10_000 });
  assert.ok(peak <= 20, `peak in-flight provider calls = ${peak}, limit is 20`);
  assert.ok(peak >= 2, `peak in-flight = ${peak}: delivery is sequential, not concurrent`);
});

test('stage 3: every device gets exactly one outcome', async () => {
  const p = new FakeProvider(async (token) => {
    await yieldToLoop();
    if (/[02468]$/.test(token)) throw new InvalidTokenError('Unregistered');
  });
  const s = new NotificationService(p, new FakeClock(), { concurrency: 16, maxAttempts: 1 });
  register(s, 'u1', ...tokens('t', 1000));
  wantReport(await s.send(note('n1', 'u1')), { delivered: 500, failed: 500 });
});

test('stage 3: concurrent sends deliver each (notification, token) at most once', async () => {
  const p = new FakeProvider(() => yieldToLoop());
  const s = new NotificationService(p, new FakeClock(), { concurrency: 4 });
  const errors: unknown[] = [];
  let delivered = 0;
  await Promise.all(range(100).map(async (g) => {
    const user = `u${String(g).padStart(3, '0')}`;
    try {
      for (const t of tokens(user, 5)) s.registerDevice(user, t);
      const r = await s.send(note(`n${g}`, user));
      delivered += r.delivered;
    } catch (e) {
      errors.push(e);
    }
  }));
  assert.equal(errors.length, 0, `first error: ${errors[0]}`);
  assert.equal(delivered, 500);
  assert.equal(p.sent.size, 500, 'distinct (notification, token) deliveries');
  for (const [k, c] of p.sent) assert.equal(c, 1, `${k} delivered ${c} times`);
});

test('stage 3: each device is sent once per send', async () => {
  // A repeated user in the list must not double-send.
  const p = new FakeProvider();
  const s = new NotificationService(p, new FakeClock(), { concurrency: 4 });
  register(s, 'u1', 'a', 'b');
  register(s, 'u2', 'c');
  wantReport(await s.sendToUsers(['u1', 'u1', 'u2'], note('n1', '')), { delivered: 3 });
  for (const [k, c] of p.sent) assert.equal(c, 1, `${k} delivered ${c} times`);

  // A token that moves from u1 to u2 while the fan-out runs is still sent once.
  let moved = false;
  const p2 = new FakeProvider(async (token) => {
    if (token === 'shared' && !moved) {
      moved = true;
      s2.registerDevice('u2', 'shared');
    }
    await yieldToLoop();
  });
  const s2 = new NotificationService(p2, new FakeClock(), { concurrency: 1 });
  register(s2, 'u1', 'shared');
  register(s2, 'u2', 'x');
  const r = await s2.sendToUsers(['u1', 'u2'], note('n2', ''));
  assert.equal(p2.sent.get('n2/shared'), 1, 'moved token delivered more than once');
  assert.equal(r.delivered + r.failed + r.skipped + r.expired, 2, `one outcome per device: ${JSON.stringify(r)}`);
});

test('stage 3: an aborted send stops dispatching and leaves nothing running', async () => {
  let inflight = 0;
  const p = new FakeProvider(async (_token, _n, signal) => {
    inflight++;
    try {
      await sleep(1, undefined, { signal });
    } finally {
      inflight--;
    }
  });
  const s = new NotificationService(p, new FakeClock(), { concurrency: 8 });
  register(s, 'u1', ...tokens('t', 5000));

  let callsAtReturn = -1;
  await assert.rejects(s.send(note('n1', 'u1'), { signal: AbortSignal.timeout(20) }), (err: unknown) => {
    assert.ok(err instanceof AbortedError, `got ${err}`);
    assert.equal((err.cause as Error | undefined)?.name, 'TimeoutError', 'cause is signal.reason');
    assert.ok(err.report.delivered < 5000, `delivered all ${err.report.delivered} despite abort`);
    const r = err.report;
    assert.equal(r.delivered + r.failed + r.skipped + r.expired, 5000,
      `one outcome per device, undispatched counted as skipped: ${JSON.stringify(r)}`);
    assert.ok(r.skipped > 0, 'undispatched devices must count as skipped');
    assert.equal(inflight, 0, 'send returned while provider calls were still running');
    callsAtReturn = p.totalCalls();
    return true;
  });
  await sleep(50);
  assert.equal(p.totalCalls(), callsAtReturn, 'provider calls kept starting after send returned');
});
