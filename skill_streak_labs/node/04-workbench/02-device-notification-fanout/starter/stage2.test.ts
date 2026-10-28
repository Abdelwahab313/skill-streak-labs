import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NotificationService } from './notify.ts';
import { deferred, FakeClock, FakeProvider, note, register, tokens, wantReport } from './testkit.ts';
import { CancelledError } from './types.ts';

test('stage 2: opt-out per category', async () => {
  const p = new FakeProvider();
  const s = new NotificationService(p, new FakeClock(), { concurrency: 2 });
  register(s, 'u1', 't1', 't2', 't3');
  s.setPreference('u1', 'marketing', false);

  wantReport(await s.send(note('n1', 'u1', { category: 'marketing' })), { skipped: 3 });
  assert.equal(p.totalCalls(), 0, 'opted-out category reached the provider');

  wantReport(await s.send(note('n2', 'u1', { category: 'security' })), { delivered: 3 });

  s.setPreference('u1', 'marketing', true);
  wantReport(await s.send(note('n3', 'u1', { category: 'marketing' })), { delivered: 3 });
});

test('stage 2: preference is checked at send time, per device', async () => {
  let s: NotificationService | undefined;
  let first = true;
  const p = new FakeProvider((_token, n) => {
    if (first) {
      first = false;
      s!.setPreference('u1', n.category, false);
    }
  });
  s = new NotificationService(p, new FakeClock(), { concurrency: 1 });
  register(s, 'u1', ...tokens('t', 5));
  wantReport(await s.send(note('n1', 'u1')), { delivered: 1, skipped: 4 });
});

test('stage 2: cancel stops the remaining sends', async () => {
  const started = deferred();
  const release = deferred();
  let first = true;
  const p = new FakeProvider(async () => {
    if (first) {
      first = false;
      started.resolve();
      await release.promise;
    }
  });
  const s = new NotificationService(p, new FakeClock(), { concurrency: 1 });
  register(s, 'u1', ...tokens('t', 10));

  const pending = s.send(note('n1', 'u1'));
  await started.promise;
  s.cancel('n1');
  release.resolve();
  await assert.rejects(pending, (err: unknown) => {
    assert.ok(err instanceof CancelledError, `got ${err}`);
    wantReport(err.report, { delivered: 1, skipped: 9 });
    return true;
  });
});

test('stage 2: cancel before send; other notifications unaffected', async () => {
  const p = new FakeProvider();
  const s = new NotificationService(p, new FakeClock(), { concurrency: 2 });
  register(s, 'u1', 't1', 't2');
  s.cancel('n1');
  await assert.rejects(s.send(note('n1', 'u1')), (err: unknown) => {
    assert.ok(err instanceof CancelledError, `got ${err}`);
    wantReport(err.report, { skipped: 2 });
    return true;
  });
  assert.equal(p.totalCalls(), 0, 'cancelled notification reached the provider');
  wantReport(await s.send(note('n2', 'u1')), { delivered: 2 });
});
