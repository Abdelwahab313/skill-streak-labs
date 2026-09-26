---
lesson: data-intensive-BR-01-storage-engine-defense
title: "Storage engine choice: defend it"
skill: data-intensive
track: storage-engines
level: BR
status: verified
version-pin: "DDIA 2nd ed. (O'Reilly, March 2026)"
question-count: 10
updated: 2026-09-26
---

## data-intensive-BR-01-storage-engine-defense-q01

```yaml
id: data-intensive-BR-01-storage-engine-defense-q01
format: mcq
difficulty: 4
tags: [lsm-trees, b-trees, insert-heavy]
source: https://www.cs.umb.edu/~poneil/lsmtree.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

An account-activity history table takes 150,000 inserts/s and is indexed by account
id; reads are occasional per-account lookups. You chose an LSM-based store over a
B-tree database. Which argument best defends that against "B-trees are proven"?

### Options

- A) LSM-trees keep each key in exactly one place on disk, so a point lookup
  always costs one read, which beats a B-tree's root-to-leaf descent
- B) LSM-trees never need to rewrite data once it is written to disk, which
  removes the write amplification that a B-tree pays on every page split
- C) A B-tree index updates a random leaf page per insert, about doubling
  its I/O; an LSM-tree batches index changes into sequential merges
- D) B-trees cannot hold more than a few hundred million keys before their
  height makes inserts too slow, while an LSM-tree has no such size limit

### Answer

C

### Why

The LSM-tree paper: a B-tree "will effectively double the I/O cost of the transaction
to maintain an index such as this in real time," while the LSM-tree "defers and
batches index changes, cascading the changes from a memory-based component through
one or more disk components in an efficient manner reminiscent of merge sort." The
same paper names the cost: "indexed finds requiring immediate response will lose I/O
efficiency," so the choice fits because inserts dominate. Recent events still sit in
the memory component and the youngest runs, so a "latest events" read is mostly
served from memory; it is lookups deep into old history that pay the multi-run cost.

### Why not

- A) A key may sit in several runs; reads can touch many (read amplification).
- B) Compaction rewrites data repeatedly; LSM write amplification is real.
- D) B-tree height grows logarithmically; size is not the limit that matters.

### Probe

Product now wants a live "last 20 events" widget on every account page, 50,000
reads/s. What gets worse, and what keeps it tolerable?

## data-intensive-BR-01-storage-engine-defense-q02

```yaml
id: data-intensive-BR-01-storage-engine-defense-q02
format: read-the-output
difficulty: 4
tags: [b-trees, random-keys, full-page-writes]
source: https://www.postgresql.org/docs/17/runtime-config-wal.html
last-verified: 2026-09-26
status: verified
```

### Stem

You insisted on a `bigint` primary key instead of random UUIDv4 for a 1-million-row
PostgreSQL 17 table growing by 100,000 rows per batch. Each batch below ran right
after a checkpoint. Which reading of the output defends your choice?

### Output

```text
uuid|46 MB|5315
bigint|14 MB|4
```

### Options

- A) Random keys touch index pages across the whole B-tree, and the first change
  to each page after a checkpoint logs a full page image: 5,315 versus 4
- B) UUID values are four times wider than `bigint` values, so each index
  entry and each WAL record is four times larger, which explains the gap
- C) The UUID batch took a table lock while it generated its random values,
  which forced PostgreSQL to write its WAL twice for that transaction
- D) The UUID table has more rows than the `bigint` table after the batch,
  so the checkpoint that preceded its batch had more WAL to write out

### Answer

A

### Why

The docs: with `full_page_writes`, "the PostgreSQL server writes the entire content of
each disk page to WAL during the first modification of that page after a checkpoint."
Sequential keys append to the rightmost leaf, dirtying few pages; random keys scatter
across thousands of leaves, each costing a full page image. The measured WAL was 3.3
times larger. What matters is key order, not type: ids that start with a timestamp,
such as time-ordered UUIDs, also land at the right edge and keep the `bigint` profile.

### Why not

- B) A UUID is 16 bytes and a `bigint` 8: twice, not four times, and it cannot
  explain 5,315 full-page images against 4.
- C) `INSERT ... SELECT` takes no table lock that doubles WAL.
- D) Both tables held 1 million rows before each batch.

### Probe

Clients must generate ids offline, so a database sequence is out. How do you keep
the WAL profile of the `bigint` run?

### Verified-output

```text
uuid|46 MB|5315
bigint|14 MB|4
```

docker postgres:17 (PostgreSQL 17.11): `pg_wal_lsn_diff` and `pg_stat_wal.wal_fpi` over 100,000 inserts after `CHECKPOINT`; an earlier run gave 43 MB and 14 MB

## data-intensive-BR-01-storage-engine-defense-q03

```yaml
id: data-intensive-BR-01-storage-engine-defense-q03
format: what-breaks
difficulty: 5
tags: [cassandra, tombstones, queue-anti-pattern]
source: https://cassandra.apache.org/doc/5.0/cassandra/managing/configuration/cass_yaml_file.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A team uses a Cassandra 5.0 table as a job queue: workers read the oldest pending
jobs in one partition, then delete them. At 2,000 jobs/s, reads start failing after
a few hours. What breaks?

