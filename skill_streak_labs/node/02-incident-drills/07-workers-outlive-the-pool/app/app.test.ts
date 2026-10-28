import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JobQueue, JobService, Pool, PoolStoppedError, type Job } from './pool.ts';
import { deferred, TestScheduler } from './fixtures.ts';

test('pool processes submitted jobs', async (t) => {
  const sched = new TestScheduler();
  t.after(() => sched.dispose());
  const p = new Pool(4, new JobQueue(), { pollMs: 2, scheduler: sched });
  p.start();
  let done = 0;
  const all = deferred();
  for (let i = 0; i < 20; i++) {
    p.submit({
      name: `job-${i}`,
      run: async () => {
        if (++done === 20) all.resolve();
      },
    });
  }
  await all.promise;
  assert.equal(done, 20);
  await p.stop();
});

test('pool reports job errors', async (t) => {
  const sched = new TestScheduler();
  t.after(() => sched.dispose());
  const failed = deferred();
  let seen: unknown;
  const p = new Pool(1, new JobQueue(), {
    pollMs: 2,
    scheduler: sched,
    onError: (_job, err) => {
      seen = err;
      failed.resolve();
    },
  });
  p.start();
  p.submit({ name: 'boom', run: async () => Promise.reject(new Error('boom')) });
  await failed.promise;
  assert.match(String(seen), /boom/);
  await p.stop();
});

test('pool rejects submissions after stop', async (t) => {
  const sched = new TestScheduler();
  t.after(() => sched.dispose());
  const p = new Pool(1, new JobQueue(), { pollMs: 2, scheduler: sched });
  p.start();
  await p.stop();
  const job: Job = { name: 'late', run: async () => {} };
  assert.throws(() => p.submit(job), PoolStoppedError);
});

test('service keeps accepting jobs after a reload', async (t) => {
  const sched = new TestScheduler();
  t.after(() => sched.dispose());
  const s = new JobService({ workers: 2, pollMs: 2 }, { scheduler: sched });
  await s.reload({ workers: 3, pollMs: 2 });
  const ran = deferred();
  s.submit({ name: 'after-reload', run: async () => ran.resolve() });
  await ran.promise;
  await s.shutdown();
});
