---
lesson: data-intensive-L1-01-log-structured-storage
title: Log-structured storage basics
skill: data-intensive
track: storage-engines
level: L1
status: verified
version-pin: "DDIA 2nd ed. (O'Reilly, March 2026)"
question-count: 12
updated: 2026-09-26
---

## data-intensive-L1-01-log-structured-storage-q01

```yaml
id: data-intensive-L1-01-log-structured-storage-q01
format: mcq
difficulty: 1
tags: [hash-index, keydir, bitcask]
source: https://riak.com/assets/bitcask-intro.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

Bitcask keeps an in-memory hash table called the keydir. What does it map
each key to?

### Options

- A) A copy of the key's current value, so that reads can be served from
  memory without touching the data files at all
- B) The file id, byte offset and size of the most recently written entry
  for that key in the append-only data files
- C) A sorted list of every version ever written for the key, each tagged
  with its write timestamp for time-travel reads
- D) A content hash of the value, used to skip writing an entry when the
  same value is written for that key a second time

### Answer

B

### Why

The Bitcask paper defines the keydir as "a hash table that maps every key
in a Bitcask to a fixed-size structure giving the file, offset, and size of
the most recently written entry for that key." The values stay on disk; the
index only says where the newest one lives, which is why a read costs at
most one seek.

### Why not

- A) Confuses an index with a cache; Bitcask relies on the OS page cache for
  hot values and keeps only locations in the keydir.
- C) Old versions remain in the files until a merge, but the keydir points
  only at the newest entry; there is no version list.
- D) Imports content-addressed deduplication; every put is appended,
  whatever its value.

## data-intensive-L1-01-log-structured-storage-q02

```yaml
id: data-intensive-L1-01-log-structured-storage-q02
format: mcq
difficulty: 2
tags: [append-only, sequential-writes, immutability]
source: https://riak.com/assets/bitcask-intro.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

In a log-structured key-value store like Bitcask, updating a key appends a
new entry instead of overwriting the old one. What is the main reason?

### Options

- A) Filesystems do not allow a process to overwrite bytes in the middle of
  a file it has opened for writing, only to append
- B) Keeping every old value forever is what lets the store answer queries
  about the key's state at any earlier point in time
- C) Values are compressed as they are written, so an overwrite in place
  would rarely fit into the space of the older entry
- D) Appends are sequential writes that need no disk seek, and closed files
  are not modified again, which keeps crash recovery and backup simple

### Answer

D

### Why

The paper: "The active file is only written by appending, which means that
sequential writes do not require disk seeking," and a closed file "is
considered immutable and will never be opened for writing again." Immutable
files are why recovery needs no replay and a backup can copy files with any
tool.

### Why not

- A) Filesystems allow in-place writes at any offset; B-tree engines do
  exactly that. Append-only is a design choice, not a constraint.
- B) Old values are discarded by the merge process; Bitcask is not a
  history store.
- C) The paper states Bitcask does no compression at all.

## data-intensive-L1-01-log-structured-storage-q03

```yaml
id: data-intensive-L1-01-log-structured-storage-q03
format: mcq
difficulty: 1
tags: [tombstone, deletes, merge]
source: https://riak.com/assets/bitcask-intro.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

How does an append-only store like Bitcask delete a key?

### Options

- A) It appends a special tombstone entry for the key, and the next merge
  drops both the tombstone and the older values
- B) It removes the key from the in-memory keydir and immediately rewrites
  the data file without the key's old entries
- C) It seeks back to the key's latest entry in the data file and overwrites
  its bytes with zeros so that it cannot be read again
- D) It marks the whole data file holding the key as read-only, so that the
  merge process knows to skip that file next time

### Answer

A

### Why

"Deletion is simply a write of a special tombstone value, which will be
removed on the next merge." A delete is just another append, so it keeps
the write path sequential; the space comes back only when merge rewrites
the files.

### Why not

- B) Rewriting a data file on every delete would turn a cheap append into a
  full file copy; cleanup is deferred to merge.
- C) Overwriting in place breaks the rule that closed files are immutable.
- D) Closed files are already read-only; file mode does not express which
  keys were deleted.

## data-intensive-L1-01-log-structured-storage-q04

```yaml
id: data-intensive-L1-01-log-structured-storage-q04
format: what-breaks
difficulty: 2
tags: [keydir, memory-limit, capacity]
source: https://riak.com/assets/bitcask-intro.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

A team picks Bitcask for an event store that will hold 5 billion tiny
records, each under its own key, on nodes with 16 GB of RAM. What breaks
first as the key count grows?

### Scenario

Values average 40 bytes and keys average 24 bytes. Records are written once
and rarely updated.

### Options

- A) Each read needs more disk seeks as the key count grows, because the
  hash table must be walked on disk to find the entry
- B) The merge process stops reclaiming space, since write-once records
  produce no obsolete entries for it to remove
