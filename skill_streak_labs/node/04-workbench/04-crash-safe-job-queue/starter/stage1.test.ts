import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mustDequeue, openQueue, wantEmpty } from './testkit.ts';
import { InvalidArgumentError, NotFoundError } from './types.ts';

test('stage 1: enqueue, dequeue, ack', async () => {
  const { q } = await openQueue();
  const id = await q.enqueue('send-email');
  const l = await mustDequeue(q, 'w1');
  assert.deepEqual(
    { jobId: l.jobId, payload: l.payload, attempt: l.attempt, owner: l.owner },
    { jobId: id, payload: 'send-email', attempt: 1, owner: 'w1' },
  );
  assert.equal((await q.get(id)).state, 'in_progress');
  await wantEmpty(q, 'w2');
  await q.ack(l);
  assert.equal((await q.get(id)).state, 'done');
  await wantEmpty(q, 'w1');
});

test('stage 1: FIFO', async () => {
  const { q } = await openQueue();
  for (const p of ['a', 'b', 'c']) await q.enqueue(p);
  for (const want of ['a', 'b', 'c']) assert.equal((await mustDequeue(q, 'w')).payload, want);
  await wantEmpty(q, 'w');
});

test('stage 1: jobs survive a restart; IDs are never reused', async () => {
  const { q, reopen } = await openQueue();
  const done = await q.enqueue('x');
  await q.ack(await mustDequeue(q, 'w'));
  const pending = await q.enqueue('y');

  const q2 = await reopen();
  assert.equal((await q2.get(done)).state, 'done');
  const l = await mustDequeue(q2, 'w');
  assert.deepEqual({ jobId: l.jobId, payload: l.payload }, { jobId: pending, payload: 'y' });
  const id3 = await q2.enqueue('z');
  assert.ok(id3 !== done && id3 !== pending, `job ID ${id3} reused after restart`);
});

test('stage 1: an unacked job is not lost when the worker crashes', async () => {
  const { q, reopen } = await openQueue();
  const id = await q.enqueue('charge');
  await mustDequeue(q, 'w1'); // the worker "crashes" without acking
  const j = await (await reopen()).get(id);
  assert.deepEqual({ state: j.state, attempts: j.attempts }, { state: 'in_progress', attempts: 1 },
    'job must not be deleted on dequeue');
});

test('stage 1: unknown job and invalid worker', async () => {
  const { q } = await openQueue();
  await wantEmpty(q, 'w');
  await assert.rejects(q.get('nope'), NotFoundError);
  await assert.rejects(q.ack({ jobId: 'nope', owner: 'w', token: 1, payload: '', attempt: 1 }), NotFoundError);
  await assert.rejects(q.dequeue(''), InvalidArgumentError);
});
