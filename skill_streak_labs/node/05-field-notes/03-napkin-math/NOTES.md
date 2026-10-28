# Napkin Math for Capacity

_Field Note · Fundamentals, Interview · ~10 min_

## Mental model

Estimation is how you turn "big" into a number you can design against. You only need about four numbers (peak QPS, storage, bandwidth, working-set size), each correct to within a factor of 2-3. The value is in the decision each number forces: "fits on one box", "needs sharding", "cache fits in RAM", "needs a CDN". If a number doesn't change a decision, don't compute it.

```
 users ──> actions/user/day ──> requests/day ──÷10^5──> avg QPS ──×peak factor──> peak QPS
                                     │                                               │
                                     └──× object size × retention──> storage         │
                                                                                     v
                         peak QPS × response size ──> bandwidth      decision: 1 box? N shards? cache?
                         hot fraction × storage   ──> cache size
```

## Mechanics

**Anchors to memorise.**
- 1 day = 86,400 s; round to 10^5. 1 month ≈ 2.5M s. 1 year ≈ 3×10^7 s.
- 1M requests/day ≈ 12 QPS. 100M/day ≈ 1,200 QPS. 1B/day ≈ 12k QPS.
- Powers of two: 2^10 ≈ 10^3 (KB), 2^20 ≈ 10^6 (MB), 2^30 ≈ 10^9 (GB), 2^40 ≈ 10^12 (TB).
- Latency orders of magnitude (approximate, from Dean/Norvig "numbers everyone should know", refreshed for modern hardware): L1 cache about 1 ns; main memory about 100 ns; reading 1 MB sequentially from memory a few tens of µs; SSD random read tens to 100 µs; round trip inside one datacenter about 0.5 ms; cross-continent round trip about 70-150 ms. Only the orders of magnitude are load-bearing; the exact figures move with hardware generations.

**Capacity rules of thumb (one modern node, order of magnitude; measure your own hardware before committing to a number).**
- Postgres single primary: low thousands to tens of thousands of simple write transactions/s, much more for indexed point reads. `pgbench` measures yours in a minute (see the lab).
- Redis single instance: about 100k simple GET/SET ops/s without pipelining (command execution is single-threaded), several times more with pipelining. `redis-benchmark` measures yours.
- Kafka: hundreds of MB/s per broker for sequential append workloads; disk and network bandwidth are the limit, not CPU.
- A stateless Go/Java HTTP service: thousands to tens of thousands of light requests/s per core. A Node process runs JavaScript on one core, so a light JSON endpoint lands in the low thousands to ~10-20k req/s per process (measure yours with `autocannon`); scale with one process per core (`node:cluster`, PM2, or one container per core).

**The procedure (5 lines on the whiteboard).**
1. Traffic: DAU × actions per user → requests/day → average QPS; × peak factor (2-3x for consumer diurnal traffic, 10x+ for flash events) → peak QPS. Split reads and writes.
2. Storage: writes/day × bytes per record × retention × replication factor (3) × index overhead (1.3-2x).
3. Bandwidth: peak QPS × response bytes, for both ingress and egress.
4. Cache: apply the 80/20 rule. Cache the hot 20% of the daily read set, or size from the working set (distinct keys read per hour × value size).
5. Machines: peak load ÷ per-node capacity, then × 1.5-2 headroom, and N+1 for failure.

**Worked example: URL shortener.** 100M new links/month, 10:1 read:write.
- Writes: 100M / 2.5M s ≈ 40/s average, peak about 100/s. Trivial for one DB.
- Reads: 400/s average, peak about 2-4k/s. One cache node handles that easily.
- Storage: 100M × 500 B ≈ 50 GB/month → 6 TB over 10 years before replication. Needs partitioning eventually, or a KV store.
- Cache: 20% of the daily distinct reads × 500 B is a few GB. Fits in RAM on one node.
- Decision: the hard part is storage growth and the ID space, not QPS.

**Sanity checks.** Compare your answer to known systems ("that's 10x Twitter's write rate, so recheck"). Watch your units (bits vs bytes, GB vs GiB). Say your assumptions out loud so the interviewer can correct them.

## Trade-offs

| Approach | Speed | Accuracy | Use when |
|---|---|---|---|
| Round-number mental math | Seconds | ±3x | Interview, early design |
| Spreadsheet model | Hours | ±30% | Capacity planning, budget |
| Load test of the real system | Days | ±10% | Before launch, after major changes |
| Production telemetry extrapolation | Ongoing | Best | Growth forecasting |

## Failure modes in production