- C) The keydir, which needs an entry per key and must fit entirely in
  RAM, outgrows the node's memory
- D) Write throughput collapses once the files are large, because every
  append must keep the data file sorted by key

### Answer

C

### Why

The paper names the one predictable scaling limit: the keydir "grows by a
small amount with the number of keys and must fit entirely in RAM." Data
size is not the constraint (tests ran at 10x RAM); key count is. Billions
of tiny keys is the worst shape for a hash-indexed log.

### Why not

- A) The keydir is in memory and a read is at most one seek, whatever the
  number of keys.
- B) True that merge reclaims little here, but that is not a failure; there
  is simply nothing to reclaim.
- D) Bitcask files are unsorted appends; sorting is what SSTables add.

## data-intensive-L1-01-log-structured-storage-q05

```yaml
id: data-intensive-L1-01-log-structured-storage-q05
format: order-steps
difficulty: 2
tags: [write-path, segments, merge]
source: https://riak.com/assets/bitcask-intro.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

Put these events in the life of one Bitcask write in the order they happen.

### Steps

- A) The keydir is updated to point at the new entry's file, offset and size
- B) The merge process rewrites closed files, keeping only live entries and
  writing hint files
- C) The entry is appended to the active data file
- D) The active file reaches its size threshold, is closed, and becomes
  immutable

### Answer

C, A, D, B

### Why

The paper's sequence: an entry is appended to the active file; "after the
append completes" the keydir is updated; when the active file "meets a size
threshold it will be closed" and never written again; merge later works
only on those non-active files. Updating the keydir after the append means a
reader never follows a pointer to bytes that are not yet written.

## data-intensive-L1-01-log-structured-storage-q06

```yaml
id: data-intensive-L1-01-log-structured-storage-q06
format: mcq
difficulty: 2
tags: [merge, compaction, concurrency]
source: https://riak.com/assets/bitcask-intro.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

Bitcask's merge process only reads non-active (closed) data files. Why can
it run while the database keeps accepting writes?

### Options

- A) Writes are paused for the few milliseconds each merge takes, so merge and
  the writers do not actually overlap in time
- B) Closed files are not modified, so merge reads a stable input while new
  writes keep going to the separate active file
- C) Merge works on a full copy of the keydir, which it swaps back in
  atomically at the end, discarding writes that happened meanwhile
- D) The active file is kept only in memory until it closes, so there is no
  file on disk yet that merge could conflict with

### Answer

B

### Why

The merge "iterates over all non-active (i.e. immutable) files" and writes
new files with only the latest version of each key. Because its inputs are
immutable and writers only touch the active file, compaction needs no
coordination with the write path; this is the core payoff of log-structured
segments.

### Why not

- A) Merges of large files take far longer than milliseconds; pausing writes
  is exactly what the design avoids.
- C) Discarding concurrent writes would lose data; writes go to the active
  file and the keydir keeps pointing at them.
- D) The active file is a real on-disk file written by appending; it is not
  a memory buffer like an LSM memtable.

## data-intensive-L1-01-log-structured-storage-q07

```yaml
id: data-intensive-L1-01-log-structured-storage-q07
format: predict-output
difficulty: 1
tags: [keydir, offsets, latest-wins]
source: https://riak.com/assets/bitcask-intro.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

These entries were appended to an empty active file at the byte offsets
shown. What offset does the keydir hold for `cat` afterwards?

### Code

```text
offset  entry
0       put cat = 1
20      put dog = 7
40      put cat = 2
60      put cat = 3
80      put dog = 8
```

### Answer

`60`

### Why

Each put updates the keydir to the location of the most recently written
entry for that key. The last write to `cat` sits at offset 60; the entries
at 0 and 40 are now garbage that a later merge will drop.

## data-intensive-L1-01-log-structured-storage-q08

```yaml
id: data-intensive-L1-01-log-structured-storage-q08
format: debug-snippet
difficulty: 2
tags: [range-queries, hash-index, key-order]
source: https://riak.com/assets/bitcask-intro.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

This report over a Bitcask store gets slower as the store grows, even
though the range it asks for stays about 1,000 keys. What is the cause?

### Code

```python
# keys between user:1000 and user:2000, via the Bitcask keydir
results = []
for key in keydir:
    if "user:1000" <= key <= "user:2000":
        results.append(get(key))
```

### Options

- A) The keydir is a hash table with no key order, so a range can only be
  found by visiting every key in the store
- B) Every `get` inside the loop costs several disk seeks, because it has to
  walk the older data files for older versions
- C) String comparison in the `if` is the hot spot; comparing keys as
  integers would make the loop run in constant time
- D) The keydir is reloaded from the hint files on every loop iteration,
  which costs a full scan of each hint file per key

### Answer

A

### Why

