# Growing a Service: Up, Then Out

Full notes: [NOTES.md](NOTES.md)

_Field Note · Fundamentals, Infrastructure · ~10 min_

## What it covers
Scale vertically first, then horizontally; what stateless services give you; how load balancer choice affects failure behaviour; when adding machines stops helping.

## Core ideas to own
- Vertical scaling is simple and often enough; its limits are hardware ceiling, cost curve and a single failure domain.
- Horizontal scaling needs stateless app servers: session, cache and files move to shared stores.
- The bottleneck moves: app tier, then DB connections, then DB writes, then a hot key.
- Amdahl's law: the serial part (a shared lock, a single writer, one hot row) caps speedup.
- Coordination cost (locks, consensus, cross-shard queries) grows with node count.
- L4 vs L7 load balancing changes what "unhealthy" means and whether retries happen.
- Read replicas scale reads, not writes; sharding scales writes but costs cross-shard queries.

## Classic traps interviewers probe
- "Just add more servers" when the DB is the bottleneck.
- Sticky sessions hiding statefulness, so a node loss logs users out.
- Forgetting connection pool exhaustion when app instances multiply (N instances x pool size > DB max_connections).
- Autoscaling on CPU when the service is I/O bound.

## How to test your understanding here
1. Self-quiz:
   1. What does statelessness buy you operationally?
   2. Why can adding app servers make the system slower?
   3. Give two signs you have hit the DB write ceiling.
   4. What's the first thing to try before sharding a database?
   5. How does Amdahl's law apply to a single global counter row?
   <details><summary>Answers</summary>

   1. Any instance can serve any request: free scale-out, rolling deploys, instance loss is cheap.
   2. More connections and lock contention on the shared DB; more cache misses if caches are local.
   3. Rising commit latency / WAL write wait, replica lag, lock waits on hot rows, CPU/IO saturation on primary only.
   4. Indexes, query fixes, caching, read replicas, vertical scale, archiving old data.
   5. Every request serialises on that row; throughput caps at one row's lock rate no matter how many app nodes.
   </details>
2. Hands-on: `node lab/hot-row-sim.ts` (in-process simulation, runs now: one row stays at ~440 ops/s while p99 goes 24 → 231 ms), then a tiny Node `http` server (`pg`) that does `UPDATE counters SET n=n+1 WHERE id=1` on docker Postgres. Load with `hey -c 10` then `-c 100`. Expected: throughput plateaus and p99 explodes as concurrency rises (row lock serialisation). Then shard the counter into 16 rows (random pick, sum on read) and re-run: throughput climbs.

## Links to practice items
- Spread posts across three database nodes (code review)
- Vanishing Clicks (bug hunt)
- The Validator Slows Down at Peak (bug hunt)
