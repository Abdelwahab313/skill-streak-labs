import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HOUR, mustDequeue, openQueue, range, SECOND, wantEmpty } from './testkit.ts';
import { LeaseLostError } from './types.ts';

test('stage 3: 100 concurrent workers process every job exactly once', async () => {
  const { q } = await openQueue({ leaseMs: HOUR });
  const ids: string[] = [];
  for (let i = 0; i < 500; i++) ids.push(await q.enqueue(String(i)));
  const processed = new Map<string, number>();
  const errors: unknown[] = [];
  await Promise.all(range(100).map(async (w) => {
    for (;;) {
      try {
        const l = await q.dequeue(`w${w}`);
        if (!l) return;
        processed.set(l.jobId, (processed.get(l.jobId) ?? 0) + 1);
        await q.ack(l);
      } catch (e) {
        errors.push(e);
        return;
      }
    }
  }));
  assert.equal(errors.length, 0, `dequeue/ack error: ${errors[0]}`);
  for (const id of ids) {
    assert.equal(processed.get(id) ?? 0, 1, `job ${id} processed ${processed.get(id) ?? 0} times`);
    assert.equal((await q.get(id)).state, 'done');
  }
});

test("stage 3: a crashed worker's job is reclaimed when its lease lapses", async () => {
  const { q, clock } = await openQueue({ leaseMs: 30 * SECOND });
  const id = await q.enqueue('x');
  const first = await mustDequeue(q, 'w1');
  clock.advance(29 * SECOND);
  await wantEmpty(q, 'w2');
  clock.advance(SECOND);
  const second = await mustDequeue(q, 'w2');
  assert.equal(second.jobId, id);
  assert.equal(second.attempt, 2);
  assert.ok(second.token > first.token, `token ${second.token} must exceed ${first.token}`);
});

test('stage 3: a stale owner is fenced out', async () => {
  const { q, clock } = await openQueue({ leaseMs: 30 * SECOND });
  const id = await q.enqueue('x');
  const a = await mustDequeue(q, 'w1');
  clock.advance(31 * SECOND); // w1 is slow; its lease lapses
  const b = await mustDequeue(q, 'w2');

  await assert.rejects(q.ack(a), LeaseLostError);
  await assert.rejects(q.fail(a, 'late'), LeaseLostError);
  await assert.rejects(q.heartbeat(a), LeaseLostError);
  const j = await q.get(id);
  assert.deepEqual({ state: j.state, owner: j.owner }, { state: 'in_progress', owner: 'w2' },
    'stale owner changed the job');
  await q.ack(b);
});

test('stage 3: heartbeats keep the lease', async () => {
  const { q, clock } = await openQueue({ leaseMs: 30 * SECOND });
  await q.enqueue('x');
  const l = await mustDequeue(q, 'w1');
  for (let i = 0; i < 5; i++) {
    clock.advance(20 * SECOND);
    await q.heartbeat(l);
    await wantEmpty(q, 'w2');
  }
  await q.ack(l);
});

test('stage 3: 100 workers racing to reclaim one job: exactly one wins', async () => {
  const { q, clock } = await openQueue({ leaseMs: 10 * SECOND });
  await q.enqueue('x');
  await mustDequeue(q, 'crashed');
  clock.advance(10 * SECOND);
  const results = await Promise.allSettled(range(100).map((w) => q.dequeue(`w${w}`)));
  const winners = results.filter((r) => r.status === 'fulfilled' && r.value !== null).length;
  const empties = results.filter((r) => r.status === 'fulfilled' && r.value === null).length;
  assert.deepEqual({ winners, empties }, { winners: 1, empties: 99 });
});
