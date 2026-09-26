---
lesson: data-intensive-L2-01-lsm-trees-sstables
title: LSM-trees, SSTables & compaction
skill: data-intensive
track: storage-engines
level: L2
status: verified
version-pin: "DDIA 2nd ed. (O'Reilly, March 2026)"
question-count: 12
updated: 2026-09-26
---

## data-intensive-L2-01-lsm-trees-sstables-q01

```yaml
id: data-intensive-L2-01-lsm-trees-sstables-q01
format: mcq
difficulty: 2
tags: [memtable, write-path, wal]
source: https://github.com/facebook/rocksdb/wiki/RocksDB-Overview
last-verified: 2026-09-26
status: verified
```

### Stem

What happens to a single `Put` in RocksDB (default options) before the call
returns?

### Options

- A) It is merged straight into the right SSTable on disk, so the value can be
  found in its final sorted position the moment `Put` returns
- B) It is appended to the newest SSTable file, and a background thread then
  re-sorts that file once enough new entries have piled up in it
- C) It is inserted into the in-memory memtable and appended to the write-ahead
  log; the memtable is flushed to an SSTable later, once full
- D) It is placed in a buffer that is flushed to level 0 every second, and the
  write is lost if the process crashes before that flush happens

### Answer

C

### Why

The RocksDB overview: "New writes are inserted into the memtable and are
optionally written to the logfile (aka. Write Ahead Log(WAL))," and when the
memtable fills "it is flushed to a sstfile on storage and the corresponding
logfile can be safely deleted." The WAL covers the memtable until its contents
are on disk as an immutable SSTable.

### Why not

- A) SSTables are immutable; merging each write into one would turn every write
  into a rewrite.
- B) SSTables are written once, already sorted, from a memtable; they are never
  appended to or re-sorted.
- D) With the WAL on (the default), an acknowledged write survives a process
  crash; the memtable is rebuilt from the log.

## data-intensive-L2-01-lsm-trees-sstables-q02

```yaml
id: data-intensive-L2-01-lsm-trees-sstables-q02
format: order-steps
difficulty: 2
tags: [read-path, bloom-filter, sstables]
source: https://static.googleusercontent.com/media/research.google.com/en//archive/bigtable-osdi06.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

Order the steps of a point lookup for key `k` in an LSM store with Bloom
filters, for a key that exists only in an older SSTable.

### Steps

- A) Read the block for `k` from the SSTable whose filter said "maybe", using
  its in-memory block index
- B) Look up `k` in the current memtable
- C) Check the Bloom filters of the SSTables from newest to oldest
- D) Look up `k` in any frozen memtable not yet flushed to disk

### Answer

B, D, C, A

### Why

Reads go from newest data to oldest so the first hit is the latest value.
Bigtable reads "a merged view of the sequence of SSTables and the memtable," and
uses Bloom filters to "ask whether an SSTable might contain any data" before
touching disk; the block index then allows "a single disk seek."

## data-intensive-L2-01-lsm-trees-sstables-q03

```yaml
id: data-intensive-L2-01-lsm-trees-sstables-q03
format: mcq
difficulty: 2
tags: [bloom-filter, false-positives]
source: https://cassandra.apache.org/doc/5.0/cassandra/managing/operating/bloom_filters.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

Cassandra checks an SSTable's Bloom filter for a partition key. What can the
two possible answers tell it?

### Options

- A) "Definitely not here," so the SSTable is skipped; or "probably here," so
  the SSTable must be read to find out whether the key is really there
- B) "Probably not here," so it reads the file only if other SSTables also
  miss; or "definitely here," so it reads it at once and stops searching
- C) "Here, at block N," which avoids the index lookup entirely; or "not here,"
  which cannot be wrong, since filters are rebuilt at every compaction
- D) "Here, with its latest value," so disk is skipped for hot keys; or "not
  here," with a false-negative rate set by `bloom_filter_fp_chance`

### Answer

A

### Why

The Cassandra docs: a Bloom filter says "The data definitely does not exist in
the given file, or The data probably exists in the given file." False positives
cost a wasted read; false negatives cannot happen. That asymmetry is why most
lookups for absent keys never touch disk.

### Why not

- B) Reverses the guarantee: "not here" is the certain answer, "here" is the
  uncertain one.
- C) A Bloom filter stores set membership bits, not positions.
- D) Filters hold no values, and the tunable rate is for false positives, not
  false negatives.

