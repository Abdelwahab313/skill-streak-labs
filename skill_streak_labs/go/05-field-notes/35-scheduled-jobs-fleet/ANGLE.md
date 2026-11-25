# Scheduled Jobs Across Many Machines: Go angle

Shared notes: [NOTES.md](NOTES.md)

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

## Notes on the shared text

- 8. **Time zones.** Store schedules with an IANA zone name. DST creates nonexistent local times (spring forward) and ambiguous ones (fall back). Go `time.Date` is explicitly not well-defined there: the doc says it "returns a time that is correct in one of the two zones involved in the transition, but it does not guarantee which" (verified `go doc time.Date`, go1.27.1, 2026-10-27). Observed on go1.27.1: `time.Date(2026,3,8,2,30,...,NY)` printed `2026-03-08 01:30:00 -0500 EST` and `time.Date(2026,11,1,1,30,...,NY)` printed `01:30:00 -0400 EDT`. Your scheduler must choose an explicit policy (e.g. "skip-forward to 03:00", "run only the first 01:30").

## Further reading

- Go `time` package docs, `time.Date` normalization and DST notes.

## How to test your understanding here

2. Hands-on: Postgres `jobs(id, next_run_at, lease_until, owner)` plus `runs(job_id, scheduled_for, UNIQUE(job_id, scheduled_for))`.
   - Start 3 Go workers that claim with `SKIP LOCKED` and a 5 s lease.
   - `kill -9` one worker mid-job. Expect another to reclaim after the lease, and `runs` to have no duplicate rows thanks to the unique key.
   - Bonus: in Go, `time.Date(2026, 3, 8, 2, 30, 0, 0, nyLoc)` doesn't exist. Go returns a time valid in one of the two zones and doesn't guarantee which. Print it and compare with what your scheduler should do.
