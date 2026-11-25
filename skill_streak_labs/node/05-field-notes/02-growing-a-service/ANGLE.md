# Growing a Service: Up, Then Out: Node.js angle

Shared notes: [NOTES.md](NOTES.md)

## Hands-on lab

**Part A — runnable now, zero dependencies:** [`lab/hot-row-sim.ts`](lab/hot-row-sim.ts) simulates the row lock of `UPDATE counters SET n=n+1 WHERE id=$1` (each update holds its row ~2 ms; writers to the same row queue behind each other) and drives 2,000 updates at concurrency 10 and 100, against 1 hot row and against 16 rows.

```bash
node lab/hot-row-sim.ts
```

Measured output (Node v22.22.3, 2026-10-27):

```
rows= 1 c= 10  440 ops/s  p50=22.8ms  p99=24.4ms
rows= 1 c=100  442 ops/s  p50=226.1ms  p99=230.9ms
rows=16 c= 10  3224 ops/s  p50=2.3ms  p99=7.0ms
rows=16 c=100  5607 ops/s  p50=13.9ms  p99=41.6ms
```

One hot row: throughput is pinned at 1 / lock-hold-time (~440/s, since a 2 ms timer really takes ~2.3 ms) no matter how many callers you add; extra concurrency only lengthens the queue, so latency grows ~10× (Little's law: 100 waiting ÷ 440/s ≈ 227 ms). Sixteen rows split the contention and throughput rises with concurrency. Adding app servers cannot fix the first case; changing the data layout (sharded counters, batching) does.

**Part B — against Postgres (needs Docker; not run here).**

```bash
docker run -d --name pg -e POSTGRES_PASSWORD=x -p 5433:5432 postgres:18
psql "postgres://postgres:x@localhost:5433/postgres" -c \
 "CREATE TABLE counters(id int primary key, n bigint); INSERT INTO counters SELECT g,0 FROM generate_series(1,16) g;"
npm i pg   # not installed in this repo
```

```ts
// server.ts — node server.ts ; then load with hey
import http from 'node:http';
import pg from 'pg';

const pool = new pg.Pool({ connectionString: 'postgres://postgres:x@localhost:5433/postgres', max: 50 });
const sharded = process.env.SHARDED === '1';

http
  .createServer(async (req, res) => {
    const id = sharded ? 1 + Math.floor(Math.random() * 16) : 1;
    try {
      await pool.query('UPDATE counters SET n=n+1 WHERE id=$1', [id]);
      res.end('ok');
    } catch (e) {
      res.statusCode = 500;
      res.end(String(e));
    }
  })
  .listen(8080);
```

```bash
node server.ts & pid=$!; sleep 1               # single hot row
hey -z 20s -c 10  http://localhost:8080/
hey -z 20s -c 100 http://localhost:8080/        # p99 jumps, RPS flat
kill $pid; sleep 1                              # free :8080 before restarting
SHARDED=1 node server.ts & pid=$!; sleep 1
hey -z 20s -c 100 http://localhost:8080/        # RPS rises
kill $pid
```

Expected: the same shape as Part A. Check `SELECT wait_event_type, count(*) FROM pg_stat_activity GROUP BY 1;` during the single-row run: many sessions wait on `Lock`. Node-specific: the `pg.Pool` `max` (default 10 — verified, node-postgres docs via Context7, 2026-10-27) is a second queue in front of the database; with `max: 10` and `-c 100`, 90 requests wait inside your process, invisible to Postgres metrics.

## Node.js angle

- "Stateless" in Node means no in-process sessions, caches, rate-limit `Map`s or WebSocket room registries that matter for correctness; they silently diverge the moment you run `cluster` or a second pod.
- Vertical scaling stops helping a single Node process after one core: add processes per core, and move CPU work to `worker_threads` (each has its own event loop and heap).
- Connection math is the usual wall: pods × processes × `pg.Pool` `max` (default 10, verified above). 20 pods × 4 processes × 10 = 800 connections; put PgBouncer (transaction mode) in front.
- Graceful shutdown on SIGTERM: fail readiness first, then `server.close()` and `server.closeIdleConnections()`, drain in-flight requests, then `pool.end()`; otherwise every deploy produces 502s.

## How to test your understanding here

2. Hands-on: `node lab/hot-row-sim.ts` (in-process simulation, runs now: one row stays at ~440 ops/s while p99 goes 24 → 231 ms), then a tiny Node `http` server (`pg`) that does `UPDATE counters SET n=n+1 WHERE id=1` on docker Postgres. Load with `hey -c 10` then `-c 100`. Expected: throughput plateaus and p99 explodes as concurrency rises (row lock serialisation). Then shard the counter into 16 rows (random pick, sum on read) and re-run: throughput climbs.
