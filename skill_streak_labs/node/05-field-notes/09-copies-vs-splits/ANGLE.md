# Copies vs Splits: Replication and Partitioning: Node.js angle

Shared notes: [NOTES.md](NOTES.md)

## Hands-on lab

A primary and a streaming replica from the official `postgres` image. The primary only needs a replication role and a `pg_hba.conf` line (`wal_level=replica`, `max_wal_senders` and `hot_standby` are already the defaults); the replica clones it with `pg_basebackup -R`, which also writes `primary_conninfo` and `standby.signal`.

`init-primary.sh`:

```bash
#!/bin/bash
set -e
psql -v ON_ERROR_STOP=1 -U postgres -c "CREATE ROLE repl WITH REPLICATION LOGIN PASSWORD 'repl';"
echo "host replication repl all scram-sha-256" >> "$PGDATA/pg_hba.conf"
```

`docker-compose.yml`:

```yaml
services:
  primary:
    image: postgres:18
    environment: { POSTGRES_PASSWORD: x }
    volumes: ["./init-primary.sh:/docker-entrypoint-initdb.d/init-primary.sh:ro"]
    ports: ["5440:5432"]
    healthcheck:   # TCP check: the init-time server listens only on the socket
      test: ["CMD", "pg_isready", "-h", "127.0.0.1", "-U", "postgres"]
      interval: 1s
      retries: 60
  replica:
    image: postgres:18
    depends_on: { primary: { condition: service_healthy } }
    user: postgres
    environment: { PGPASSWORD: repl }
    entrypoint: ["bash", "-c"]
    command:
      - |
        set -e
        pg_basebackup -h primary -U repl -D /var/lib/postgresql/18/docker -R -X stream
        exec postgres -D /var/lib/postgresql/18/docker
    ports: ["5441:5432"]
```

```bash
chmod +x init-primary.sh && docker compose up -d
export PGPASSWORD=x
p() { psql -h localhost -U postgres -qtA "$@"; }   # -q drops the "INSERT 0 1" tag that would corrupt $id
p -p 5440 -c "CREATE TABLE t(id serial primary key, v text);"
p -p 5440 -c "SELECT application_name, state, sync_state FROM pg_stat_replication;"   # walreceiver|streaming|async
# write on the primary, immediately read on the replica; count misses
for i in $(seq 1 300); do
  id=$(p -p 5440 -c "INSERT INTO t(v) VALUES ('x') RETURNING id")
  p -p 5441 -c "SELECT count(*) FROM t WHERE id=$id"; done | grep -c '^0$'
# widen the lag: bulk insert in the background, then repeat the loop and watch the lag
p -p 5440 -c "INSERT INTO t(v) SELECT md5(g::text) FROM generate_series(1,3000000) g;" &
p -p 5440 -c "SELECT replay_lag, pg_wal_lsn_diff(pg_current_wal_lsn(), replay_lsn) AS bytes_behind FROM pg_stat_replication;"
```

Expected (measured 2026-10-28 with two local PostgreSQL instances set up by the same `pg_basebackup -R` steps): 0 of 300 reads missed at idle, because starting a separate `psql` process takes longer than the lag; 18 of 100 missed during the 3M-row bulk insert, with `replay_lag` at 50-80 ms and 5-14 MB of WAL not yet replayed.

## Node.js angle

- Keep two pools, `primary` and `replica`, and route by intent; for read-your-writes, pin a user's reads to the primary for a few seconds after they write (flag in the session or `AsyncLocalStorage`).
- Measure lag before trusting a replica: `SELECT now() - pg_last_xact_replay_timestamp()` on the replica, exported as a metric.
- Application-level sharding = a routing function plus one pool per shard; the connection math multiplies (shards × processes × pool `max`).
- ORMs hide routing: before relying on replica routing in Prisma, TypeORM or Drizzle, turn on query logging and confirm where reads go inside a transaction and right after a write; a read routed to a replica inside a transaction breaks read-your-writes.
