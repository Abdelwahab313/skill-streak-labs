# Job Queue That Survives Crashes

_Workbench · distributed · 4 stages · 110 min_

Practice brief written for this repo, mirrored from the Go version in `../../../go/04-workbench/04-crash-safe-job-queue/`. Answer notes live in [README.md](README.md). Don't open them until you finish.

## Overview

Build a small durable job queue in TypeScript on Node. Producers enqueue jobs, and a pool of workers claims, runs and acknowledges them. The hard part is **ownership**. A claim is a lease, a temporary right to work on a job, and the queue must stay correct when workers crash, stall, or come back late. The interviewer gives you one stage at a time.

- Implement `starter/jobq.ts`. `types.ts`, `store.ts`, `testkit.ts` and the tests are provided; don't change them.
- **Durability = the injected `Store`.** All state lives there; every call yields to the event loop. A restart is `JobQueue.open()` again on the same store, and it must see every job and every state change.
- Time comes from an injected `Clock`. Tests use a fake clock.
- Time box: stage 1 ~25 min, stage 2 ~20 min, stage 3 ~40 min, stage 4 ~25 min.

```ts
interface Job {
  id: string; payload: string; state: 'ready' | 'in_progress' | 'done' | 'dead';
  attempts: number;            // times claimed
  runAt: number; owner: string; leaseUntil: number;
  token: number;               // fencing token, stage 3
  idempotencyKey: string; lastError: string; seq: number;
}
interface Lease { jobId: string; owner: string; token: number; payload: string; attempt: number }
interface Config { leaseMs?: number /* default 30_000 */; baseBackoffMs?: number /* default 0: retry immediately */; maxBackoffMs?: number /* 0 = no cap */; maxAttempts?: number /* 0 = unlimited */ }

class JobQueue { static open(store: Store, clock: Clock, config?: Config): Promise<JobQueue> }
```

## Stage 1: Enqueue, dequeue, ack

Requirements:
- `enqueue` stores a `ready` job and returns a new unique ID. IDs are never reused, even across restarts.
- `dequeue(worker)` claims the oldest eligible job (FIFO). It moves the job to `in_progress` and returns a `Lease`. If nothing is eligible, it resolves `null`.
- `ack(lease)` marks the job `done`.
- **Never delete a job on dequeue.** If the worker crashes before acking, the job must still exist after a restart (as `in_progress`).

```ts
enqueue(payload: string): Promise<string>
dequeue(workerId: string): Promise<Lease | null>
ack(lease: Lease): Promise<void>
get(id: string): Promise<Job>
```

| Case | Error |
|---|---|
| unknown job ID | `NotFoundError` |
| empty worker ID | `InvalidArgumentError` |

Hidden tests: 5 tests. Two reopen the queue on the same store.

<details><summary>Stage 2 (open after finishing stage 1)</summary>

## Stage 2: Retries with backoff

```ts
fail(lease: Lease, reason: string): Promise<void>
```

Requirements:
- `fail` puts the job back to `ready`, records `lastError = reason`, and schedules `runAt = now + delay`.
- Delay after the *n*-th attempt fails: `d = min(base · 2^(n-1), maxBackoffMs)` (no cap if `maxBackoffMs` is 0), plus jitter, so the delay lies in **[d, 1.5d]**.
- `dequeue` never returns a job before its `runAt`, and a backing-off job never blocks other ready jobs.
- `attempts`, `runAt` and `lastError` survive a restart.

Examples (base 1 s, max 1 min):
- 1st failure → `runAt ∈ now + [1 s, 1.5 s]`; an immediate `dequeue` → `null`
- 2nd failure → `[2 s, 3 s]`
- base 1 s, max 4 s, 6th failure → `[4 s, 6 s]`, not 32 s

Hidden tests: 4 tests.

</details>

<details><summary>Stage 3 (open after finishing stage 2)</summary>

## Stage 3: Leases under concurrency

Many workers now call the queue at once (`Promise.all`), and workers can die or stall. Every `await` on the store is a point where another worker runs.

```ts
heartbeat(lease: Lease): Promise<void> // extend leaseUntil to now + leaseMs
```

Requirements:
- A claim sets `leaseUntil = now + leaseMs`. When `now >= leaseUntil`, the job becomes claimable again, so a crashed worker's job is reclaimed.
- Every claim increments the job's **fencing token**. A `Lease` is valid only while its `(owner, token)` matches the job's current claim and the job is still `in_progress`.
- A stale lease (the worker's lease lapsed and someone else reclaimed the job) gets `LeaseLostError` from `ack`, `fail` and `heartbeat`, and changes nothing.
- No job is ever handed to two workers at once.

Hidden tests: 5 tests:
- 500 jobs, 100 concurrent workers draining → every job processed exactly once and `done`
- a worker never acks; at lease − 1 s nobody can claim it; at the lease it's reclaimed with attempt 2 and a higher token
- the slow worker's late `ack`, `fail` and `heartbeat` all → `LeaseLostError`
- heartbeats every 20 s on a 30 s lease keep the job owned for 100 s
- one expired job, 100 concurrent `dequeue` calls → exactly 1 lease, 99 `null`

</details>

<details><summary>Stage 4 (open after finishing stage 3)</summary>

## Stage 4: Dead letters and idempotent enqueue

```ts
enqueueWithKey(key: string, payload: string): Promise<{ id: string; created: boolean }>
deadLetters(): Promise<Job[]>      // dead jobs, oldest first
requeue(id: string): Promise<void> // dead → ready, attempts reset to 0
```

Requirements:
- With `maxAttempts > 0`, a job whose `attempts` reaches the limit goes to `dead` instead of retrying. This covers explicit `fail`s **and** lease expiries: a job that keeps crashing its workers must not cycle forever.
- `enqueueWithKey`: the same key always returns the same job ID. Only the first call creates a job (`created: true`), even when 100 calls race. Keys survive a restart. An empty key → `InvalidArgumentError`.
- `requeue` on a job that isn't dead → `NotDeadError`; on an unknown ID → `NotFoundError`.

Examples (maxAttempts 3):
- claim + fail ×3 → `dead`, `dequeue` → `null`, listed by `deadLetters()` with its `lastError`
- maxAttempts 2, two lease expiries → the next `dequeue` dead-letters it and resolves `null`

Hidden tests: 5 tests.

</details>

## How to run

From `skill_streak_labs/node/`:

```sh
node --test "04-workbench/04-crash-safe-job-queue/starter/*.test.ts"
node --test "04-workbench/04-crash-safe-job-queue/starter/stage3.test.ts"
npm run typecheck
```

Interview follow-up to prepare: what would `dequeue` look like on Postgres? (Hint: one statement, `FOR UPDATE SKIP LOCKED`.)

A reference solution is in `starter/reference.ts.txt`. It's a spoiler, so read it only after you finish.
