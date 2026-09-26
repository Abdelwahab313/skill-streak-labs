---
lesson: data-intensive-L4-01-compaction-amplification
title: Compaction & read/write/space amplification
skill: data-intensive
track: storage-engines
level: L4
status: verified
version-pin: "DDIA 2nd ed. (O'Reilly, March 2026)"
question-count: 12
updated: 2026-09-26
---

## data-intensive-L4-01-compaction-amplification-q01

```yaml
id: data-intensive-L4-01-compaction-amplification-q01
format: mcq
difficulty: 4
tags: [write-amplification, disk-bandwidth, rocksdb]
source: https://github.com/facebook/rocksdb/wiki/RocksDB-Tuning-Guide
last-verified: 2026-09-26
status: verified
```

### Stem

A RocksDB service ingests 40 MB/s of puts. `iostat` shows the SSD writing 1.2 GB/s,
its sustained limit, and p99 write latency is climbing. What is the write
amplification, and what does it imply?

### Options

- A) 3, since only the WAL and the memtable flush write the data again,
  so the SSD's load comes from reads and the limit is the read path
- B) 0.03, since the database writes far less than it receives because
  compression shrinks each value, so the disk has capacity to spare
- C) 30: every ingested byte is rewritten about 30 times, so the disk is
  saturated by compaction and ingest cannot grow without tuning it
- D) 1, since an LSM-tree writes each key exactly once to its final level,
  so the extra disk traffic must come from some other process on the host

### Answer

C

### Why

The tuning guide: "Write amplification is the ratio of bytes written to storage
versus bytes written to the database. For example, if you are writing 10 MB/s to
the database and you observe 30 MB/s disk write rate, your write amplification is
3." Here 1,200 / 40 = 30, and "If write amplification is high, the workload may be
bottlenecked on disk throughput."

### Why not

- A) Flush and WAL alone give about 2; compaction supplies the rest.
- B) The ratio is disk bytes over user bytes, and disk bytes are far larger.
- D) Leveled compaction rewrites data at each level it passes through.

## data-intensive-L4-01-compaction-amplification-q02

```yaml
id: data-intensive-L4-01-compaction-amplification-q02
format: predict-output
difficulty: 4
tags: [leveled-compaction, level-targets, rocksdb]
source: https://github.com/facebook/rocksdb/wiki/Leveled-Compaction
last-verified: 2026-09-26
status: verified
```

### Stem

With `level_compaction_dynamic_level_bytes = false`, RocksDB sizes each level from
`max_bytes_for_level_base` upward. What does this print for L1 to L4, in MB?

### Code

```python
base, mult = 256, 10          # MB: max_bytes_for_level_base, max_bytes_for_level_multiplier
targets = [base * mult ** n for n in range(4)]    # L1..L4, dynamic_level_bytes = false
print(targets, sum(targets))
```

### Answer

`[256, 2560, 25600, 256000] 284416`

### Why

The wiki: "L1's target will be max_bytes_for_level_base. And then Target_Size(Ln+1)
= Target_Size(Ln) * max_bytes_for_level_multiplier." Each level is 10 times the one
above, so about 90% of a full tree is in the last level, and data is rewritten
roughly once per level on its way down: write amplification grows with the number
of levels.

### Verified-output

```text
[256, 2560, 25600, 256000] 284416
```

docker python:3.12-slim (Python 3.12.14)

## data-intensive-L4-01-compaction-amplification-q03

```yaml
id: data-intensive-L4-01-compaction-amplification-q03
format: mcq
difficulty: 5
tags: [dynamic-level-bytes, space-amplification, rocksdb]
source: https://github.com/facebook/rocksdb/wiki/Leveled-Compaction
last-verified: 2026-09-26
status: verified
```

### Stem

A 30 GB RocksDB database with static level targets has its last level far below its
256 GB target. Why does switching to `level_compaction_dynamic_level_bytes = true`
cut its space amplification?

### Options

- A) Targets are then derived from the last level's real size, so about
  90% of data sits in the last level and stale versions above it stay small
- B) It compresses every level with the same algorithm as the last level,
  so the upper levels shrink to the same ratio as the bottom level does
- C) It deletes the upper levels once they are older than the last level,
  so only one copy of each key is left anywhere on disk at the end
- D) It stops writing the upper levels at all and sends each flush straight
  to the last level, which removes all intermediate copies of the data

### Answer

A

### Why

The wiki: with dynamic level bytes, targets are computed backward from the last
level "to guarantee a stable LSM-tree structure, where 90% of data is stored in the
last level, which can't be guaranteed if level_compaction_dynamic_level_bytes is
false." Obsolete versions of a key live in the upper levels, so keeping those small
relative to the last level caps the extra space; the wiki files this under
"Guaranteed Space Amp Upper Bound."

### Why not

- B) Compression per level is a separate option.
- C) Upper levels hold newer data; they are merged down, not deleted.
- D) Flushes still go to L0; levels whose target is 0 are simply skipped.

## data-intensive-L4-01-compaction-amplification-q04

```yaml
id: data-intensive-L4-01-compaction-amplification-q04
format: predict-output
difficulty: 4
tags: [universal-compaction, size-amplification, rocksdb]
source: https://github.com/facebook/rocksdb/wiki/Universal-Compaction
last-verified: 2026-09-26
status: verified
```

### Stem

A universal-compaction column family has sorted runs of sizes 1, 1 and 4 (newest
first) and `max_size_amplification_percent = 25`. What does this print?

### Code

```python
runs = [1, 1, 4]                  # sorted-run sizes, newest first; last = oldest (Rn)
ratio = sum(runs[:-1]) / runs[-1]
max_size_amplification_percent = 25
print(ratio, ratio > max_size_amplification_percent / 100)
```

### Answer

`0.5 True`

### Why

The wiki estimates "size amplification ratio = (size(R1) + size(R2) + ... size(Rn-1))
/ size(Rn)" and, when it exceeds the limit, "all files will be compacted to one
sorted run." Its own example shows `1 1 4 => 6`. The estimate assumes newer runs
mostly overwrite or delete keys in the oldest run, which "is likely to be incorrect
for an insert-only workload."

### Verified-output

```text
0.5 True
```

docker python:3.12-slim (Python 3.12.14)

## data-intensive-L4-01-compaction-amplification-q05

```yaml
id: data-intensive-L4-01-compaction-amplification-q05
format: what-breaks
difficulty: 4
tags: [universal-compaction, full-compaction, disk-space]
source: https://github.com/facebook/rocksdb/wiki/Universal-Compaction
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A RocksDB instance with universal compaction and `num_levels = 1` holds 600 GB on a
1 TB volume. A size-amplification trigger starts a full compaction of all files. What
breaks?

### Scenario

```text
live data ~550 GB, files on disk 600 GB, free space 400 GB
compaction: all sorted runs -> one sorted run
```

### Options

- A) Reads fail during the compaction, because the input files are locked
  until the new output file has been written out and fully synced
- B) Nothing breaks, because the output of a full compaction is written
  in place over its input files, so it needs no extra space at all
- C) Writes are rejected, because a full compaction blocks the memtable
  from flushing until the compaction has completed and freed its inputs
- D) The volume can fill up: inputs and output coexist until the end, so a
  full compaction needs about as much free space as the data it rewrites

### Answer

D

### Why

The wiki: "During compaction, both of input files and the output file need to be
kept, so the DB will be temporarily double the disk space usage. Be sure to keep
enough free space for full compaction." Writing about 550 GB of output with 400 GB
free runs out of space; universal compaction trades lower write amplification for
this headroom.

### Why not

- A) Reads keep using the input files until the output is installed.
- B) LSM compaction never rewrites files in place.
- C) Flushes to new L0 files continue during a compaction, until stall limits hit.

## data-intensive-L4-01-compaction-amplification-q06

```yaml
id: data-intensive-L4-01-compaction-amplification-q06
format: mcq
difficulty: 4
tags: [universal-compaction, space-amplification, configuration]
source: https://github.com/facebook/rocksdb/wiki/Universal-Compaction
last-verified: 2026-09-26
status: verified
```

### Stem

A team sets `max_size_amplification_percent = 200` on a universal-compaction column
family holding 100 GB of live data, and sizes the disk at 150 GB. What did they
misread?

### Options

- A) 200 means compaction runs every 200 flushes, so disk use depends on
  the flush rate, and 150 GB is safe as long as the rate stays steady
- B) 200 lets files reach 3x the live data (300 GB) before a full
  compaction, and that compaction needs its own free space on top
- C) 200 caps the database at 200 GB in total, so a 150 GB disk fills up
  only if the live data grows past 150 GB before the cap applies to it
- D) 200 is a percentage of the disk, not of the data, so the setting
  lets files use up to twice the size of whatever volume they are on

### Answer

B

### Why

The wiki: in the ratio, "0 is the perfect size amplification and 100 means DB size
is double the space of live data, and 200 means triple." Universal compaction lets
older sorted runs keep stale versions until the trigger fires.

### Why not

- A) The option is a size ratio, not a flush count.
- C) It bounds amplification relative to live data, not total size.
- D) The ratio is between sorted runs of the data, not the volume size.

## data-intensive-L4-01-compaction-amplification-q07

```yaml
id: data-intensive-L4-01-compaction-amplification-q07
format: cloze-config
difficulty: 4
tags: [cassandra, ucs, leveled-compaction]
source: https://cassandra.apache.org/doc/5.0/cassandra/managing/operating/compaction/ucs.html
last-verified: 2026-09-26
status: verified
```

### Stem

A read-heavy Cassandra 5.0 table moves from LeveledCompactionStrategy to UCS. Fill in
the scaling parameter the docs give for migrating from LCS.

### Config

```sql
ALTER TABLE mykeyspace.foo WITH COMPACTION = {
  'class': 'UnifiedCompactionStrategy', 'scaling_parameters': '____'};
```

### Answer

`L10`

### Why

The docs' migration command from LCS uses `'scaling_parameters': 'L10'`, and from
STCS `'T4'`. `L10` means leveled with fanout 10 (w = -8): "Leveled compaction, with
high WA, low RA." The docs note "UCS-leveled vs LCS... the two strategies are, in
fact, very similar."

## data-intensive-L4-01-compaction-amplification-q08

```yaml
id: data-intensive-L4-01-compaction-amplification-q08
format: mcq
difficulty: 5
tags: [ucs, scaling-parameter, tiered-compaction]
source: https://cassandra.apache.org/doc/5.0/cassandra/managing/operating/compaction/ucs.html
last-verified: 2026-09-26
status: verified
```

### Stem

Cassandra 5.0's UCS defaults to `T4`. In terms of the scaling parameter w, fanout f
and the trigger t (overlapping SSTables per level before compacting), what is `T4`?

### Options

- A) w = 2, f = 4, t = 4: tiered, compacting once four overlapping SSTables
  gather on a level, which is STCS with a threshold of 4
- B) w = -2, f = 4, t = 2: leveled, keeping one sorted run per level with a
  fanout of four between one level and the next level down
- C) w = 4, f = 4, t = 2: tiered, compacting each pair of SSTables as soon
  as they overlap, with levels that grow four times in size
- D) w = 0, f = 2, t = 2: the middle setting, where tiered and leveled act
  the same, with four levels in total to cover the whole data set

### Answer

A

### Why

The docs: "Tiered compaction, with low WA, high RA: w > 0, f = 2 + w and t = f. T_f is
the shorthand (e.g., T4 for w = 2)," and the default is "T4 (STCS with threshold 4)."
Leveled settings use t = 2; the middle `N` is w = 0 with f = t = 2.

### Why not

- B) Leveled settings are written `L_f`, not `T_f`.
- C) For tiered settings the trigger equals the fanout, not 2.
- D) That describes `N`; the number of levels depends on data size.

## data-intensive-L4-01-compaction-amplification-q09

```yaml
id: data-intensive-L4-01-compaction-amplification-q09
format: what-breaks
difficulty: 4
tags: [ucs, read-amplification, time-series]
source: https://cassandra.apache.org/doc/5.0/cassandra/managing/operating/compaction/ucs.html
last-verified: 2026-09-26
status: verified
```

### Stem

A Cassandra 5.0 time-series table with a strict p99 read target runs UCS `T4`.
Compaction keeps up. To raise write throughput further, someone changes it to `T8`.
What gets worse?

### Scenario

```sql
ALTER TABLE metrics.points WITH COMPACTION = {
  'class': 'UnifiedCompactionStrategy', 'scaling_parameters': 'T8'};
