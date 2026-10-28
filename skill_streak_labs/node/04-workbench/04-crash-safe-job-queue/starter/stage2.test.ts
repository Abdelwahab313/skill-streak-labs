import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HOUR, MINUTE, mustDequeue, openQueue, SECOND, wantEmpty } from './testkit.ts';
import type { Job } from './types.ts';

function wantRunAtIn(j: Job, now: number, lo: number, hi: number): void {
  const d = j.runAt - now;
  assert.ok(d >= lo && d <= hi, `runAt = now+${d} ms, want in [${lo}, ${hi}]`);
}

test('stage 2: fail retries with exponential backoff', async () => {
  const { q, clock } = await openQueue({ baseBackoffMs: SECOND, maxBackoffMs: MINUTE });
  const id = await q.enqueue('x');

  await q.fail(await mustDequeue(q, 'w'), 'boom');
  const j = await q.get(id);
  assert.deepEqual({ state: j.state, attempts: j.attempts, lastError: j.lastError },
    { state: 'ready', attempts: 1, lastError: 'boom' });
  wantRunAtIn(j, clock.now(), SECOND, 1.5 * SECOND);
  await wantEmpty(q, 'w');

  clock.advance(2 * SECOND);
  const l = await mustDequeue(q, 'w');
  assert.equal(l.attempt, 2);
  await q.fail(l, 'boom again');
  wantRunAtIn(await q.get(id), clock.now(), 2 * SECOND, 3 * SECOND);
});

test('stage 2: backoff is capped', async () => {
  const { q, clock } = await openQueue({ baseBackoffMs: SECOND, maxBackoffMs: 4 * SECOND });
  const id = await q.enqueue('x');
  for (let i = 0; i < 6; i++) {
    if (i > 0) clock.advance(HOUR);
    await q.fail(await mustDequeue(q, 'w'), 'boom');
  }
  // 6th failure: uncapped would be 32 s; the cap holds it at 4 s (+ up to 50% jitter).
  wantRunAtIn(await q.get(id), clock.now(), 4 * SECOND, 6 * SECOND);
});

test('stage 2: a delayed job does not block others', async () => {
  const { q, clock } = await openQueue({ baseBackoffMs: MINUTE });
  await q.enqueue('slow');
  await q.fail(await mustDequeue(q, 'w'), 'boom');
  await q.enqueue('fresh');
  const fresh = await mustDequeue(q, 'w');
  assert.equal(fresh.payload, 'fresh', 'slow is backing off');
  await q.ack(fresh);
  await wantEmpty(q, 'w');
  clock.advance(2 * MINUTE);
  assert.equal((await mustDequeue(q, 'w')).payload, 'slow');
});

test('stage 2: attempts, runAt and lastError survive a restart', async () => {
  const { q, reopen } = await openQueue({ baseBackoffMs: MINUTE });
  const id = await q.enqueue('x');
  await q.fail(await mustDequeue(q, 'w'), 'boom');
  const before = await q.get(id);

  const q2 = await reopen();
  const after = await q2.get(id);
  assert.deepEqual({ attempts: after.attempts, runAt: after.runAt, lastError: after.lastError },
    { attempts: 1, runAt: before.runAt, lastError: 'boom' });
  await wantEmpty(q2, 'w');
});