### Scenario

```sql
SELECT * FROM jobs WHERE queue = 'email' LIMIT 100;   -- oldest first
DELETE FROM jobs WHERE queue = 'email' AND job_id = ?; -- after each job
```

### Options

- A) The partition exceeds Cassandra's 2 GB partition limit, so writes to it
  are refused and the workers see new jobs failing to insert first
- B) Deletes are applied lazily, so the workers read and run each job many
  times until compaction removes it, which floods downstream systems
- C) The coordinator rejects the reads because the queue partition gets hot,
  and Cassandra throttles any partition that receives more than 1,000 reads/s
- D) Each read scans past the tombstones of every deleted job before the live
  ones; past the failure threshold (default 100,000) the read is aborted

### Answer

D

### Why

A delete in an LSM store writes a tombstone that must outlive `gc_grace_seconds`.
Reading "oldest first" walks every tombstone at the head of the partition. The
cassandra.yaml notes: "With workloads that generate a lot of tombstones, this can
cause performance problems and even exaust the server heap," with
`tombstone_failure_threshold` defaulting to 100000. The workload fights the engine;
partitioning jobs by time bucket (queue plus minute) lets workers read only current
buckets and lets old buckets expire whole.

### Why not

- A) The failure comes from reads scanning tombstones, not a size cap on writes.
- B) Deleted rows are hidden from reads immediately; the cost is scanning markers.
- C) Cassandra has no per-partition read throttle at that rate.

### Probe

The team must stay on Cassandra. How would you reshape the table so reads never
start behind a wall of tombstones?

## data-intensive-BR-01-storage-engine-defense-q04

```yaml
id: data-intensive-BR-01-storage-engine-defense-q04
format: what-breaks
difficulty: 4
tags: [redis, aof, durability]
source: https://redis.io/docs/latest/operate/oss_and_stack/management/persistence/
last-verified: 2026-09-26
status: verified
```

### Stem

A startup keeps its wallet balances only in Redis, with AOF persistence at the
default policy, arguing "AOF means it's durable." The host loses power. What breaks?

### Scenario

```text
appendonly yes
appendfsync everysec
writes: ~3,000 balance changes/s, each acknowledged to the user
```

### Options

- A) The AOF file is corrupt and Redis refuses to start, because a power cut
  always tears the last command written into the AOF file on disk
- B) Up to about a second of acknowledged balance changes can be lost, since
  the AOF is fsynced once per second, not before each reply is sent
- C) Nothing is lost, because Redis replays its in-memory copy of the AOF on
  restart, which it keeps in a separate buffer that survives the power cut
- D) All changes since the last RDB snapshot are lost, because AOF data is
  only made durable at the moment an RDB snapshot is written to disk

### Answer

B

### Why

The Redis docs: "appendfsync everysec: fsync every second... you may lose 1 second of
data if there is a disaster," and it is "The suggested (and default) policy." At 3,000
changes/s that is thousands of acknowledged writes. Durability depends on when data
is fsynced relative to the acknowledgment, not on whether a log exists. The docs call
`always` "very slow in practice, but it supports group commit," so concurrent writes
share one fsync.

### Why not

- A) Redis can load an AOF with a truncated last command.
- C) Memory does not survive a power cut.
- D) The AOF is independent of RDB snapshots.

### Probe

Switching to `appendfsync always` is proposed. What does it cost, and what in Redis
softens that cost under concurrent load?

## data-intensive-BR-01-storage-engine-defense-q05

```yaml
id: data-intensive-BR-01-storage-engine-defense-q05
format: mcq
difficulty: 4
tags: [lmdb, copy-on-write, read-heavy]
source: http://www.lmdb.tech/doc/
last-verified: 2026-09-26
status: verified
```

### Stem

An edge service embeds a 5 GB configuration store: thousands of concurrent readers,
one writer applying a few updates per minute, strict read-latency targets, no
operator on site. You chose LMDB over RocksDB. Which argument best defends it?

### Options

- A) Readers take no locks and are never blocked by the writer, and LMDB
  reuses free pages, so no compaction or log checkpointing runs
- B) LMDB compresses every page by default, which shrinks the 5 GB store so
  that it fits in the CPU caches of the host and speeds up each read
- C) LMDB replicates itself to a second host on every commit, so that a
  failed edge node can be replaced without any data loss or re-sync
- D) LMDB accepts writes from many threads at once, so the single writer
  can apply updates in parallel batches and finish each one sooner

### Answer

A

### Why

The LMDB docs: "readers run with no locks; writers cannot block readers, and readers
don't block writers," and unlike write-ahead-log or append-only designs, which
"require periodic checkpointing and/or compaction," LMDB "tracks free pages within
the database and re-uses them." With one writer and no operator, no background
compaction means no compaction-driven latency spikes. The flip side is the docs' "only
one write transaction may be active at a time": heavy small-write traffic serializes
on it, which is where an LSM engine's batched, sequential writes win.

### Why not

- B) LMDB does not compress pages; it maps the file into memory.
- C) LMDB is an embedded library with no replication.
- D) The docs: "only one write transaction may be active at a time."

### Probe

The writer's load grows to 20,000 small updates/s. Which LMDB property now hurts,
and when would you switch to an LSM engine?

## data-intensive-BR-01-storage-engine-defense-q06

```yaml
id: data-intensive-BR-01-storage-engine-defense-q06
format: what-breaks
difficulty: 4
tags: [clickhouse, mutations, oltp-vs-olap]
source: https://clickhouse.com/docs/sql-reference/statements/alter/update
last-verified: 2026-09-26
status: verified
```

### Stem

A team moves its order table into ClickHouse for fast dashboards, then keeps
updating each order's status there as it ships: about 200 single-row updates per
second. What breaks?

### Scenario

```sql
ALTER TABLE orders UPDATE status = 'shipped' WHERE order_id = 918273;
-- issued ~200 times per second, one per order event
```

### Options

- A) Nothing, because `ALTER TABLE ... UPDATE` changes one row in place in
  its column file, much like an `UPDATE` does in a row-oriented database
- B) The updates are lost, because ClickHouse accepts updates only on tables
  that were created with a `ReplacingMergeTree` engine and ignores the rest
- C) Each statement is a mutation, a heavy asynchronous operation not meant
  for frequent use, so they queue up and dashboards read stale statuses
- D) The table locks for the duration of each update, so the dashboards'
  reads block behind the stream of updates and time out during the peak

### Answer

C

### Why

The ClickHouse docs: the `ALTER TABLE` syntax "is intended to signify that unlike
similar queries in OLTP databases this is a heavy operation not designed for frequent
use," and mutations run asynchronously by default. A column store sorted into
immutable parts is built for scans and appends; per-row updates belong in the OLTP
store, with changes streamed to the analytic copy, for example as appended status
events whose latest row per order a query or a replacing engine picks out.

