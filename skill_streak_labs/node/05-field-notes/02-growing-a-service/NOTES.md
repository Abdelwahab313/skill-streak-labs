# Growing a Service: Up, Then Out

_Field Note · Fundamentals, Infrastructure · ~10 min_

## Mental model

Scaling is about finding the one resource that saturates first and removing it as the bottleneck, then repeating. Vertical scaling (a bigger box) raises every ceiling at once and keeps the system simple, so it is the default until cost, hardware limits, or a single point of failure push you out. Horizontal scaling (more boxes) only works for components that hold no state between requests. So the real work is moving state out of the app tier into dedicated stores, and then scaling those stores with replication (for reads) and partitioning (for writes and size).

```
               +-------------+
 clients ----> |Load balancer|   (L4 or L7, health checks)
               +------+------+
          +-----------+-----------+
          v           v           v
      +-------+   +-------+   +-------+     stateless: scale by adding boxes
      | app 1 |   | app 2 |   | app N |
      +---+---+   +---+---+   +---+---+
          +-----------+-----------+
                      v
        +---------+  +-----------+  +--------------+
        |  cache  |  | DB primary|->| read replicas|   stateful: scale by
        +---------+  +-----------+  +--------------+   replication + partitioning
                          |
                     (shard by key when one primary's writes or disk run out)
```

## Mechanics

**Find the bottleneck first.** For each tier, ask which of CPU, memory, disk I/O, network, or locks/connections hits 100% first. Tools: `top`/`pidstat` (CPU), `vmstat`/`iostat` (I/O wait), `ss -s` (sockets), `pg_stat_activity` (DB connections and lock waits). Scaling the wrong tier gives zero gain.

**Vertical scaling.** Cloud VMs reach hundreds of vCPUs and terabytes of RAM, so one Postgres box can carry a surprisingly large OLTP load. Limits: price grows faster than linearly at the top end, resizing needs a restart or failover, and the box stays a single point of failure.

**Statelessness.** A stateless service keeps nothing in process memory that a later request needs: no in-memory sessions, no local file uploads, no local caches that must be consistent. With that, any instance can serve any request, so the LB can add or remove instances and spread traffic freely. Typical moves: sessions go to Redis or a signed cookie/JWT, uploads go to object storage, and scheduled jobs go to a single-owner scheduler or a lease.

**Load balancer choice changes failure behaviour.** L4 (TCP) balancers are fast and protocol-agnostic but cannot route by path or retry at the HTTP level. L7 (HTTP) balancers can route by path, end TLS, and retry idempotent requests, but they add a hop and can retry a request into a second side effect. Health checks decide how fast a dead instance leaves rotation; too shallow (only "process is up") keeps serving errors, too deep (checks the DB) takes every instance out together when the DB has a hiccup.

**Scaling the data tier.**
- *Read replicas* scale reads. The cost is replication lag, so read-your-writes needs routing to the primary or session stickiness.
- *Caching* takes load off the DB for hot reads. The cost is invalidation and stampedes.
- *Connection pooling* (PgBouncer) matters early: each Postgres connection is a dedicated backend process with its own memory (a few MB when idle, plus `work_mem` for every sort or hash a query runs), and `max_connections` defaults to 100. Thousands of app connections exhaust the server before CPU does.
- *Partitioning/sharding* scales writes and storage. The cost: cross-shard queries and transactions get hard, and rebalancing is an operation of its own.

**Where adding machines stops helping (Amdahl / Universal Scalability Law).** If 5% of the work is serialised (a global lock, a single hot row, one leader), maximum speedup is 1/0.05 = 20x no matter how many nodes you add. Worse, coordination cost (cross-node chatter) can make throughput *drop* as you add nodes, which is what Gunther's USL models with its coherence term.

**Hot spots.** Even with perfect statelessness, a single hot key (a celebrity profile, a global counter) serialises on one row or one shard. Fixes: shard the counter into N sub-rows and sum on read, batch updates, or cache with request coalescing.

## Trade-offs

| Approach | Ceiling | Complexity | Failure blast radius | Typical trigger |
|---|---|---|---|---|
| Vertical scale-up | Biggest instance | Lowest | Whole service | First response to load |
| Horizontal stateless app | Practically unbounded | Low, needs an LB | One instance | CPU-bound app tier |
| Read replicas | Read QPS × replicas | Medium (lag) | Stale reads | Read-heavy DB load |
| Cache | Very high reads | Medium-high (invalidation) | Stampede on miss | Hot, repeated reads |
| Sharding | Writes and storage | High | One shard | Primary write or disk limit |
| Queue + async workers | Smooths peaks | Medium | Backlog growth | Bursty, deferrable work |

## Failure modes in production

- **Symptom:** p99 climbs while CPU sits at 30% on every app node. **Cause:** all requests serialise on one hot row lock (`UPDATE counters SET n=n+1 WHERE id=1`). **Fix:** spread the counter across N rows, or batch increments in memory and flush periodically.
- **Symptom:** adding app instances made things *slower*. **Cause:** each instance opens a pool of 50 DB connections; Postgres ran out of connection slots and memory. **Fix:** PgBouncer in transaction mode; size pools from the DB's capacity down, not from the app up.
- **Symptom:** users get logged out randomly after a scale-out. **Cause:** in-memory sessions with no sticky routing. **Fix:** externalise sessions (Redis) or use stateless signed tokens.
- **Symptom:** a DB blip removes all instances from the LB, causing a full outage. **Cause:** the readiness check queries the DB. **Fix:** liveness checks only the process; readiness checks only what this instance can fix; degrade instead of failing over everything.
- **Symptom:** a cron job ran 12 times. **Cause:** scheduler code was in the web app and now there are 12 replicas. **Fix:** a lease/leader election, or a dedicated scheduler.

## Worked interview answer

*Prompt: "Our API is slowing down as traffic grows. How do you scale it?"*

"First I'd measure which resource saturates, because scaling the wrong tier does nothing. I'd look at app CPU and memory, DB CPU, I/O wait, connection count and lock waits, plus the latency breakdown per dependency from tracing.

If the app tier is CPU-bound, I make sure it's stateless: sessions in Redis or signed tokens, uploads in object storage, no in-process state that must be consistent. Then I scale out behind an L7 load balancer with a readiness check that doesn't depend on shared dependencies, so a DB blip doesn't drain every instance.

If the database is the bottleneck, I go in order of cost. Fix the queries and indexes. Add connection pooling. Scale up the box, which is underrated and buys a lot. Add read replicas for read traffic, routing read-your-writes paths to the primary. Add a cache for hot reads, with request coalescing so expiry doesn't stampede the DB. Only when one primary's write throughput or disk is the limit do I shard, choosing a key that keeps most transactions on one shard.

Throughout, I watch for serialisation points like a hot row, a global lock or a single leader, because those cap the speedup no matter how many machines I add. That's Amdahl's law in practice."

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

## Further reading

- Kleppmann, *DDIA*, chapter 1 ("Scalability") and chapter 6 ("Partitioning").
- Neil Gunther, "Universal Scalability Law" (Guerrilla Capacity Planning).
- PgBouncer documentation, pool modes: https://www.pgbouncer.org/config.html
- AWS Builders' Library, "Implementing health checks".
