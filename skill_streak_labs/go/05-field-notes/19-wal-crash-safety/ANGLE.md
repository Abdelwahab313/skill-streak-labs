# Log Before You Write: WAL and Crash Safety: Go angle

Shared notes: [NOTES.md](NOTES.md)

## Notes on the shared text

- fsync in Go: `f.Sync()` on the file plus `Sync()` on the opened parent directory.

## Hands-on lab

1. TPS cost of the flush:

```bash
docker run -d --name wal-pg -e POSTGRES_PASSWORD=pw -p 5434:5432 postgres:18
docker exec wal-pg pgbench -U postgres -i -s 10 postgres
docker exec wal-pg pgbench -U postgres -c 8 -j 4 -T 30 postgres            # note tps
docker exec wal-pg psql -U postgres -c "ALTER SYSTEM SET synchronous_commit=off" -c "SELECT pg_reload_conf()"
docker exec wal-pg pgbench -U postgres -c 8 -j 4 -T 30 postgres            # expect higher tps
```

Inside Docker on a Mac the disk is virtualised, so the gap may be smaller than on bare metal. Record what you see.

2. Acked-but-lost window. Go program that loops `INSERT INTO acks(id) VALUES ($1)` and prints the last id whose `Exec` returned nil. While it runs: `docker kill -s KILL wal-pg`, then `docker start wal-pg` and `SELECT max(id) FROM acks`.
   - `synchronous_commit=on`: max(id) ≥ last printed id.
   - `off`: max(id) may be below the last printed id. Killing the container may not lose page cache the way a power cut would, so a zero gap is possible; repeat a few times.

3. Watch WAL grow behind a stuck slot:

```sql
SELECT pg_create_logical_replication_slot('stuck', 'test_decoding');  -- needs wal_level=logical
-- run pgbench for a minute, then:
SELECT slot_name, pg_size_pretty(pg_wal_lsn_diff(pg_current_wal_lsn(), restart_lsn)) FROM pg_replication_slots;
SELECT pg_drop_replication_slot('stuck');
```

Start the container with `-c wal_level=logical` appended to `docker run ... postgres:18` for step 3.

## How to test your understanding here

2. Hands-on: docker Postgres; run `pgbench -c 8 -T 30` with `synchronous_commit=on` vs `off` and compare TPS. Then a Go loop that inserts and logs the last acked id, while you `docker kill -s KILL` the container. With `off`: after restart, the last few acked ids may be missing. With `on`: none missing. Also `strace -f -e fsync,fdatasync` (Linux VM) on a tiny Go file writer with and without `f.Sync()`.
