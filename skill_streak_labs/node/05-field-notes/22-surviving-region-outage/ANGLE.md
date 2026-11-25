# Surviving a Region Outage: Node.js angle

Shared notes: [NOTES.md](NOTES.md)

## Hands-on lab

Primary plus an async streaming replica on the official `postgres:18` image. The replica clones the primary with `pg_basebackup -R`, which writes `standby.signal` and `primary_conninfo` for you.

`primary-init.sh` (runs once, when the primary's data directory is first created):

```bash
#!/bin/bash
set -e
psql -v ON_ERROR_STOP=1 -U postgres <<'SQL'
CREATE ROLE repl WITH REPLICATION LOGIN PASSWORD 'repl';
CREATE TABLE beats(id bigint PRIMARY KEY, at timestamptz NOT NULL DEFAULT now());
SQL
echo "host replication repl all scram-sha-256" >> "$PGDATA/pg_hba.conf"
```

`docker-compose.yml`:

```yaml
services:
  pg-primary:
    image: postgres:18
    environment:
      POSTGRES_PASSWORD: pw
    volumes:
      - ./primary-init.sh:/docker-entrypoint-initdb.d/primary-init.sh:ro
    ports: ["5436:5432"]
  pg-replica:
    image: postgres:18
    depends_on: [pg-primary]
    user: postgres
    environment:
      PGPASSWORD: repl
    entrypoint: ["bash", "-c"]
    command:
      - |
        until pg_basebackup -h pg-primary -U repl -D /var/lib/postgresql/18/docker -R -X stream; do
          rm -rf /var/lib/postgresql/18/docker/*; sleep 1
        done
        chmod 700 /var/lib/postgresql/18/docker
        exec postgres -D /var/lib/postgresql/18/docker
    ports: ["5437:5432"]
```

Check replication: `docker compose exec pg-primary psql -U postgres -c "SELECT client_addr, state, replay_lag FROM pg_stat_replication"` shows one `streaming` row.

Steps:
1. Add 80 ms delay on the replica to simulate cross-region. The postgres image has no `tc`, so run it from a sidecar that shares the replica's network namespace:

```bash
docker run --rm --cap-add NET_ADMIN --network container:$(docker compose ps -q pg-replica) \
  nicolaka/netshoot tc qdisc add dev eth0 root netem delay 80ms
```

2. Writer (Node, `pg`):
   - Loop `INSERT INTO beats(id, at) VALUES ($1, now())` against the primary as fast as possible.
   - Print the last acknowledged id every 100 ms.
3. Disaster:
   - `docker compose kill -s KILL pg-primary`, and note the last acked id.
   - `docker compose exec pg-replica psql -U postgres -c "SELECT pg_promote()"`.
   - Point the writer at 5437. Measure kill → first successful write: that's your RTO.
   - `SELECT max(id) FROM beats` on the new primary. last_acked − max = rows lost: that's your RPO in rows. Convert to time via `at`.
4. Restore drill: `pg_dump -Fc` the new primary, `pg_restore` into a fresh container, and time it. Then scale the table 10× and time it again to see how RTO grows.

Expected: some lost rows with 80 ms delay under heavy writes, and fewer without delay. Record the actual numbers.

## Node.js angle

- node-postgres connects to one host; it does not implement libpq's multi-host connection strings or `target_session_attrs`. Fail over through an endpoint that moves (DNS name, cluster endpoint, proxy) and reconnect on errors.
- After a failover `pg.Pool` still holds dead clients. Handle `pool.on('error')`, set `connectionTimeoutMillis` and `idleTimeoutMillis`, and treat `ECONNRESET` / admin-shutdown errors as retryable for idempotent work.
- Retries across a failover must carry idempotency keys; the lost-ack window is exactly when a client resends a write that may already have committed.
- Read-your-writes across regions: after a write, pin that user's reads to the primary for a few seconds (cookie or session flag) instead of reading a lagging replica.
