# Job Queue That Survives Crashes

_Workbench · distributed · 4 stages · 110 min_

Practice brief written for this repo. Answer notes live in [README.md](README.md) — don't open them until you finish.

## Overview

Build a small durable job queue in Go: producers enqueue jobs, and a pool of workers claims, runs and acknowledges them. The hard part is **ownership**. A claim is a lease, a temporary right to work on a job, and the queue must stay correct when workers crash, stall, or come back late. The interviewer gives you one stage at a time.

- Package: `starter/` (`package jobq`). Implement the stubs in `starter/jobq.go`; do not change the test files.
- Durability: `Open(path, …)` persists to a file (any format; write atomically). `path == ""` means in-memory only (the concurrency tests use it).
- Time comes from an injected `Clock`. Tests use a fake clock.
- Time box: stage 1 ~25 min, stage 2 ~20 min, stage 3 ~40 min, stage 4 ~25 min.

```go
type Job struct {
	ID string; Payload []byte; State State // ready | in_progress | done | dead
	Attempts int        // times claimed
	RunAt time.Time; Owner string; LeaseUntil time.Time
	Token int64         // fencing token, stage 3
	IdempotencyKey string; LastError string; Seq int64
}
type Lease struct { JobID, Owner string; Token int64; Payload []byte; Attempt int }
type Config struct {
	LeaseDuration time.Duration // default 30s
	BaseBackoff, MaxBackoff time.Duration // BaseBackoff 0 = retry immediately; MaxBackoff 0 = no cap
	MaxAttempts int // 0 = unlimited
}
func Open(path string, clock Clock, cfg Config) (*Queue, error)
func (q *Queue) Close() error
```

## Stage 1 — Enqueue, dequeue, ack

Requirements:
- `Enqueue` stores a `ready` job and returns a new unique ID. IDs are never reused, even across restarts.
- `Dequeue(worker)` claims the oldest eligible job (FIFO). It moves the job to `in_progress` and returns a `Lease`. If nothing is eligible → `ErrEmpty`.
- `Ack(lease)` marks the job `done`.
- **Never delete a job on dequeue.** If the worker crashes before acking, the job must still exist after a restart (as `in_progress`).
- Every state change survives `Close` and a reopen of the same path.

```go
func (q *Queue) Enqueue(payload []byte) (string, error)
func (q *Queue) Dequeue(workerID string) (Lease, error)
func (q *Queue) Ack(l Lease) error
func (q *Queue) Get(id string) (Job, error)
```

| Case | Error |
|---|---|
| nothing eligible | `ErrEmpty` |
| unknown job ID | `ErrNotFound` |
| empty worker ID | `ErrInvalidArgument` |

Hidden tests: 5 tests; two close and reopen the queue from a temp file.

<details><summary>Stage 2 (open after finishing stage 1)</summary>

## Stage 2 — Retries with backoff

```go
func (q *Queue) Fail(l Lease, reason string) error
```

Requirements:
- `Fail` puts the job back to `ready`, records `LastError = reason`, and schedules `RunAt = now + delay`.
- Delay after the *n*-th attempt fails: `d = min(Base · 2^(n-1), MaxBackoff)` (no cap if `MaxBackoff == 0`), plus jitter, so the delay lies in **[d, 1.5d]**.
- `Dequeue` never returns a job before its `RunAt`, and a backing-off job never blocks other ready jobs.
- `Attempts`, `RunAt` and `LastError` survive a restart.

Examples (Base 1 s, Max 1 min):
- 1st failure → `RunAt ∈ now + [1 s, 1.5 s]`; immediate `Dequeue` → `ErrEmpty`
- 2nd failure → `[2 s, 3 s]`
- Base 1 s, Max 4 s, 6th failure → `[4 s, 6 s]`, not 32 s

Hidden tests: 4 tests.

</details>

<details><summary>Stage 3 (open after finishing stage 2)</summary>

## Stage 3 — Leases under concurrency

Many workers now call the queue at once, and workers can die or stall.

```go
func (q *Queue) Heartbeat(l Lease) error // extend LeaseUntil to now + LeaseDuration
```

Requirements:
- A claim sets `LeaseUntil = now + LeaseDuration`. When `now >= LeaseUntil`, the job becomes claimable again (a crashed worker's job is reclaimed).
- Every claim increments the job's **fencing token**. A `Lease` is valid only while its `(Owner, Token)` matches the job's current claim and the job is still `in_progress`.
- A stale lease (the worker's lease lapsed and someone else reclaimed the job) gets `ErrLeaseLost` from `Ack`, `Fail` and `Heartbeat`, and changes nothing.
- No job is ever handed to two workers at once.

Hidden tests: 5 tests, run with `-race`:
- 1,000 jobs, 100 workers draining concurrently → every job processed exactly once and `done`
- a worker never acks; at lease − 1 s nobody can claim it; at the lease it's reclaimed with attempt 2 and a higher token
- the slow worker's late `Ack`, `Fail` and `Heartbeat` all → `ErrLeaseLost`
- heartbeats every 20 s on a 30 s lease keep the job owned for 100 s
- one expired job, 100 goroutines race to reclaim it → exactly 1 winner, 99 `ErrEmpty`

</details>

<details><summary>Stage 4 (open after finishing stage 3)</summary>

## Stage 4 — Dead letters and idempotent enqueue

```go
func (q *Queue) EnqueueWithKey(key string, payload []byte) (id string, created bool, err error)
func (q *Queue) DeadLetters() []Job        // dead jobs, oldest first
func (q *Queue) Requeue(id string) error   // dead → ready, Attempts reset to 0
```

Requirements:
- With `MaxAttempts > 0`, a job whose `Attempts` reaches the limit goes to `dead` instead of retrying. This covers explicit `Fail`s **and** lease expiries: a job that keeps crashing its workers must not cycle forever.
- `EnqueueWithKey`: the same key always returns the same job ID. Only the first call creates a job (`created == true`), even when 100 goroutines race. Keys survive restart. An empty key → `ErrInvalidArgument`.
- `Requeue` on a job that isn't dead → `ErrNotDead`; on an unknown ID → `ErrNotFound`.

Examples (MaxAttempts 3):
- claim + fail ×3 → `dead`, `ErrEmpty` on dequeue, listed by `DeadLetters()` with its `LastError`
- MaxAttempts 2, two lease expiries → the next `Dequeue` dead-letters it and returns `ErrEmpty`

Hidden tests: 5 tests.

</details>

## How to run

From `skill_streak_labs/go/`:

```sh
go test -race ./04-workbench/04-crash-safe-job-queue/...
go test -race -count=20 -run 'TestStage3' ./04-workbench/04-crash-safe-job-queue/...
```

Interview follow-up to prepare: how would `Dequeue` look on Postgres? (Hint: one statement, `FOR UPDATE SKIP LOCKED`.)

A reference solution is in `starter/reference.go.txt`. It's a spoiler; read it only after you finish.
