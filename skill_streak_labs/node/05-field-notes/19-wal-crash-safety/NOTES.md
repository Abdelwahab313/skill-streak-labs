# Log Before You Write: WAL and Crash Safety
_Field Note · Databases, Fundamentals · ~25 min_

## Mental model

A database wants two things that conflict: commits should be durable the instant they're acknowledged, and changes to data pages should be written lazily because those writes are random and large. The write-ahead log resolves this. Every change is first described in a small record appended to a sequential log, and the log is forced to stable storage before the commit is acknowledged. The data pages can then be written whenever convenient, because after a crash the log holds enough information to redo anything that didn't reach the pages. Durability is a property of the log flush, not of the data files.

```
 client  COMMIT
   |
   v
 [ backend ] --append--> [ WAL buffer ] --write+fsync--> [ pg_wal/ segment ]  <- commit is durable HERE
   |                                                            |
   | modify page in memory                                      | stream / archive
   v                                                            v
 [ shared buffers: dirty pages ] --checkpoint (lazy)--> [ data files ]   [ replica / PITR / CDC ]

 crash -> start from last checkpoint's REDO point -> replay WAL -> consistent state
```

## Mechanics

1. **The WAL rule.** A data page may not be written to disk before the WAL records describing its changes are on disk, and a commit isn't acknowledged until its commit record is on disk.
2. **Commit path in Postgres (default `synchronous_commit = on`).** The backend appends records to the in-memory WAL buffer, writes the commit record, then `fsync`/`fdatasync`s the WAL up to that point and only then replies. Data pages stay dirty in shared buffers.
3. **Group commit.** Many sessions committing at once share one flush: whoever flushes writes everything buffered so far. Throughput then scales with concurrency even though each flush costs a full device sync. `commit_delay` (default 0, verified: postgresql.org runtime-config-wal, 2026-10-27) can add a small wait to batch more.
4. **`write()` is not durable.** `write()` copies into the OS page cache; a power loss loses it. Only `fsync`/`fdatasync` (or `O_DSYNC`) asks the device to persist. Drives with volatile write caches that lie about flushes break this guarantee, which is why enterprise SSDs have power-loss protection.
5. **Checkpoints.** Periodically, all dirty pages are flushed and a checkpoint record marks the redo start point. Defaults: `checkpoint_timeout = 5min` and `max_wal_size = 1GB` (verified, same page). Checkpoints bound recovery time and how much WAL must be kept; they do not make commits durable.
6. **Torn pages and full-page writes.** An 8 kB page write can be half-completed by a crash. With `full_page_writes = on` (default, verified), the first change to a page after each checkpoint logs the whole page image, so recovery can restore it before replaying deltas. This is why WAL volume spikes right after a checkpoint.
7. **Recovery.** On startup, Postgres reads the last checkpoint, then replays (redo) every WAL record after it. MVCC means uncommitted transactions' tuples are simply invisible; there is no undo pass. ARIES-style engines (InnoDB, SQL Server) do redo then undo of loser transactions.
8. **`synchronous_commit = off`.** The commit returns before the WAL flush. Postgres docs say the maximum delay before the transaction is safe is three times `wal_writer_delay` (default 200 ms), so roughly 600 ms of acknowledged commits can be lost on crash. The docs also say this creates no risk of inconsistency: the state is as if those transactions had aborted cleanly (verified, same page). It can be set per transaction, e.g. for analytics events but not for payments.
9. **`fsync = off`** is a different thing: it can corrupt the cluster on crash. Never in production.
10. **Same idea elsewhere.**
    - Kafka: the partition log is the data. Durability comes from replication (`acks=all`, `min.insync.replicas`), not per-message fsync.
    - Redis AOF: `appendfsync always` (fsync per write batch; very slow, very safe), `everysec` (default; may lose ~1 s), `no` (OS decides; Linux typically ~30 s) (verified: redis.io persistence docs, 2026-10-27).
    - LSM engines (RocksDB, Cassandra): commit log first, then memtable, flushed to SSTables.
11. **WAL as a product.** Streaming replication ships WAL to replicas. PITR = base backup + archived WAL replayed to a timestamp. Logical decoding (CDC, Debezium) turns WAL into row change events.

## Trade-offs

| Setting | Commit latency | Loss on crash | Corruption risk | Use for |
|---|---|---|---|---|
| `synchronous_commit = on` (local flush) | 1 device sync (shared via group commit) | None | None | Default, money |
| `synchronous_commit = off` | No sync wait | Up to ~3 × `wal_writer_delay` | None | Telemetry, idempotent bulk loads |
| `remote_write` / `on` with sync standby | + network RTT | None even if primary dies (standby has it) | None | HA with zero RPO in-region |
| `remote_apply` | + RTT + replay | None, and readable on standby | None | Read-your-writes on replicas |
| `fsync = off` | Fastest | Anything | **Yes** | Throwaway test DBs only |
| Redis `appendfsync everysec` | Low | ~1 s | Low | Cache / counters |

## Failure modes in production

- **Commit latency spikes every few minutes** → checkpoint storms flushing many dirty pages and full-page images → raise `max_wal_size`, spread with `checkpoint_completion_target`, faster disk.
- **Disk fills with `pg_wal`** → inactive replication slot (CDC connector down) or failing `archive_command` retains WAL; `max_slot_wal_keep_size` defaults to -1 (unlimited) (verified: postgresql.org runtime-config-replication, 2026-10-27) → alert on slot lag, set a cap, fix the archiver.
- **"We lost acknowledged writes after failover"** → async replica promoted; it didn't have the last WAL → synchronous standby for zero RPO, or document the RPO.
- **Data lost after a host crash despite "successful" writes in our own file-based store** → code used `write()` without `fsync`, or didn't fsync the directory after `rename` → `await fh.sync()` (or `fs.fsyncSync`) on the file plus an fsync of the parent directory (`(await fs.promises.open(dir, 'r')).sync()`).
- **Replica lag grows during bulk updates** → WAL volume (full-page writes, index updates) exceeds replay speed → batch updates, avoid updating indexed columns, check HOT ratio.

## Worked interview answer

*"What does it mean for a commit to be durable, and how does Postgres make it cheap?"*

"Durable means once the client sees success, a crash a millisecond later can't lose the transaction. Writing every modified data page to disk on commit would make that true, but those writes are random and 8 kB each.

Postgres instead appends a compact description of each change to the write-ahead log. On commit it flushes the log up to the commit record with fsync and only then replies. That's one sequential write, and with group commit one flush covers many concurrent transactions. The data pages stay dirty in memory and get written at checkpoints.

After a crash, recovery starts at the last checkpoint and replays the log. Anything that committed is redone; uncommitted tuples are invisible under MVCC.

Two knobs matter. `synchronous_commit = off` drops the flush wait. You can lose roughly the last half second of acknowledged commits, but the database stays consistent, so I'd use it per transaction for low-value writes. `fsync = off` is different: it can corrupt the database and is never acceptable.

The log also does more than recovery. It drives replication, point-in-time recovery and CDC, which is why a stuck replication slot can fill the disk."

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

## Further reading

- PostgreSQL docs, "Reliability and the Write-Ahead Log": https://www.postgresql.org/docs/current/wal.html
- PostgreSQL docs, WAL configuration: https://www.postgresql.org/docs/current/runtime-config-wal.html
- Mohan et al., "ARIES: A Transaction Recovery Method..." (1992)
- Redis docs, Persistence: https://redis.io/docs/latest/operate/oss_and_stack/management/persistence/
- Pillai et al., "All File Systems Are Not Created Equal" (OSDI 2014) on fsync/rename pitfalls
