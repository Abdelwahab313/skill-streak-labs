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
8. **Time zones.** Store schedules with an IANA zone name. DST creates nonexistent local times (spring forward) and ambiguous ones (fall back). JavaScript `Date` silently picks for you. Observed on Node v22.22.3 with `TZ=America/New_York` (`lab/dst.ts`, 2026-10-27): `new Date(2026, 2, 8, 2, 30)` (a wall time that does not exist) became `2026-03-08 03:30 EDT`, and `new Date(2026, 10, 1, 1, 30)` (a wall time that happens twice) became the first one, `01:30 EDT`; no error either way. `Date` also only knows the process time zone, so a scheduler serving many zones has to compute zone offsets via `Intl.DateTimeFormat` or a library. Your scheduler must choose an explicit policy (e.g. "skip-forward to 03:00", "run only the first 01:30").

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

Docker Postgres + Node (`pg`):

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

Worker loop, run 3 copies with different `WORKER` env. Needs `npm i pg` (node-postgres 8.x) in a scratch dir, not in this project. API used: `new pg.Pool({ connectionString })`, `pool.connect()` → client, `client.query(text, values)` → `{ rows, rowCount }`, `client.release()`:

```ts
const client = await pool.connect();
await client.query('BEGIN');
const { rows } = await client.query(`SELECT id, next_run_at FROM jobs
  WHERE next_run_at <= now() AND (lease_until IS NULL OR lease_until < now())
  ORDER BY next_run_at LIMIT 5 FOR UPDATE SKIP LOCKED`);
// for each: UPDATE jobs SET owner=$1, lease_until=now()+'5s' WHERE id=$2; then COMMIT and client.release()
// then: INSERT INTO runs VALUES ($1,$2,$3) ON CONFLICT DO NOTHING  -> rowCount 0 = already started: skip the work, still advance next_run_at
// await setTimeout(2000) from node:timers/promises (work), then
// UPDATE jobs SET next_run_at = next_run_at + every, lease_until=NULL
```

Steps and expected observations:
1. Run 3 workers for 1 minute. Each worker counts the `INSERT INTO runs ... ON CONFLICT DO NOTHING` calls that inserted nothing (`rowCount === 0`) and logs them as `skipped duplicate`. Expect 0 skips: the `SKIP LOCKED` claim plus the lease already keeps two workers off the same occurrence. (Querying `runs` for duplicate `(job_id, scheduled_for)` rows proves nothing here, because that pair is the primary key; the skip counter is what shows whether the dedupe guard ever fired.)
2. `kill -9` one worker mid-sleep. After 5 s its jobs are reclaimed by another worker (`SELECT worker, count(*) FROM runs GROUP BY 1` keeps growing for survivors). The occurrence the dead worker had already recorded shows up as one `skipped duplicate` on the worker that reclaims it: the guard turned a double run into a skip. That makes this design at-most-once per occurrence: the killed run's work is not redone. For at-least-once, record `runs` only after the work succeeds and make the work idempotent instead.
3. Remove the `runs` primary key, add a sleep 6 s (> lease) in one worker, and watch duplicate `(job_id, scheduled_for)` appear — this is the zombie problem.
4. DST (no Docker): `node lab/dst.ts`. Output on Node v22.22.3, 2026-10-27:

```
spring forward 2026-03-08 02:30
  new Date(...) local -> 2026-03-08T07:30:00.000Z  (2026-03-08 03:30 EDT)
  instants matching that wall time: 0
fall back     2026-11-01 01:30
  new Date(...) local -> 2026-11-01T05:30:00.000Z  (2026-11-01 01:30 EDT)
  instants matching that wall time: 2
    2026-11-01T06:30:00.000Z  (2026-11-01 01:30 EST)
    2026-11-01T05:30:00.000Z  (2026-11-01 01:30 EDT)
normal        2026-06-01 02:30
  new Date(...) local -> 2026-06-01T06:30:00.000Z  (2026-06-01 02:30 EDT)
  instants matching that wall time: 1
    2026-06-01T06:30:00.000Z  (2026-06-01 02:30 EDT)
```

   Zero matches = the slot does not exist; two = it happens twice. Decide what your scheduler should do in each case and write that as a `node:test` test.

## Node.js angle

- `setTimeout`/`setInterval` are not a scheduler: they die with the process, drift under event-loop blocking, and every replica fires its own copy. Keep timers only as the polling tick; the DB row or queue is the schedule.
- Delays above 2^31-1 ms (~24.8 days) overflow and fire after 1 ms with a `TimeoutOverflowWarning` (observed: `setTimeout(fn, 2**31)` fired after 2 ms on Node v22.22.3, 2026-10-27); never `setTimeout` until next month's run.
- `Date` only knows the process `TZ`; per-job IANA zones need `Intl.DateTimeFormat` offset math (see `lab/dst.ts`) or a library. The TC39 `Temporal` API exposes the gap/overlap choice as `disambiguation: 'compatible' | 'earlier' | 'later' | 'reject'` but is not available in Node 22 (`typeof Temporal` is `'undefined'` on 22.22.3); check `typeof Temporal` on newer runtimes before relying on it.
- On `SIGTERM`, stop claiming, abort in-flight work with an `AbortController`, and release leases before `process.exit`; otherwise leases stay stuck until they expire.
- Queue libraries such as BullMQ (Job Schedulers on Redis: `queue.upsertJobScheduler(id, { pattern, tz })`, which replaced the older repeatable-jobs API in v5.16) or pg-boss (Postgres, `SKIP LOCKED`) implement this pattern. Both are at-least-once: a worker that dies mid-job gets its job retried, so handlers must be idempotent. Both accept a cron pattern with an explicit time zone (`tz`); read how each treats a skipped or repeated local hour before trusting it with DST-sensitive jobs.

## Further reading

- PostgreSQL docs, `SELECT ... FOR UPDATE SKIP LOCKED` (The Locking Clause): https://www.postgresql.org/docs/current/sql-select.html
- Kubernetes docs, CronJob (`concurrencyPolicy`, `startingDeadlineSeconds`): https://kubernetes.io/docs/concepts/workloads/controllers/cron-jobs/
- Martin Kleppmann, "How to do distributed locking" (fencing tokens), 2016.
- Varghese & Lauck, "Hashed and Hierarchical Timing Wheels", SOSP 1987.
- MDN, `Intl.DateTimeFormat` (`timeZone`, `formatToParts`): https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat
