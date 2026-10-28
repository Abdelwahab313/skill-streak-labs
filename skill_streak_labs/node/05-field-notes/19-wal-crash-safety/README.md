# Log Before You Write: WAL and Crash Safety

Full notes: [NOTES.md](NOTES.md)

_Field Note · Databases, Fundamentals · ~25 min_

## What it covers
"The write returned success" and "the write survives a crash a millisecond later" are different claims. The WAL makes the second true without syncing every data page on every write.

## Core ideas to own
- Rule: log record describing a change is flushed to stable storage before the data page is written and before commit is acknowledged.
- Sequential WAL append + fsync is cheap; data pages are flushed lazily at checkpoints.
- Crash recovery: replay WAL from the last checkpoint (redo); uncommitted changes are invisible (Postgres MVCC) or undone (ARIES undo).
- `write()` puts data in the OS page cache; only `fsync`/`fdatasync` makes it durable. Disks with volatile write caches can still lie.
- Group commit batches fsyncs from many transactions, improving throughput.
- `synchronous_commit=off` trades a small window of acknowledged-but-lost commits for latency; no corruption.
- WAL also powers replication (ship log to replicas), PITR (base backup + WAL archive), and CDC (logical decoding).
- Same idea elsewhere: Kafka log, Redis AOF (`appendfsync always|everysec|no`), LSM memtable + commit log.

## Classic traps interviewers probe
- Equating "written to file" with durable.
- `fsync=off` in production.
- Thinking checkpoints are what makes commits durable.
- Async replica = backup (deletes replicate too; need PITR).

## How to test your understanding here
1. Self-quiz:
   1. What must be on disk before COMMIT returns?
   2. Why is WAL faster than writing data pages on commit?
   3. What does `synchronous_commit=off` risk?
   4. What do checkpoints bound?
   5. How do Redis `appendfsync` modes differ in data loss?
   <details><summary>Answers</summary>

   1. The WAL records for that transaction, including the commit record.
   2. Sequential appends of small records vs random writes of full pages.
   3. Losing the last few hundred ms of acknowledged commits on crash; DB stays consistent.
   4. Recovery time (how much WAL to replay) and WAL retention.
   5. always: ~no loss, slow; everysec: up to ~1s; no: OS decides, possibly tens of seconds.
   </details>
2. Hands-on: docker Postgres; run `pgbench -c 8 -T 30` with `synchronous_commit=on` vs `off` and compare TPS. Then a Node loop (node-postgres) that inserts and logs the last acked id, while you `docker kill -s KILL` the container. With `off`: after restart, the last few acked ids may be missing. With `on`: none missing. Also run `node lab/fsync-cost.ts` to time appends with and without `fsyncSync` (under `strace -f -e fsync,fdatasync` in a Linux VM to watch the flushes).

## Links to practice items
- Transactions, Isolation and Indexes, Inside Kafka
- Cross-Service Payment Flows: Sagas and Outbox (CDC reads the WAL)
- Surviving a Region Outage