## data-intensive-L2-01-lsm-trees-sstables-q04

```yaml
id: data-intensive-L2-01-lsm-trees-sstables-q04
format: cloze-config
difficulty: 2
tags: [bloom-filter, tuning, cassandra]
source: https://cassandra.apache.org/doc/5.0/cassandra/managing/operating/bloom_filters.html
last-verified: 2026-09-26
status: verified
```

### Stem

In Cassandra 5.0, fill in the table property that trades more RAM for fewer
wasted SSTable reads.

### Config

```sql
ALTER TABLE shop.events WITH ____ = 0.001;
```

### Answer

`bloom_filter_fp_chance`

### Why

It sets the target false-positive rate of each SSTable's Bloom filter. The
default is 0.01, or 0.1 for tables using LeveledCompactionStrategy, since LCS
already bounds the number of SSTables a read can touch. Lower values mean more
memory per SSTable.

## data-intensive-L2-01-lsm-trees-sstables-q05

```yaml
id: data-intensive-L2-01-lsm-trees-sstables-q05
format: what-breaks
difficulty: 3
tags: [bloom-filter, memory, tuning]
source: https://cassandra.apache.org/doc/5.0/cassandra/managing/operating/bloom_filters.html
last-verified: 2026-09-26
status: verified
```

### Stem

To cut read latency, a team lowers `bloom_filter_fp_chance` on a very large
Cassandra 5.0 table from 0.1 to 0.0001, on nodes that already run close to
their memory limit. What breaks?

### Scenario

The table has billions of partitions across thousands of SSTables per node.

### Options

- A) Reads become slower, not faster, because a tighter filter is also more
  often wrong about keys that really are present in the SSTable
- B) Nothing until the next major compaction, since Bloom filter settings
  only apply to SSTables that are written after a full cluster restart
- C) Correctness breaks: a tighter filter starts to return false negatives,
  so reads can miss rows that really exist in an SSTable on disk
- D) Filter memory grows sharply, since memory use rises non-linearly as
  the false-positive chance falls, pushing memory-bound nodes over

### Answer

D

### Why

The docs: as the chance falls, "memory usage increases non-linearly - the bloom
filter for bloom_filter_fp_chance = 0.01 will require about three times as much
memory as the same table with bloom_filter_fp_chance = 0.1." Going two more
orders of magnitude down on billions of keys multiplies that again. Fewer
wasted disk reads are bought with RAM.

### Why not

- A) Bloom filters never report a present key as absent; a tighter filter
  just has fewer false positives.
- B) "New files on disk will be written with the new" setting, and existing
  SSTables change as they are compacted; no restart is involved.
- C) False negatives are impossible at any setting.

## data-intensive-L2-01-lsm-trees-sstables-q06

```yaml
id: data-intensive-L2-01-lsm-trees-sstables-q06
format: mcq
difficulty: 2
tags: [sstable, sparse-index, sorted-files]
source: https://static.googleusercontent.com/media/research.google.com/en//archive/bigtable-osdi06.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

An SSTable holds millions of keys, yet Bigtable keeps only a small block index
per SSTable in memory. Why is that enough for a one-seek lookup?

### Options

- A) The index holds a hash of every key, which is small enough to fit, and a
  lookup finds the key's exact byte offset in the file from the hash
- B) Keys are sorted, so the index needs one entry per block: binary search
  picks the one block that could hold the key, then that block is read
- C) Each SSTable holds only keys from one hash bucket, so the index only has
  to say which bucket the file covers, not where each key is found
- D) Each block begins with a copy of the full key list, so reading any single
  block tells the reader exactly which block holds the key it wants

### Answer

B

### Why

Bigtable: "A block index (stored at the end of the SSTable) is used to locate
blocks... A lookup can be performed with a single disk seek: we first find the
appropriate block by performing a binary search in the in-memory index, and
then reading the appropriate block from disk." Sorting is what makes a sparse
index work; a hash-indexed log needs every key in memory.

### Why not

- A) A per-key structure is the Bitcask keydir, which is exactly what
  SSTables avoid needing in RAM.
- C) SSTables in Bigtable hold sorted ranges of rows, not hash buckets.
- D) Blocks hold their own entries only; the index lives once, at the end of
  the file.

## data-intensive-L2-01-lsm-trees-sstables-q07

```yaml
id: data-intensive-L2-01-lsm-trees-sstables-q07
format: mcq
difficulty: 3
tags: [tombstones, compaction, deletes]
source: https://static.googleusercontent.com/media/research.google.com/en//archive/bigtable-osdi06.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

