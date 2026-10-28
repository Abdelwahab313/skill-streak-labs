import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mustDequeue, openQueue, range, SECOND, wantEmpty } from './testkit.ts';
import { InvalidArgumentError, NotDeadError, NotFoundError } from './types.ts';

test('stage 4: a poison job is dead-lettered after maxAttempts', async () => {
  const { q } = await openQueue({ maxAttempts: 3 });
  const id = await q.enqueue('poison');
  for (let i = 0; i < 3; i++) await q.fail(await mustDequeue(q, 'w'), 'TypeError: x is undefined');
  await wantEmpty(q, 'w');
  const j = await q.get(id);
  assert.deepEqual({ state: j.state, attempts: j.attempts }, { state: 'dead', attempts: 3 });
  const dl = await q.deadLetters();
  assert.deepEqual(dl.map((d) => [d.id, d.lastError]), [[id, 'TypeError: x is undefined']]);

  await q.requeue(id);
  const r = await q.get(id);
  assert.deepEqual({ state: r.state, attempts: r.attempts }, { state: 'ready', attempts: 0 });
  assert.equal((await mustDequeue(q, 'w')).jobId, id);
  assert.deepEqual(await q.deadLetters(), [], 'requeued job still listed as dead');
});

test('stage 4: lease expiries count toward maxAttempts', async () => {
  const { q, clock } = await openQueue({ maxAttempts: 2, leaseMs: 10 * SECOND });
  const id = await q.enqueue('crashes-worker');
  await mustDequeue(q, 'w1');
  clock.advance(10 * SECOND);
  await mustDequeue(q, 'w2');
  clock.advance(10 * SECOND);
  await wantEmpty(q, 'w3');
  assert.equal((await q.get(id)).state, 'dead', 'dead after 2 lease expiries');
});

test('stage 4: requeue errors', async () => {
  const { q } = await openQueue();
  const id = await q.enqueue('x');
  await assert.rejects(q.requeue(id), NotDeadError);
  await assert.rejects(q.requeue('nope'), NotFoundError);
});

test('stage 4: idempotent enqueue under 100 concurrent callers and across restart', async () => {
  const { q, reopen } = await openQueue();
  const results = await Promise.all(range(100).map(() => q.enqueueWithKey('order-42-receipt', 'x')));
  assert.equal(results.filter((r) => r.created).length, 1, 'exactly one call creates the job');
  assert.equal(new Set(results.map((r) => r.id)).size, 1, 'one key, one job ID');
  await mustDequeue(q, 'w');
  await wantEmpty(q, 'w');

  const q2 = await reopen();
  assert.deepEqual(await q2.enqueueWithKey('order-42-receipt', 'x'), { id: results[0]!.id, created: false });
  await assert.rejects(q2.enqueueWithKey('', 'x'), InvalidArgumentError);
});

test('stage 4: the fencing token strictly increases', async () => {
  const { q, clock } = await openQueue({ leaseMs: 5 * SECOND });
  await q.enqueue('x');
  let last = 0;
  for (let i = 0; i < 5; i++) {
    const l = await mustDequeue(q, 'w');
    assert.ok(l.token > last, `claim ${i + 1} token ${l.token}, want > ${last}`);
    last = l.token;
    clock.advance(5 * SECOND);
  }
});
