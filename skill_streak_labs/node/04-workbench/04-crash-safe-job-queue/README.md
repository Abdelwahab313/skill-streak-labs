# Job Queue That Survives Crashes

Practice brief: [PROBLEM.md](PROBLEM.md) · starter: [starter/](starter/)

_Workbench · distributed · 4 stages · 110 min_

Node/TypeScript mirror of `../../../go/04-workbench/04-crash-safe-job-queue/` (Go).

## Problem
A durable background job queue in four stages: enqueue/ack, then retries with backoff, then worker leases under concurrency, then dead letters and idempotency. Ownership is the hard part: a lease grants temporary ownership of a job.

## Stages
### Stage 1: Enqueue, dequeue, ack
- Constraint: workers dequeue and ack on success; jobs survive restarts (the store is the durable state).
- Naive pitfalls: deleting the job on dequeue (a crash before processing loses it); keeping the queue in an in-memory array, which a restart wipes; an ID counter on the instance that restarts at 1.
- Design: job states `ready → in_progress → done`; dequeue marks in-progress, ack marks done; the sequence counter lives in the store.

### Stage 2: Retries with backoff
- Constraint: failed jobs retry with exponential backoff up to max attempts.
- Naive violations: an immediate retry loop hot-spinning a failing job; an attempts counter that isn't persisted; `Date.now()` instead of the injected clock.
- Design: on failure, `runAt = now + d + random·d/2` with `d = min(base·2^(n-1), cap)`, back to `ready`; dequeue only picks `runAt <= now`.

### Stage 3: Leases under concurrency
- Constraint: many workers; a crashed worker's job must be picked up again; a slow worker must not silently double-process.
- Naive violations:
  - Two workers dequeue the same job: both `await store.entries()`, both see job 1 ready, both write `in_progress`.
  - No lease, so crashed jobs stay `in_progress` forever.
  - A lease expires while the original worker is still running, and that worker then acks a job someone else now owns.
- Design: scan without a lock, then lock each candidate's key and re-check it before claiming (losers move on, like `SKIP LOCKED`); lease renewal via heartbeat; expired leases are claimable; `ack`/`fail`/`heartbeat` require `(owner, token)` to match the current claim.
- In Node a worker "crash" is usually an unhandled rejection or an OOM kill. Without a lease the job is stuck; with one, it comes back.

### Stage 4: Dead letters and idempotency
- Constraint: jobs exceeding max attempts go to a dead-letter list; enqueue with an idempotency key creates one job; handlers must be safe to run twice (at-least-once).
- Naive violations: a poison job retried forever; lease expiries not counted (a job that crashes its worker cycles forever); duplicate enqueue from client retries, where 100 concurrent callers all read "no key yet" and all create a job; side effects repeated after a lease takeover.
- Design: a `dead` state plus `deadLetters()` and `requeue()`; an `idem:<key>` record written under a lock on that key; a fencing token passed to the handler so downstream writes can reject stale owners.

## How to test it here
`starter/stage1.test.ts` … `stage4.test.ts` (node:test). Run `node --test "04-workbench/04-crash-safe-job-queue/starter/*.test.ts"` from `skill_streak_labs/node/`.
- Stage 1: enqueue/dequeue/ack, FIFO, restart keeps state and never reuses IDs, crash does not lose the job, unknown job and empty worker.
- Stage 2: backoff ranges, cap, a delayed job doesn't block others, retry fields survive a restart.
- Stage 3: 500 jobs × 100 workers exactly once, reclaim at the lease boundary, stale owner fenced out, heartbeats, 100-way reclaim race.
- Stage 4: poison job dead-lettered and requeued, lease expiries count, requeue errors, 100 concurrent idempotent enqueues plus restart, strictly increasing fencing token.

## Interview follow-ups
- Why can't a queue give exactly-once? The ack can be lost after the side effect; at-least-once plus idempotent handlers is the practical answer.
- Postgres as a queue? `UPDATE ... WHERE id = (SELECT id ... FOR UPDATE SKIP LOCKED LIMIT 1) RETURNING *` works into thousands of jobs/s; watch vacuum and bloat. In Node, libraries like pg-boss and graphile-worker do exactly this.
- Redis/BullMQ? Its claims are atomic Lua scripts and its "stalled job" check is the lease. Know what `maxStalledCount` means.
- Lease length? Longer than the p99 job time, or short with heartbeats: recovery speed versus duplicate work. A blocked event loop (CPU-bound handler) misses heartbeats, so the lease expires while the job still "runs".
- What is a fencing token? A monotonic version per claim; downstream rejects writes carrying an older token.

## Verification
- 19 acceptance tests (stage 1: 5, 2: 4, 3: 5, 4: 5) in `starter/stage*.test.ts`.
- Reference (`starter/reference.ts.txt`) copied over `jobq.ts` in a scratch copy: 19/19 pass, 3 runs, Node 22.22.3, 2026-10-27.
- Naive reference with locking removed fails both concurrency tests in stage 3 (exactly-once drain, 100-way reclaim) and the concurrent idempotent enqueue in stage 4.
- Stubs as shipped: 19/19 fail, each with "not implemented". `tsc --noEmit` clean for this folder.