```

### Options

- A) Space amplification only, because tiered compaction keeps an extra copy
  of each SSTable at every level, and a higher fanout means more copies
- B) Nothing right away, because a changed scaling parameter only applies
  to SSTables flushed after the change and never to the existing data set
- C) Read latency: each level waits for 8 overlapping SSTables instead of
  4, so reads must consult more SSTables to answer each query
- D) Write throughput drops, because a larger fanout means each compaction
  rewrites more data at once and so blocks more of the incoming writes

### Answer

C

### Why

The docs: "Using scaling_parameters:T8 will result in more SSTables per read.
Consider using T4 for time series use cases where lower read latency is desired, and
you can afford to perform additional compaction." Tiered compaction "favors writes
at the expense of reads and approaches an unsorted log as f increases."

### Why not

- A) Tiered compaction merges runs; it does not duplicate them per level.
- B) The docs: "The scaling parameter can be changed at any time, and the
  compaction strategy will adjust accordingly."
- D) Higher tiered fanout lowers write amplification and raises throughput.

## data-intensive-L4-01-compaction-amplification-q10

```yaml
id: data-intensive-L4-01-compaction-amplification-q10
format: read-the-output
difficulty: 5
tags: [rocksdb, compaction-stats, dynamic-level-bytes]
source: https://github.com/facebook/rocksdb/wiki/Leveled-Compaction
last-verified: 2026-09-26
status: verified
```

### Stem

A small RocksDB database (default options, 4 MB write buffer) printed these stats
after 400,000 puts. Why do the files sit in L0, L5 and L6, with L1 to L4 empty?

### Output

```text
Level    Files   Size     Score Read(GB)  Rn(GB) Rnp1(GB) Write(GB) Wnew(GB) Moved(GB) W-Amp
  L0      6/4    7.44 MB   0.5      0.0     0.0      0.0       0.1      0.1       0.0   1.0
  L5      1/1   10.45 MB   0.0      0.2     0.1      0.1       0.2      0.1       0.0   1.7
  L6      1/0   28.29 MB   0.0      0.2     0.1      0.1       0.1      0.0       0.0   1.9
 Sum      8/5   46.18 MB   0.0      0.4     0.2      0.2       0.4      0.2       0.0   3.4
