# Log Before You Write: WAL and Crash Safety: Node.js angle

Shared notes: [NOTES.md](NOTES.md)

## Notes on the shared text

- fsync in Node: `await fh.sync()` (or `fs.fsyncSync`) on the file plus an fsync of the parent directory (`(await fs.promises.open(dir, 'r')).sync()`).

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

2. Acked-but-lost window. Node script (node-postgres, `pg`) that loops `await client.query('INSERT INTO acks(id) VALUES ($1)', [i])` and prints the last id whose promise resolved. While it runs: `docker kill -s KILL wal-pg`, then `docker start wal-pg` and `SELECT max(id) FROM acks`.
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

4. The cost of the flush without Docker: `node lab/fsync-cost.ts [appends]` appends 100-byte records with no fsync, `fsyncSync` after every append, and one `fsyncSync` per 50 appends (group commit).

Measured (Node 22.22.3, macOS, 2026-10-27, Apple SSD):

```
no-fsync         2000 appends in      2.6 ms ->    771481 appends/s
fsync-each       2000 appends in   7746.7 ms ->       258 appends/s
group-commit-50  2000 appends in    163.5 ms ->     12233 appends/s
```

Group commit buys ~47x here for a ~50-record durability batch. On Linux, run it under `strace -f -e fsync,fdatasync` to see each flush.

## Node.js angle

- `fs.writeFile` / `appendFile` resolve once the bytes are in the OS page cache, not on disk. Durability needs an explicit flush: `filehandle.sync()`, `fs.fsync`, or `fsyncSync`.
- The lab measured 258 fsynced appends/s versus 771k/s unflushed (Node 22.22.3, macOS, 2026-10-27). On macOS libuv implements fsync as `fcntl(fd, F_FULLFSYNC)` (falling back to `F_BARRIERFSYNC`, then plain `fsync`), which also flushes the drive's write cache; that is why it is this slow. Linux `fsync` numbers on a datacenter NVMe with power-loss protection are much higher.
- Crash-safe file replace: write a temp file, fsync it, `rename` over the target, then fsync the directory. `fs.rename` is atomic on one POSIX filesystem but does not persist the directory entry by itself.
- In a Node service, the durable ack is the `COMMIT` promise resolving. For non-critical writes, `SET LOCAL synchronous_commit = off` inside that transaction trades a small loss window for lower commit latency.

## How to test your understanding here

2. Hands-on: docker Postgres; run `pgbench -c 8 -T 30` with `synchronous_commit=on` vs `off` and compare TPS. Then a Node loop (node-postgres) that inserts and logs the last acked id, while you `docker kill -s KILL` the container. With `off`: after restart, the last few acked ids may be missing. With `on`: none missing. Also run `node lab/fsync-cost.ts` to time appends with and without `fsyncSync` (under `strace -f -e fsync,fdatasync` in a Linux VM to watch the flushes).