### Why not

- A) Column files are not updated in place.
- B) Mutations are supported on MergeTree tables; they are just expensive.
- D) Mutations run in the background; reads are not blocked by them.

### Probe

Dashboards need each order's latest status within a minute. How do you model status
changes in ClickHouse without mutations?

## data-intensive-BR-01-storage-engine-defense-q07

```yaml
id: data-intensive-BR-01-storage-engine-defense-q07
format: what-breaks
difficulty: 5
tags: [cassandra, lightweight-transactions, paxos]
source: https://cassandra.apache.org/doc/5.0/cassandra/developing/cql/dml.html
last-verified: 2026-09-26
status: verified
```

### Stem

To stop duplicate events, a team adds `IF NOT EXISTS` to every insert into a
Cassandra 5.0 event table taking 50,000 writes/s, of which fewer than 0.1% are
duplicates. What breaks?

### Scenario

```sql
INSERT INTO events (event_id, payload) VALUES (?, ?) IF NOT EXISTS;
```

### Options

- A) Duplicates still get in, because `IF NOT EXISTS` only checks the replica
  that the coordinator writes to first and not the other two replicas
- B) Writes fail whenever two clients insert different event ids at the same
  moment, because each conditional insert locks the whole table for its run
- C) The table fills with tombstones, because each conditional insert that
  finds no existing row writes a marker to show that the check was made
- D) Every write now runs a Paxos round, adding latency and load to all
  writes to guard against a 0.1% case that an idempotent upsert handles

### Answer

D

### Why

The CQL docs: "using IF NOT EXISTS will incur a non-negligible performance cost,
because Paxos is used, so this should be used sparingly." Plain Cassandra writes are
upserts, so writing a duplicate event with the same key and payload twice is harmless.
Consensus per write is the price of linearizable check-and-set; pay it only where
the outcome depends on it, such as a username claim, where two upserts would silently
let the second claimant overwrite the first.

### Why not

- A) Paxos in Cassandra coordinates a quorum of replicas, not one.
- B) Lightweight transactions serialize per partition, not per table.
- C) Conditional inserts that find no row write no tombstone.

### Probe

One case really needs uniqueness: claiming a username. Why is `IF NOT EXISTS` right
there, and what does it still cost per claim?

## data-intensive-BR-01-storage-engine-defense-q08

```yaml
id: data-intensive-BR-01-storage-engine-defense-q08
format: predict-output
difficulty: 4
tags: [bloom-filters, read-amplification, lsm-trees]
source: https://github.com/facebook/rocksdb/wiki/RocksDB-Bloom-Filter
last-verified: 2026-09-26
status: verified
```

### Stem

Defending an LSM store for a point-read-heavy "does this key exist?" workload, you
estimate the sorted runs read per lookup across 10 runs, with 1% false-positive
Bloom filters. What does this print?

### Code

```python
sstables, fp = 10, 0.01                  # sorted runs a point read may touch
missing_no_bloom = sstables              # must search every run
missing_bloom = sstables * fp            # expected false-positive reads
oldest_bloom = (sstables - 1) * fp + 1   # key lives only in the oldest run
print(missing_no_bloom, round(missing_bloom, 2), round(oldest_bloom, 2))
```

### Answer

`10 0.1 1.09`

### Why

Without filters, a lookup of a missing key reads every run; with 1% filters it
expects 0.1 wasted reads, and a key in the oldest run costs about one read. The
RocksDB wiki: about "9.9 bits per key (1% false positive rate)" is "99% as effective
as 100 bits per key." Filters answer "is this exact key here?"; they are the reason
an LSM store can serve point reads well. A range scan cannot ask about one key, so
whole-key filters do nothing for it; the wiki's "Seek with prefix Bloom" covers scans
over a fixed-length prefix if the filter is built on that prefix.

### Verified-output

```text
10 0.1 1.09
```

docker python:3.12-slim (Python 3.12.14)

### Probe

The workload shifts to "all keys with prefix `user:42:`" range scans. What do the
Bloom filters now do for you, and what would?

## data-intensive-BR-01-storage-engine-defense-q09

```yaml
id: data-intensive-BR-01-storage-engine-defense-q09
format: what-breaks
difficulty: 4
tags: [postgresql, bulk-deletes, partitioning]
source: https://www.postgresql.org/docs/17/ddl-partitioning.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A PostgreSQL 17 log table keeps 10 days of data; a nightly job deletes the oldest
half and runs `VACUUM`. Disk use never falls. You propose daily range partitions
instead. Which result below backs you up?

### Scenario

```text
before|135 MB
after DELETE+VACUUM|135 MB
partitioned before|135 MB
after DROP partition|67 MB
```

### Options

- A) The `DELETE` failed silently, since `VACUUM` rolls back deletes that it
  finds on pages which still hold live rows, so the old rows are still there
- B) `DELETE` plus `VACUUM` marks the space reusable but keeps the file size;
  dropping a partition removes its files at once, with no `VACUUM` work
- C) Partitioning compresses each partition's data, which is why the same rows
  take half the space once they are split across daily partitions
- D) The numbers show that `VACUUM FULL` runs automatically after `DROP`, which
  rewrites the remaining partition and packs it into half of the space

### Answer

B

### Why

Plain `VACUUM` frees dead tuples for reuse but only returns trailing empty pages to
the OS; the deleted days sat at the start of the file. The docs: "Dropping an
individual partition using DROP TABLE, or doing ALTER TABLE DETACH PARTITION, is far
faster than a bulk operation. These commands also entirely avoid the VACUUM overhead
caused by a bulk DELETE." `DETACH PARTITION ... CONCURRENTLY` needs only a SHARE UPDATE
EXCLUSIVE lock on the parent, so writes continue while old days are retired.

### Why not

- A) The delete succeeded (`DELETE 500000`); the space stayed allocated.
- C) Partitioning does not compress; half the rows are gone.
- D) No rewrite happened; the old partition's files were removed.

### Probe

`DROP TABLE` on a partition takes an `ACCESS EXCLUSIVE` lock on the parent. How do you
retire old days without stalling the logging writes?

### Verified-output

```text
before|135 MB
after DELETE+VACUUM|135 MB
partitioned before|135 MB
after DROP partition|67 MB
```

docker postgres:17 (PostgreSQL 17.11), 1,000,000 rows over 20 days in time order, `pg_relation_size` / `pg_total_relation_size`

## data-intensive-BR-01-storage-engine-defense-q10

```yaml
id: data-intensive-BR-01-storage-engine-defense-q10
format: order-steps
difficulty: 4
tags: [partitioning, retention, postgresql]
source: https://www.postgresql.org/docs/17/ddl-partitioning.html
last-verified: 2026-09-26
status: verified
```

### Stem

Order a daily retention routine for a range-partitioned PostgreSQL 17 log table that
keeps writes flowing.

### Steps

- A) Drop the detached table
- B) Create tomorrow's partition before midnight
- C) `DETACH PARTITION ... CONCURRENTLY` the oldest day
- D) Back up or aggregate the detached table if needed

### Answer

B, C, D, A

### Why

New data must have a partition to land in before it arrives. The docs: detaching
"allow[s] further operations to be performed on the data before it is dropped... a
useful time to back up the data," and "Adding the CONCURRENTLY qualifier... allows the
detach operation to require only SHARE UPDATE EXCLUSIVE lock on the parent table,"
whereas `DROP TABLE` on an attached partition "requires taking an ACCESS EXCLUSIVE lock
on the parent table." A row for a day with no partition fails: PostgreSQL 17 raised
`no partition of relation "plogs" found for row`. A `DEFAULT` partition would catch it
instead, at the cost of checks when new partitions are attached.

### Probe

A late batch arrives with rows stamped two weeks ago, after that day's partition was
dropped. What happens to the insert, and how do you want it to behave?