A merging compaction combines three recent SSTables, one of which has a
deletion entry for key `k`. Older SSTables are not part of it. Why must the
deletion entry survive into the output?

### Options

- A) Deletion entries are kept for auditing, so a later read can report when
  the key was deleted and which of the SSTables the delete came from
- B) Only the memtable may drop a deletion entry, since dropping one is a
  write, and in LSM designs writes only ever happen in memory first
- C) Dropping it would make the compaction's output larger than its inputs,
  since a deletion entry is stored in fewer bytes than the key it removes
- D) An older SSTable outside this compaction may still hold a value for `k`;
  without the entry to suppress it, that value would come back on reads

### Answer

D

### Why

Bigtable: SSTables from non-major compactions "can contain special deletion
entries that suppress deleted data in older SSTables that are still live." Only
a major compaction, which rewrites all SSTables into one, "produces an SSTable
that contains no deletion information or deleted data."

### Why not

- A) Deletion markers are a correctness device, not an audit log; they are
  removed once nothing older remains.
- B) Compaction writes new SSTables all the time; the rule is about what
  older data might still exist, not where writes happen.
- C) Dropping the entry would shrink the output; size is not what forces it
  to stay.

## data-intensive-L2-01-lsm-trees-sstables-q08

```yaml
id: data-intensive-L2-01-lsm-trees-sstables-q08
format: what-breaks
difficulty: 3
tags: [tombstones, gc-grace-seconds, zombie-data]
source: https://cassandra.apache.org/doc/5.0/cassandra/managing/operating/compaction/tombstones.html
last-verified: 2026-09-26
status: verified
```

### Stem

A Cassandra 5.0 replica is offline for 14 days while rows are deleted. The
table uses the default `gc_grace_seconds`, and no repair runs. After the node
rejoins, what breaks?

### Scenario

The other replicas have compacted since the deletes; the returning node still
holds the old values.

### Options

- A) Deleted rows can come back: the other replicas already purged the
  tombstones, so the returning node's old values look like live data
- B) The returning node refuses to join, since its data is older than
  `gc_grace_seconds` and Cassandra will only accept it after a full wipe
- C) Nothing: hinted handoff has kept the deletes for the node while it was
  offline, and replays them all to it as soon as the node comes back
- D) Reads error out with a tombstone overflow, because the returning node
  sends all of its old values to the other replicas at the same time

### Answer

A

### Why

`gc_grace_seconds` defaults to 864000 (ten days); after it, tombstones may be
purged by compaction. The docs warn that if a node "does not recover until
after the grace period ends, Cassandra may miss the deletion." With no
tombstone left to win, the old values replicate back as "zombies."

### Why not

- B) Cassandra does not check node age against the grace period; that is why
  the zombie risk exists at all.
- C) Hints are kept only for `max_hint_window` (3 hours by default), and the
  hints docs call them "best effort and not an alternative to performing full
  repair."
- D) Tombstone overflow comes from reading too many tombstones, not from a
  node rejoining with old values.

## data-intensive-L2-01-lsm-trees-sstables-q09

```yaml
id: data-intensive-L2-01-lsm-trees-sstables-q09
format: mcq
difficulty: 3
tags: [leveled-compaction, size-tiered, read-amplification]
source: https://cassandra.apache.org/doc/5.0/cassandra/managing/operating/compaction/lcs.html
last-verified: 2026-09-26
status: verified
```

### Stem

A Cassandra 5.0 table is read-heavy, and the same rows are updated often.
Between STCS and LCS, which fits better, and why?

### Options

- A) STCS, since merging similar-sized SSTables keeps all versions of a row
  in one file, so a read does not have to touch more than one SSTable
- B) STCS, since it rewrites less data, and a smaller volume of compaction
  writes is what keeps reads fast when rows are updated this often
- C) LCS, since SSTables within a level do not overlap, so a read touches at
  most one SSTable per level, however often a row has been updated
- D) LCS, since it keeps each row in a single SSTable across all the levels,
  so a read of any row costs exactly one SSTable on disk

### Answer

C

### Why

The LCS docs: once in L1 or higher an SSTable "is guaranteed to be
non-overlapping with other SSTables in the same level," so a read "will only
need to look at one SSTable per level." The STCS docs say STCS "makes reads
slower because the merge-by-size process does not group data by rows," so
versions of a row spread over many SSTables.

### Why not

- A) The opposite: STCS groups by file size, so a frequently updated row ends
  up in many SSTables.
- B) Less compaction I/O helps writes, not reads; that is why STCS suits
  write-heavy tables.
- D) One SSTable per level, not one overall; a row can have versions at
  several levels.

## data-intensive-L2-01-lsm-trees-sstables-q10

```yaml
id: data-intensive-L2-01-lsm-trees-sstables-q10
format: what-breaks
difficulty: 3
tags: [size-tiered, space-amplification, disk-full]
source: https://cassandra.apache.org/doc/5.0/cassandra/managing/operating/compaction/stcs.html
last-verified: 2026-09-26
status: verified
```

### Stem

A Cassandra 5.0 node using STCS sits at 70% disk usage, most of it in a few
huge SSTables. A large compaction of those SSTables starts. What breaks?

### Scenario

Most of the data is live, so the merged output will be close to the size of
the inputs.

### Options

- A) The compaction deletes each input SSTable as soon as it has been read, so
  disk usage drops at once and then slowly rises to its old level
- B) The node can run out of disk, since the new SSTable must be written in
  full while all of the old input SSTables still sit on disk
- C) Reads fail while the compaction runs, since the input SSTables are
  locked for its whole duration and are not available to serve reads
- D) Nothing, because STCS only needs about 10% of free disk to run, as the
  merge is written into space freed by each input SSTable in turn

### Answer

B

### Why

The STCS docs: "the amount of disk space needed for both the new and old
SSTables simultaneously during STCS compaction can outstrip a typical amount of
disk space on a node." Inputs can only be deleted once the output is complete,
so a merge of most of the data needs about that much free space again.

### Why not

- A) Deleting inputs before the output is complete would lose data on a
  crash; they are removed only afterwards.
- C) Inputs stay readable until the new SSTable replaces them.
- D) About 10% free disk is the LCS figure, because LCS compacts small,
  fixed-size SSTables.

## data-intensive-L2-01-lsm-trees-sstables-q11

```yaml
id: data-intensive-L2-01-lsm-trees-sstables-q11
format: predict-output
difficulty: 2
tags: [merge, compaction, newest-wins]
source: https://static.googleusercontent.com/media/research.google.com/en//archive/bigtable-osdi06.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

These are the only two SSTables for a table, and a major compaction merges them.
List the key-value pairs in the output, in order.

### Code

```text
older SSTable:  apple=1   cherry=3   kiwi=5
newer SSTable:  banana=2  cherry=9   kiwi=<deletion entry>
```

### Answer

`apple=1, banana=2, cherry=9`

### Why

Both inputs are sorted, so the merge walks them like the merge step of
mergesort. Where a key appears in both, the newer SSTable wins (`cherry=9`).
Because this is a major compaction, nothing older can remain, so the deletion
entry and the value it suppresses (`kiwi=5`) are both dropped.

## data-intensive-L2-01-lsm-trees-sstables-q12

```yaml
id: data-intensive-L2-01-lsm-trees-sstables-q12
format: what-breaks
difficulty: 3
tags: [universal-compaction, space-amplification, rocksdb]
source: https://github.com/facebook/rocksdb/wiki/RocksDB-Overview
last-verified: 2026-09-26
status: verified
```

### Stem

To reduce SSD wear, a team switches a RocksDB column family from the default
level-style compaction to universal compaction. What gets worse?

### Scenario

The workload is update-heavy; SSD writes were the complaint.

### Options

- A) Disk footprint and read cost grow, since universal compaction trades
  space and read amplification for less write amplification
- B) Write amplification rises, since universal compaction rewrites every
  level on each flush, cancelling the benefit the team was hoping for
- C) Crash safety drops, since universal compaction turns off the write-ahead
  log in order to cut down the number of bytes written to the SSD
- D) Nothing measurable, since leveled and universal differ only in how they
  name and number their files on disk, not in how much data they rewrite

### Answer

A

### Why

The RocksDB overview: level style "optimizes disk footprint vs. logical
database size (space amplification)," while universal "optimizes total bytes
written to disk vs. logical database size (write amplification) by merging
potentially many files and levels at once." Every compaction style chooses
which of write, read and space amplification to pay.

### Why not

- B) Reducing write amplification is exactly what universal compaction is
  for.
- C) The WAL is configured separately from the compaction style.
- D) The styles differ in what they rewrite and when, which is the whole
  point of choosing between them.