```

### Options

- A) L1 to L4 were compacted away after the load, because RocksDB drops a
  level once it holds no keys that are newer than those in the last level
- B) Level targets are derived from the last level's size, and for a small
  database the upper targets are 0, so L0 compacts straight into L5
- C) The keys are random, so each SSTable's key range overlaps L5 and L6
  only, and RocksDB places every file on the levels its range overlaps
- D) L1 to L4 are reserved for keys written with a TTL, which this load did
  not use, so no data was ever assigned to any of those four levels

### Answer

B

### Why

`level_compaction_dynamic_level_bytes` is "default since version 8.4." Targets are
computed down from the last level; levels whose target falls below the minimum "will
be kept empty and all L0 compaction will skip those levels and directly go to the
first level with valid target size." The `Sum` row shows a total write amplification
of 3.4 for this load.

### Why not

- A) Levels are not dropped; they were never targeted.
- C) File placement follows level targets and compaction, not key ranges.
- D) Levels have no link to TTLs.

### Verified-output

```text
Cumulative writes: 400K writes, 400K keys, 400K commit groups, 1.0 writes per commit group, ingest: 0.38 GB, 162.06 MB/s
Cumulative stall: 00:00:0.642 H:M:S, 26.6 percent
```

docker python:3.12-slim, rocksdict 0.3.29, `property_value("rocksdb.stats")`, 400,000 puts of 1,000-byte values over 100,000 keys; the table above is trimmed to its first 11 columns

## data-intensive-L4-01-compaction-amplification-q11

```yaml
id: data-intensive-L4-01-compaction-amplification-q11
format: what-breaks
difficulty: 4
tags: [write-stalls, compaction-debt, rocksdb]
source: https://github.com/facebook/rocksdb/wiki/RocksDB-Tuning-Guide
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

The same load run's stats also report a stall line. The team's disk is not full and
CPU is idle much of the time. What does the line mean for their write latency?

### Scenario

```text
Cumulative writes: 400K writes, 400K keys, ... ingest: 0.38 GB, 162.06 MB/s
Cumulative stall: 00:00:0.642 H:M:S, 26.6 percent
```

### Options

- A) Nothing for latency: stall time is time the background threads spent
  idle between compactions, which is how RocksDB reports its spare capacity
- B) Writes were queued behind reads for about a quarter of the run, since
  RocksDB gives read requests priority over writes while caches are cold
- C) The WAL was disabled for a quarter of the run to catch up, and writes
  made during that time were not durable until the next memtable flush
- D) RocksDB throttled or stopped writes for about a quarter of the run,
  because flushes and compaction were falling behind the incoming writes

### Answer

D

### Why

A write stall is RocksDB slowing or stopping writes when compaction debt builds up,
for example too many L0 files. The tuning guide lists "write stalling by RocksDB (see
compaction stats `Stalls` or statistics `STALL_MICROS`)" as the symptom when
"compactions try to write more than the SSD drive can take," and says to "Start with
tuning compaction if it happens." Stalls show up as write latency spikes.

### Why not

- A) Stall time counts writes held back, not idle compaction threads.
- B) Stalls are about compaction debt, not read priority.
- C) Stalls never disable the WAL.

### Verified-output

```text
Cumulative stall: 00:00:0.642 H:M:S, 26.6 percent
```

docker python:3.12-slim, rocksdict 0.3.29

## data-intensive-L4-01-compaction-amplification-q12

```yaml
id: data-intensive-L4-01-compaction-amplification-q12
format: predict-output
difficulty: 4
tags: [ucs, levels, density]
source: https://cassandra.apache.org/doc/5.0/cassandra/managing/operating/compaction/ucs.html
last-verified: 2026-09-26
status: verified
```

### Stem

UCS assigns an SSTable of size s to level floor(log_f(s / s_f)), or 0 below the
flush size s_f. With `T4` and a 50 MiB flush size, what does this print?

### Code

```python
import math
f, s_f = 4, 50                     # T4: fanout 4; memtable flush size 50 MiB
for s in (40, 150, 900):           # SSTable sizes in MiB
    level = math.floor(math.log(s / s_f, f)) if s >= s_f else 0
    print(s, level)
```

### Answer

```text
40 0
150 0
900 2
```

### Why

The docs give "L = floor(log_f(s / s_f)) if s >= s_f, 0 otherwise." 150/50 = 3 is
below 4, so it stays on level 0; 900/50 = 18 lies between 4^2 and 4^3, so level 2.
Each level spans a factor of f in size, and with `T4` a level compacts once it has 4
overlapping SSTables.

### Verified-output

```text
40 0
150 0
900 2
```

docker python:3.12-slim (Python 3.12.14)