A hash index answers "where is key k?" in O(1) but keeps no order between
keys, so "all keys from a to b" means a full walk of the keydir. Sorted
structures (SSTables, B-trees) answer the same range by seeking to the first
key and reading forward.

### Why not

- B) A get is one keydir lookup and at most one seek to the newest entry.
- C) Faster comparisons shave a constant; the loop still touches every key.
- D) Hint files are read only at startup to rebuild the keydir.

## data-intensive-L1-01-log-structured-storage-q09

```yaml
id: data-intensive-L1-01-log-structured-storage-q09
format: predict-output
difficulty: 2
tags: [merge, tombstone, compaction]
source: https://riak.com/assets/bitcask-intro.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

This is the full content of one closed data file, and no other file mentions
these keys. How many entries does the merged output contain?

### Code

```text
put cat = 1
put dog = 7
put cat = 2
delete dog      (tombstone)
put cat = 3
```

### Answer

`1` (the entry `cat = 3`)

### Why

Merge produces "a set of data files containing only the live or latest
versions of each present key," and tombstones are "removed on the next
merge." `cat` keeps only its latest value; `dog` has been deleted, so
neither its value nor its tombstone survives.

## data-intensive-L1-01-log-structured-storage-q10

```yaml
id: data-intensive-L1-01-log-structured-storage-q10
format: fill-blank
difficulty: 1
tags: [read-path, disk-seeks, keydir]
source: https://riak.com/assets/bitcask-intro.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

Fill in the worst-case number of disk seeks for a Bitcask read.

### Code

```python
def get(key):
    file_id, offset, size = keydir[key]      # in-memory hash lookup
    return read(file_id, offset, size)       # worst-case disk seeks: ____
```

### Answer

`1` (accepted: `one`)

### Why

The paper: reading a value "doesn't ever require more than a single disk
seek." The keydir lookup happens in RAM and returns the exact position, so
the only disk work is one positioned read, often served by the filesystem
cache instead.

## data-intensive-L1-01-log-structured-storage-q11

```yaml
id: data-intensive-L1-01-log-structured-storage-q11
format: mcq
difficulty: 2
tags: [lsm-tree, write-heavy, workload-fit]
source: https://www.cs.umb.edu/~poneil/lsmtree.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

The 1996 LSM-tree paper defers and batches index changes, cascading them
from a memory component to disk components. Which workload was it designed
for?

### Options

- A) Read-mostly tables whose point lookups need an immediate answer, where
  a B-tree's extra disk seeks on reads are the dominant cost
- B) Small tables that fit entirely in RAM, where a disk structure mostly
  serves as a crash-recovery copy of the in-memory data
- C) Tables of fixed-size records that are overwritten in place many times,
  where each update must reuse the same slot on disk
- D) Files with a high rate of inserts over a long period, where index
  inserts are more common than the finds that read them

### Answer

D

### Why

The abstract: the LSM-tree provides "low-cost indexing for a file
experiencing a high rate of record inserts (and deletes)," and "is most
useful in applications where index inserts are more common than finds." A
B-tree pays a random I/O per insert; batching inserts in memory and merging
them sequentially is what removes that cost.

### Why not

- A) The paper says the opposite: finds "requiring immediate response will
  lose I/O efficiency in some cases."
- B) Nothing about the design targets RAM-resident data; its whole point is
  cheaper disk I/O.
- C) In-place updates to fixed slots is the B-tree / heap-file model that
  the LSM-tree is contrasted against.

## data-intensive-L1-01-log-structured-storage-q12

```yaml
id: data-intensive-L1-01-log-structured-storage-q12
format: what-breaks
difficulty: 2
tags: [hint-files, startup, recovery]
source: https://riak.com/assets/bitcask-intro.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

A Bitcask node holding 500 GB of data files restarts, and an operator had
deleted all the hint files to save space. What happens?

### Scenario

The data files themselves are intact. Hint files are normally written next
to each data file by the merge process.

### Options

- A) All keys written since the last merge are lost, because the keydir only
  existed in memory and the hint files were its sole copy
- B) The node refuses to start until an operator runs a merge, since the
  keydir can only be loaded from hint files and not from data
- C) Startup is slow: the node scans every data file in full, values and
  all, to rebuild the in-memory keydir
- D) The node starts at once but serves each read by scanning data files
  from newest to oldest until the key turns up

### Answer

C

### Why

On open, Bitcask "scans all of the data files in a directory in order to
build a new keydir. For any data file that has a hint file, that will be
scanned instead for a much quicker startup time." Hint files hold positions
and sizes instead of values, so they are a startup optimisation, not the
source of truth.

### Why not

- A) The data files are the log; the paper notes "the data files and the
  commit log are the same thing," so nothing is lost.
- B) Hint files are optional per data file; missing ones fall back to a
  data-file scan.
- D) The keydir is always rebuilt before serving; reads never fall back to
  a log scan.