- **Symptom:** capacity is fine on average, but the service melts at 9 a.m. or at a sale. **Cause:** sized for average, not peak. **Fix:** always apply a peak factor and keep headroom; load-test at peak × 1.5.
- **Symptom:** disk fills 3x faster than planned. **Cause:** forgot replication factor, indexes, WAL/retention, and backups. **Fix:** multiply raw bytes by RF × index factor and include the log retention window.
- **Symptom:** the cache hit ratio is 40%, not 90%. **Cause:** assumed an 80/20 distribution; real access was long-tail (flat). **Fix:** measure key frequency (sample logs) before sizing; consider caching only the head.
- **Symptom:** bandwidth bill shock. **Cause:** estimated QPS but not payload size (images or large JSON). **Fix:** compute egress = QPS × size; put large static objects behind a CDN.
- **Symptom:** the "one Postgres box" plan fails at 3k writes/s. **Cause:** the rule of thumb ignored fsync per commit and big indexes. **Fix:** benchmark your own schema with pgbench before committing to a number.

## Worked interview answer

*Prompt: "Estimate the scale for a photo-sharing app with 50M daily active users."*

"I'll state assumptions and round. Each user views about 50 photos a day and uploads 0.2. Views: 50M × 50 = 2.5B per day; dividing by 10^5 seconds gives about 25k views/s average. With a 3x peak that's about 75k/s, so reads are the heavy side.

Uploads: 50M × 0.2 = 10M per day, about 100/s average and 300/s peak. Easy for the write path.

Storage: say 2 MB per original plus 300 KB of thumbnails, so about 2.3 MB × 10M ≈ 23 TB per day. Over a year that's about 8 PB before replication. That decides it: blobs go to object storage, not the database. Metadata is about 1 KB × 10M = 10 GB/day, about 4 TB/year, which fits a sharded relational store or a wide-column store.

Bandwidth: if a view mostly serves a 300 KB thumbnail, 75k/s × 300 KB ≈ 22 GB/s peak egress. That forces a CDN; origin can't serve that.

Cache: size it by distinct hot photos, not by views. If most views go to recent photos, say the last two days of uploads, that's 20M photos × 1 KB ≈ 20 GB of metadata. That fits in a small Redis cluster easily.

So the design decisions are a CDN plus object storage for bytes, a sharded metadata store, and a cache for hot metadata. QPS on the write path is not the problem."

## Hands-on lab

```bash
docker run -d --name pgbench -e POSTGRES_PASSWORD=x -p 5434:5432 postgres:18
export PGPASSWORD=x
pgbench -h localhost -p 5434 -U postgres -i -s 50 postgres          # ~5M rows in pgbench_accounts
pgbench -h localhost -p 5434 -U postgres -c 20 -j 4 -T 30 postgres   # TPC-B-like read/write mix
pgbench -h localhost -p 5434 -U postgres -c 20 -j 4 -T 30 -S postgres  # select-only
```

Expected: the read/write run reports TPS in the low thousands on a laptop. The `-S` select-only run is roughly 5-20x higher. Write your estimate *before* running, then compare. Also run `redis-benchmark -q -n 200000 -t set,get` against a docker Redis and note GET/SET ops/s.

Then for each problem in `03-blueprints/`, write the five lines (traffic, storage, bandwidth, cache, machines) in under 5 minutes.

## Node.js angle

- Measure per-process throughput with `autocannon` on your own endpoint; for planning, a light JSON endpoint in one Node process is low thousands to ~10-20k req/s, and every synchronous millisecond per request caps a process at 1,000 req/s.
- Memory: JS objects are heavy (tens of bytes of overhead each) and V8's heap limit is set by `--max-old-space-size`; keep the container limit above heap + buffers + native memory, or the kernel OOM-kills you before V8 reports anything.
- The libuv threadpool (4 threads by default, `UV_THREADPOOL_SIZE`) runs `fs`, `dns.lookup`, `crypto.pbkdf2`/`scrypt` and `zlib`; 4 concurrent password hashes per process is an easy-to-miss throughput ceiling.
- Idle connections cost tens of KB each (the networking lab measured ~28-46 KB with both ends in one process): 100k WebSockets ≈ a few GB across the fleet.

## Further reading

- Jeff Dean, "Designs, Lessons and Advice from Building Large Distributed Systems" (LADIS 2009), latency numbers slide.
- Colin Scott, "Latency numbers every programmer should know" (interactive, by year).
- PostgreSQL docs, pgbench: https://www.postgresql.org/docs/current/pgbench.html
- Kleppmann, *DDIA*, chapter 1 ("Describing load" and "Describing performance").
