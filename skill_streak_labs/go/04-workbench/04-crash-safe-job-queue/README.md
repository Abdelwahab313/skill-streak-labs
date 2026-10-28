# Job Queue That Survives Crashes

Practice brief: [PROBLEM.md](PROBLEM.md) · starter: [starter/](starter/)

_Workbench · distributed · 4 stages · 110 min_

## Problem
A durable background job queue in four stages: enqueue/ack, then retries with backoff, then worker leases under concurrency, then dead-letter + idempotency. The listing names ownership as the hard part: a lease grants temporary ownership of a job.

## Stages
### Stage 1: Enqueue / ack
- Constraint: enqueue jobs, workers dequeue and ack on success; jobs survive restarts (durable store).
- Naive pitfalls: deleting the job on dequeue (crash before processing loses it); an ID counter that restarts at 1 after a reopen and reuses IDs; persisting only some state changes.
- Design: job states `ready -> in_progress -> done`; dequeue claims the oldest eligible job (FIFO) and marks it in-progress, ack marks done. Persist every change; here a JSON snapshot written to a temp file, fsynced, renamed over the old file, then the directory fsynced (rename alone is atomic on a crash but not durable across power loss). In production the store is SQLite or Postgres.

### Stage 2: Retries with backoff
- Constraint: failed jobs retry with exponential backoff up to max attempts.
- Naive violations: immediate retry loop hot-spinning a failing job; attempts counter not persisted; backoff computed from wall time without an injected clock.
- Design: on the n-th failure, `run_at = now + d + random·d/2` with `d = min(base·2^(n-1), max_backoff)` (no cap when `max_backoff` is 0), back to `ready`; dequeue only picks `run_at <= now`, so a backing-off job never blocks others.

### Stage 3: Worker leases under concurrency
- Constraint: many workers; a crashed worker's job must be picked up again; a slow worker must not have its job double-processed silently.
- Naive violations: two workers dequeuing the same job (no atomic claim); no lease, so crashed jobs stay in-progress forever; a lease that expires while the original worker is still running, and then that worker acks a job someone else now owns.
- Design: atomic claim (`UPDATE ... SET owner, lease_until WHERE state='ready' ... RETURNING` / `FOR UPDATE SKIP LOCKED`, or a mutex in memory); lease renewal (heartbeat); a reaper returns expired leases to ready; ack/fail require `(job_id, owner, lease token/fencing version)` to match, else rejected.

### Stage 4: Dead-letter + idempotency
- Constraint: jobs exceeding max attempts go to a dead-letter queue; enqueue with an idempotency key creates one job; handlers must be safe to run twice (at-least-once).
- Naive violations: poison job retried forever; duplicate enqueue from client retries; side effects repeated after a lease takeover.
- Design: `dead` state plus a DLQ listing and a requeue API; unique `(queue, idempotency_key)`; a fencing token passed to the handler so downstream writes can reject stale owners; document handler idempotency requirements.

## How to test it here
`starter/stage1_test.go` … `stage4_test.go` (package `jobq`) with a fake `Clock` and a temp-file path for restarts. Run `go test -race -count=20 ./04-workbench/04-crash-safe-job-queue/...` from `skill_streak_labs/go/`.
- Stage 1: enqueue/dequeue/ack, FIFO order, a job and the ID counter survive a restart, an unacked job is still there (in progress) after a crash, unknown job.
- Stage 2: backoff delays inside `[d, 1.5d]` and not dequeued before `RunAt`, the cap holds on the 6th failure, a delayed job doesn't block other ready jobs, `Attempts`/`RunAt`/`LastError` survive a restart.
- Stage 3: 1,000 jobs × 100 workers processed exactly once, a crashed worker's job reclaimed after the lease, a stale owner fenced out (its ack, fail and heartbeat return `ErrLeaseLost`), heartbeats keep the lease, a 100-way reclaim race has one owner.
- Stage 4: poison job dead-lettered after max attempts and requeued, lease expiries count toward max attempts, requeue errors, 100 concurrent `EnqueueWithKey` calls create one job (also after a restart), the fencing token strictly increases across reclaims.

## Interview follow-ups
- Why can't a queue give exactly-once? Ack can be lost after the side effect; at-least-once plus idempotent handlers is the practical answer.
- Postgres as a queue? `SKIP LOCKED` works well to thousands of jobs/s; watch vacuum/bloat on the table.
- Lease length? Longer than p99 job time, or short with heartbeats; trade-off between recovery speed and duplicate work.
- What is a fencing token? Monotonic version per claim; downstream rejects writes from older tokens.

## Verification
- acceptance tests pass against reference (go test -race), 2026-10-27
- 19 (stage 1: 5, 2: 4, 3: 5, 4: 5) acceptance tests in `starter/stage*_test.go`; all fail against the stubs with "not implemented"; `go vet` clean
- reference solution: `starter/reference.go.txt` (not compiled; copy over the stub file to run it)
