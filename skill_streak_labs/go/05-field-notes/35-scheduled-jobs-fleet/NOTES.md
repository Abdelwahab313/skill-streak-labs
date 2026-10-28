# Scheduled Jobs Across Many Machines

_Field Note · Distributed Systems, Infrastructure · ~24 min_

## Mental model

A distributed scheduler is two separate machines glued together: a **trigger** that decides "job J is due for slot T", and an **executor** that runs J exactly once *per slot* as far as anyone outside can tell. Cron on one box hides both behind one process and a clock. Spread it over N boxes and every hidden assumption becomes a design decision: whose clock decides T, who owns the run while it executes, what happens when the owner dies, and how a duplicate run is made harmless. The unit of correctness is the pair `(job_id, scheduled_for)`, not the job.

```
           +-------------------+        claim (lease)        +-----------+
 schedule  |  jobs table       | <-------------------------  | worker A  |
 ------->  |  next_run_at      |                             +-----------+
           |  lease_until      | <-- SKIP LOCKED claim --    +-----------+
           |  owner            |                             | worker B  |
           +-------------------+                             +-----------+
                    |  insert run row  (job_id, scheduled_for) UNIQUE
                    v
           +-------------------+      side effect carries
           |  runs table       |  --> idempotency key = job_id:scheduled_for
           +-------------------+
```

## Mechanics

1. **Compute the next slot from the schedule, not from "now".** `next_run_at = schedule.Next(last_scheduled_for)`. Deriving from wall-clock now drifts and silently skips slots after a pause.
2. **Claim atomically.** In Postgres: `SELECT ... FROM jobs WHERE next_run_at <= now() AND (lease_until IS NULL OR lease_until < now()) ORDER BY next_run_at LIMIT 10 FOR UPDATE SKIP LOCKED`, then set `owner`, `lease_until = now() + lease`. `SKIP LOCKED` lets N workers poll the same table without blocking each other.
3. **Record the run before the side effect.** `INSERT INTO runs(job_id, scheduled_for) ... ON CONFLICT DO NOTHING`. Zero rows inserted means someone already ran (or is running) this slot.
4. **Heartbeat the lease** while executing (renew at ~1/3 of lease length). A worker that cannot renew must stop doing work — a lease without a fencing check is advisory only.
5. **Fence downstream writes.** Pass a monotonically increasing token (lease version) or the `job_id:scheduled_for` key into every side effect, so a zombie worker whose lease expired cannot overwrite the new owner's work.
6. **Advance the schedule** in the same transaction that marks the run complete.
7. **Misfire policy** decides what happens to slots missed during downtime: `run once now` (coalesce), `run all missed` (catch-up), or `skip`. Make it a per-job field.
8. **Time zones.** Store schedules with an IANA zone name. DST creates nonexistent local times (spring forward) and ambiguous ones (fall back). Go `time.Date` is explicitly not well-defined there: the doc says it "returns a time that is correct in one of the two zones involved in the transition, but it does not guarantee which" (verified `go doc time.Date`, go1.27.1, 2026-10-27). Observed on go1.27.1: `time.Date(2026,3,8,2,30,...,NY)` printed `2026-03-08 01:30:00 -0500 EST` and `time.Date(2026,11,1,1,30,...,NY)` printed `01:30:00 -0400 EDT`. Your scheduler must choose an explicit policy (e.g. "skip-forward to 03:00", "run only the first 01:30").

At scale (millions of jobs), replace table polling with a **timing wheel or time-bucketed queue**: partition jobs by `floor(next_run_at / 1 min)` and shard buckets across scheduler nodes; executors pull from a work queue (Kafka/SQS) so trigger and execution scale independently.

## Trade-offs

| Option | Exactly-once per slot | Throughput | Ops burden | Failure mode |
|---|---|---|---|---|
| Cron on one leader (leader election) | Good if fenced | Low (one node fires) | Low | Leader flaps → missed or doubled slots |
| DB table + `SKIP LOCKED` + leases | Good with unique run key | Medium (DB-bound) | Low | DB hot spot, vacuum churn |
| Timing wheel + queue (Kafka/SQS) | At-least-once; dedup downstream | High | High | Rebalance duplicates, clock skew between shards |
| Managed (EventBridge Scheduler, Cloud Scheduler, Temporal) | Vendor semantics | High | Lowest | Vendor limits, at-least-once delivery |

## Failure modes in production

1. **Job ran twice at 02:00** → two nodes both had the leader lock (GC pause past lease TTL) → fencing token checked on write + unique `(job_id, scheduled_for)`.
2. **Nightly report silently skipped for 3 days** → `next_run_at` computed from `now()` after an outage, misfire policy implicit "skip" → compute from last slot; alert on `now() - next_run_at > threshold` (scheduler lag metric).
3. **Thundering herd at :00** → every job uses `0 * * * *` → add per-job jitter (hash of job id mod window) for jobs that don't need wall-clock precision.
4. **DST: job ran twice on fall-back night or not at all on spring-forward** → local-time schedule with no policy → explicit DST policy + test on the two transition dates.
5. **Long job overlaps its next slot** → no concurrency policy → per-job `allow | forbid | replace` (Kubernetes CronJob calls this `concurrencyPolicy`).
6. **Stuck leases after deploy** → lease longer than deploy drain; workers killed without releasing → short lease + heartbeat, release on SIGTERM.

