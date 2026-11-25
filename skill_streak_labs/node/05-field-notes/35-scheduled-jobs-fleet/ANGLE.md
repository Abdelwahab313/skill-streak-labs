# Scheduled Jobs Across Many Machines: Node.js angle

Shared notes: [NOTES.md](NOTES.md)

## Node.js angle
- `setTimeout`/`setInterval` are not a scheduler: they die with the process, drift under event-loop blocking, and every replica fires its own copy. Keep timers only as the polling tick; the DB row or queue is the schedule.
- Delays above 2^31-1 ms (~24.8 days) overflow and fire after 1 ms with a `TimeoutOverflowWarning` (observed: `setTimeout(fn, 2**31)` fired after 2 ms on Node v22.22.3, 2026-10-27); never `setTimeout` until next month's run.
- `Date` only knows the process `TZ`; per-job IANA zones need `Intl.DateTimeFormat` offset math (see `lab/dst.ts`) or a library. The TC39 `Temporal` API exposes the gap/overlap choice as `disambiguation: 'compatible' | 'earlier' | 'later' | 'reject'` but is not available in Node 22 (`typeof Temporal` is `'undefined'` on 22.22.3); check `typeof Temporal` on newer runtimes before relying on it.
- On `SIGTERM`, stop claiming, abort in-flight work with an `AbortController`, and release leases before `process.exit`; otherwise leases stay stuck until they expire.
- Queue libraries such as BullMQ (Job Schedulers on Redis: `queue.upsertJobScheduler(id, { pattern, tz })`, which replaced the older repeatable-jobs API in v5.16) or pg-boss (Postgres, `SKIP LOCKED`) implement this pattern. Both are at-least-once: a worker that dies mid-job gets its job retried, so handlers must be idempotent. Both accept a cron pattern with an explicit time zone (`tz`); read how each treats a skipped or repeated local hour before trusting it with DST-sensitive jobs.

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

## Notes on the shared text

- 8. **Time zones.** Store schedules with an IANA zone name. DST creates nonexistent local times (spring forward) and ambiguous ones (fall back). JavaScript `Date` silently picks for you. Observed on Node v22.22.3 with `TZ=America/New_York` (`lab/dst.ts`, 2026-10-27): `new Date(2026, 2, 8, 2, 30)` (a wall time that does not exist) became `2026-03-08 03:30 EDT`, and `new Date(2026, 10, 1, 1, 30)` (a wall time that happens twice) became the first one, `01:30 EDT`; no error either way. `Date` also only knows the process time zone, so a scheduler serving many zones has to compute zone offsets via `Intl.DateTimeFormat` or a library. Your scheduler must choose an explicit policy (e.g. "skip-forward to 03:00", "run only the first 01:30").

## Further reading

- MDN, `Intl.DateTimeFormat` (`timeZone`, `formatToParts`): https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat

## How to test your understanding here

2. Hands-on: Postgres `jobs(id, next_run_at, lease_until, owner)` plus `runs(job_id, scheduled_for, UNIQUE(job_id, scheduled_for))`.
   - Start 3 Node workers (`pg`) that claim with `SKIP LOCKED` and a 5 s lease.
   - `kill -9` one worker mid-job. Expect another to reclaim after the lease, and `runs` to have no duplicate rows thanks to the unique key.
   - Bonus: `node lab/dst.ts`. In JS, `new Date(2026, 2, 8, 2, 30)` in New York doesn't exist and silently becomes 03:30 EDT; the ambiguous 01:30 on 2026-11-01 silently becomes the first (EDT) one. Compare with what your scheduler should do.
