# Napkin Math for Capacity: Go angle

Shared notes: [NOTES.md](NOTES.md)

## Notes on the shared text

- "A stateless HTTP service on a compiled, multi-threaded runtime" is Go (or Java): thousands to tens of thousands of light requests/s per core.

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
