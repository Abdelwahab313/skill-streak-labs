# Napkin Math for Capacity: Node.js angle

Shared notes: [NOTES.md](NOTES.md)

## Notes on the shared text

- "Single-threaded runtimes" means Node: a light JSON endpoint lands in the low thousands to ~10-20k req/s per process (measure yours with `autocannon`); scale with one process per core (`node:cluster`, PM2, or one container per core).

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