## Worked interview answer

"Design a cron service for 10 million scheduled jobs."

"I'd split triggering from execution. Jobs live in a table keyed by id with `next_run_at`, schedule spec, IANA timezone, misfire policy and concurrency policy. Triggering: scheduler nodes each own a range of time buckets — say one-minute buckets, hashed by job id into shards so no single node owns all of 00:00. Each node scans its due bucket, and for every due job writes a run record `(job_id, scheduled_for)` with a unique constraint and publishes it onto a work queue. The unique constraint is my exactly-once-per-slot guarantee on the trigger side; the queue is at-least-once, so executors treat `job_id:scheduled_for` as an idempotency key for side effects. Executors claim the run with a lease and heartbeat; if they die, the lease expires and the run is redelivered. Zombies are stopped by a fencing token on any write they make. The next slot is computed from the previous slot, never from now, so downtime becomes an explicit misfire decision rather than silent skips. I'd watch two metrics: trigger lag (now minus oldest due unclaimed slot) and run duration vs interval. Biggest risks: hot minutes, which I flatten with jitter for non-precise jobs, and DST, which needs an explicit per-job policy and tests on the transition dates."

## Hands-on lab

Docker Postgres + Go:

```bash
docker run -d --name cronlab -e POSTGRES_PASSWORD=pw -p 55432:5432 postgres:18
psql postgres://postgres:pw@localhost:55432/postgres <<'SQL'
CREATE TABLE jobs (id int PRIMARY KEY, next_run_at timestamptz NOT NULL,
  lease_until timestamptz, owner text, every interval NOT NULL);
CREATE TABLE runs (job_id int, scheduled_for timestamptz, worker text,
  PRIMARY KEY (job_id, scheduled_for));
INSERT INTO jobs SELECT g, now(), NULL, NULL, interval '5 seconds' FROM generate_series(1,50) g;
SQL
```

Worker loop (pgx v5, in a scratch module since the labs module is stdlib only), run 3 copies with different `WORKER` env:

```go
tx, _ := pool.Begin(ctx)
rows, _ := tx.Query(ctx, `SELECT id, next_run_at FROM jobs
  WHERE next_run_at <= now() AND (lease_until IS NULL OR lease_until < now())
  ORDER BY next_run_at LIMIT 5 FOR UPDATE SKIP LOCKED`)
// for each: UPDATE jobs SET owner=$1, lease_until=now()+'5s' WHERE id=$2; commit
// then: INSERT INTO runs VALUES ($1,$2,$3) ON CONFLICT DO NOTHING  -> 0 rows = already started: skip the work, still advance next_run_at
// sleep 2s (work), then UPDATE jobs SET next_run_at = next_run_at + every, lease_until=NULL
```

Steps and expected observations:
1. Run 3 workers for 1 minute. Each worker counts the `INSERT INTO runs ... ON CONFLICT DO NOTHING` calls that inserted nothing (`tag.RowsAffected() == 0` on the pgx `CommandTag`) and logs them as `skipped duplicate`. Expect 0 skips: the `SKIP LOCKED` claim plus the lease already keeps two workers off the same occurrence. (Querying `runs` for duplicate `(job_id, scheduled_for)` rows proves nothing here, because that pair is the primary key; the skip counter is what shows whether the dedupe guard ever fired.)
2. `kill -9` one worker mid-sleep. After 5 s its jobs are reclaimed by another worker (`SELECT worker, count(*) FROM runs GROUP BY 1` keeps growing for survivors). The occurrence the dead worker had already recorded shows up as one `skipped duplicate` on the worker that reclaims it: the guard turned a double run into a skip. That makes this design at-most-once per occurrence: the killed run's work is not redone. For at-least-once, record `runs` only after the work succeeds and make the work idempotent instead.
3. Remove the `runs` primary key, add a sleep 6 s (> lease) in one worker, and watch duplicate `(job_id, scheduled_for)` appear — this is the zombie problem.
4. DST: run the Go snippet with `time.Date(2026,3,8,2,30,0,0,ny)`; on go1.27.1 it prints `01:30:00 -0500 EST` (observed 2026-10-27). Decide what your scheduler should do instead and write that as a test.

## Further reading

- PostgreSQL docs, `SELECT ... FOR UPDATE SKIP LOCKED` (The Locking Clause): https://www.postgresql.org/docs/current/sql-select.html
- Kubernetes docs, CronJob (`concurrencyPolicy`, `startingDeadlineSeconds`): https://kubernetes.io/docs/concepts/workloads/controllers/cron-jobs/
- Martin Kleppmann, "How to do distributed locking" (fencing tokens), 2016.
- Varghese & Lauck, "Hashed and Hierarchical Timing Wheels", SOSP 1987.
- Go `time` package docs, `time.Date` normalization and DST notes.
