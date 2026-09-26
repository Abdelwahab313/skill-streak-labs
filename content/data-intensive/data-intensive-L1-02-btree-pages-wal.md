---
lesson: data-intensive-L1-02-btree-pages-wal
title: B-trees, pages & the write-ahead log
skill: data-intensive
track: storage-engines
level: L1
status: verified
version-pin: "DDIA 2nd ed. (O'Reilly, March 2026)"
question-count: 12
updated: 2026-09-26
---

## data-intensive-L1-02-btree-pages-wal-q01

```yaml
id: data-intensive-L1-02-btree-pages-wal-q01
format: mcq
difficulty: 1
tags: [btree, leaf-pages, structure]
source: https://www.postgresql.org/docs/17/btree.html
last-verified: 2026-09-26
status: verified
```

### Stem

In a PostgreSQL 17 B-tree index, which pages hold the index tuples that
point at table rows?

### Options

- A) The root page, which holds every key in the index while the pages below
  it only cache the hottest keys for faster lookups
- B) Every page at every level, so that a lookup can stop at the first page
  whose key range happens to contain the search key
- C) The leaf pages on the lowest level; all levels above them are internal
  pages that only route the search downwards
- D) A separate unsorted overflow file, which the tree's pages reference once
  the sorted part of the index has become full

### Answer

C

### Why

PostgreSQL's B-tree docs: "Leaf pages are the pages on the lowest level of
the tree. All other levels consist of internal pages. Each leaf page contains
tuples that point to table rows." Every lookup therefore descends the same
number of levels, which is what makes B-tree lookup cost predictable.

### Why not

- A) The root is one page; it cannot hold a large index. It routes to
  children like any internal page.
- B) Internal pages hold separator keys and downlinks, not row pointers, so
  a lookup always continues to a leaf.
- D) There is no unsorted overflow area; a full page is handled by a split.

## data-intensive-L1-02-btree-pages-wal-q02

```yaml
id: data-intensive-L1-02-btree-pages-wal-q02
format: mcq
difficulty: 2
tags: [page-split, btree, inserts]
source: https://www.postgresql.org/docs/17/btree.html
last-verified: 2026-09-26
status: verified
```

### Stem

A B-tree insert targets a leaf page that has no room left for the new tuple.
What does the index do?

### Options

- A) Splits the page: part of its items move to a new page, and a downlink to
  the new page is added to the parent, which may split in turn
- B) Writes the tuple into an in-memory buffer and merges it into the leaf
  page later, when a background compaction next runs
- C) Chains an overflow page after the full leaf and keeps adding tuples to
  that chain, leaving the parent page untouched
- D) Rebuilds the whole index from the table in the background, serving
  lookups from the old copy until the rebuild completes

### Answer

A

### Why

"A page split operation makes room for items that originally belonged on the
overflowing page by moving a portion of the items to a new page," and it must
"insert a new downlink to the new page in the parent page, which may cause
the parent to split in turn." Splits cascading up are how the tree stays
balanced as it grows.

### Why not

- B) Buffering writes and merging later is the LSM-tree approach, not a
  B-tree's.
- C) Overflow chains would make some lookups longer than others; B-trees
  split instead to keep all leaves at the same depth.
- D) A rebuild per full page would be absurdly expensive; the split is a
  local change of a few pages.

## data-intensive-L1-02-btree-pages-wal-q03

```yaml
id: data-intensive-L1-02-btree-pages-wal-q03
format: what-breaks
difficulty: 2
tags: [page-split, crash-safety, wal]
source: https://www.postgresql.org/docs/17/wal-intro.html
last-verified: 2026-09-26
status: verified
```

### Stem

A toy storage engine updates B-tree pages in place and keeps no log. It
crashes in the middle of a page split. What breaks?

### Scenario

The new right-hand page reached disk; the parent page that should gain a
downlink to it did not.

### Options

- A) Nothing is lost: the next insert into that range notices the missing
  downlink and repairs the parent page on its own
- B) The index is left inconsistent: keys moved to the new page are
  unreachable from the parent, with no record to redo the split
- C) Only the half-written new page is lost; the keys on it still exist on
  the old page, which the split had not yet modified
- D) The engine will not reopen the file until a full index rebuild, since
  its page checksums are invalid after any crash mid-write

### Answer

B

### Why

A split touches several pages that must change together. Without a log, a
crash between those writes leaves a structure that no single page can
repair. PostgreSQL's answer is write-ahead logging: changes reach data files
"only after those changes have been logged," so recovery can redo them.

### Why not

- A) A lookup follows downlinks; with the downlink missing, the next insert
  cannot see the orphaned page, let alone repair it.
- C) A split moves items off the old page; they are not kept in both places.
- D) The stated failure is lost structure, not a checksum refusal; a toy
  engine with no log has no mechanism that would even detect the problem.

## data-intensive-L1-02-btree-pages-wal-q04

```yaml
id: data-intensive-L1-02-btree-pages-wal-q04
format: order-steps
difficulty: 1
tags: [btree-lookup, index-scan, heap]
source: https://www.postgresql.org/docs/17/btree.html
last-verified: 2026-09-26
status: verified
```

### Stem

Order the steps of a PostgreSQL B-tree index lookup for one key, from the
first page read to the row.

### Steps

- A) Follow the matching tuple's pointer to the row in the table
- B) Read the root page and pick the downlink whose key range covers the key
- C) Reach the leaf page and find the index tuple with the key
- D) Descend through internal pages, following downlinks level by level

### Answer

B, D, C, A

### Why

Internal pages only route the search; leaf pages hold the tuples, and "each
leaf page contains tuples that point to table rows." The index itself does
not store the row, so the last step is a separate read of the table.

## data-intensive-L1-02-btree-pages-wal-q05

```yaml
id: data-intensive-L1-02-btree-pages-wal-q05
format: predict-output
difficulty: 2
tags: [fanout, tree-depth, btree]
source: https://www.postgresql.org/docs/17/btree.html
last-verified: 2026-09-26
status: verified
```

### Stem

Each internal page holds up to 500 downlinks, and there are three levels
below the root. What does this print, as an upper bound on leaf pages?

### Code

```python
fanout = 500          # downlinks per internal page
levels_below_root = 3 # root -> internal -> internal -> leaf
leaf_pages = fanout ** levels_below_root
print(leaf_pages)
```

### Answer

`125000000`

### Why

The number of reachable leaves grows by a factor of the fanout per level, so
depth grows only logarithmically with data size: four page reads reach any of
125 million leaf pages. That is why multi-level B-trees stay shallow and
lookup cost barely moves as a table grows.

### Verified-output

```text
125000000
```

docker python:3.12 (Python 3.12.14)

## data-intensive-L1-02-btree-pages-wal-q06

```yaml
id: data-intensive-L1-02-btree-pages-wal-q06
format: mcq
difficulty: 2
tags: [wal, in-place-updates, append-only]
source: https://www.postgresql.org/docs/17/wal-intro.html
last-verified: 2026-09-26
status: verified
```

### Stem

A B-tree engine needs a write-ahead log for crash safety, while an
append-only store like Bitcask gets by without a separate one. What is the
difference that explains this?

### Options

- A) B-tree engines are built for bigger datasets, and only large datasets
  need a log to recover within an acceptable amount of time
- B) Append-only stores rely on replication to other nodes for durability,
  so they skip local crash recovery on each node altogether
- C) A WAL is only required for secondary indexes, and append-only stores do
  not support secondary indexes at all in their design
- D) A B-tree overwrites pages in place, so a crash mid-write can leave
  pages half-changed; an append-only file is itself the log

### Answer

D

### Why

In-place page updates mean a crash can interrupt a multi-page change, and the
only way back is to redo it from a log that was made durable first. An
append-only store never modifies written bytes, so its data files double as
the log; the Bitcask paper notes "the data files and the commit log are the
same thing."

### Why not

- A) Dataset size is not the reason; even a one-page B-tree can tear.
- B) Bitcask recovers locally from its own files; replication is a separate
  concern.
- C) PostgreSQL logs changes to tables and every index type; WAL is not an
  index-only feature.

## data-intensive-L1-02-btree-pages-wal-q07

```yaml
id: data-intensive-L1-02-btree-pages-wal-q07
format: cloze-config
difficulty: 2
tags: [full-page-writes, torn-pages, postgresql-conf]
source: https://www.postgresql.org/docs/17/runtime-config-wal.html
last-verified: 2026-09-26
status: verified
```

### Stem

Name the PostgreSQL 17 setting that writes a page's entire content to WAL on
its first modification after a checkpoint, so a torn page can be restored.

### Config

```ini
# postgresql.conf
____ = on
```

### Answer

`full_page_writes`

### Why

The docs: with this on, the server "writes the entire content of each disk
page to WAL during the first modification of that page after a checkpoint,"
because a page write interrupted by an OS crash can leave "a mix of old and
new data" that row-level WAL records cannot repair. The default is `on`.

## data-intensive-L1-02-btree-pages-wal-q08

```yaml
id: data-intensive-L1-02-btree-pages-wal-q08
format: what-breaks
difficulty: 2
tags: [full-page-writes, torn-pages, recovery]
source: https://www.postgresql.org/docs/17/runtime-config-wal.html
last-verified: 2026-09-26
status: verified
```

### Stem

To cut WAL volume, a team sets `full_page_writes = off` on PostgreSQL 17
storage that can tear an 8 kB page write. The OS crashes mid-checkpoint.
What breaks?

### Scenario

The storage writes in 4 kB units, so an 8 kB page write can be half done
when power is lost.

### Options

- A) Some pages may be left half old and half new, and replaying row-level
  WAL cannot rebuild them, so data is silently corrupted
- B) Recovery takes longer but ends up correct, because the WAL still holds
  every row change made since the last completed checkpoint
- C) The server refuses to start, since it requires full-page images in WAL
  to be present before any crash recovery can begin
- D) Only transactions still in flight at the moment of the crash are lost,
  which is the same outcome as with the setting on

### Answer

A

### Why

A WAL record describes a change to a page; replaying it assumes the page on
disk is otherwise intact. The docs warn that a torn page mixes old and new
data, and "the row-level change data normally stored in WAL will not be
enough to completely restore such a page." Full-page images give recovery a
known-good starting copy.

### Why not

- B) Row-level records applied to a torn page produce garbage, not a
  correct page; the extra time buys nothing.
- C) PostgreSQL permits running with the setting off; it does not detect
  the risk at startup.
- D) Committed data on torn pages is at risk too, which is the whole point
  of the setting.

## data-intensive-L1-02-btree-pages-wal-q09

```yaml
id: data-intensive-L1-02-btree-pages-wal-q09
format: mcq
difficulty: 1
tags: [wal, commit, durability]
source: https://www.postgresql.org/docs/17/wal-intro.html
last-verified: 2026-09-26
status: verified
```

### Stem

With write-ahead logging, what must reach durable storage before PostgreSQL
can report a transaction as committed?

### Options

- A) Every data page and index page that the transaction modified, each
  flushed to its own data file on disk
- B) Only the changed table pages; index pages can be rebuilt from the table
  after a crash, so they are flushed lazily
- C) Only the WAL records describing the transaction's changes; the changed
  data pages can be written out later
- D) A checkpoint record, which forces all dirty pages in shared buffers to
  disk as part of each commit

### Answer

C

### Why

The docs: "only the WAL file needs to be flushed to disk to guarantee that a
transaction is committed, rather than every data file changed by the
transaction." The WAL is written sequentially, so one sequential flush
replaces many random page writes; after a crash, unwritten page changes are
redone from the WAL.

### Why not

- A) This is the no-WAL approach that WAL exists to avoid.
- B) PostgreSQL logs index changes too; indexes are not rebuilt on recovery.
- D) Checkpoints happen periodically, not per commit; forcing one each time
  would erase WAL's benefit.

## data-intensive-L1-02-btree-pages-wal-q10

```yaml
id: data-intensive-L1-02-btree-pages-wal-q10
format: predict-output
difficulty: 1
tags: [page-size, block-size, storage-unit]
source: https://www.postgresql.org/docs/17/storage-page-layout.html
last-verified: 2026-09-26
status: verified
```

### Stem

On a default build of PostgreSQL 17 (the `postgres:17` image), what does this
print?

### Code

```console
$ psql -U postgres -tAc 'SHOW block_size'
```

### Answer

`8192`

### Why

"Every table and index is stored as an array of pages of a fixed size
(usually 8 kB)." The page is the unit a B-tree reads, writes and splits, so
changing a single small row still rewrites at least one whole 8 kB page.

### Verified-output

```text
8192
```

docker postgres:17 (PostgreSQL 17.11)

## data-intensive-L1-02-btree-pages-wal-q11

```yaml
id: data-intensive-L1-02-btree-pages-wal-q11
format: mcq
difficulty: 2
tags: [range-scan, sibling-links, btree]
source: https://www.postgresql.org/docs/17/btree.html
last-verified: 2026-09-26
status: verified
```

### Stem

A PostgreSQL range scan has read the last matching tuple on one leaf page.
How does it reach the next leaf page?

### Options

- A) It returns to the root and descends again with the last key it saw, so
  every leaf page costs a full walk from the root down
- B) It follows the page's link to its right sibling, since each level of the
  tree is a doubly linked list of pages
- C) It reads the page stored next to the current one in the index file, as
  a B-tree keeps its leaf pages in key order on disk
- D) It asks the parent page for the next downlink, which forces the scan to
  hold a lock on that parent page for the whole range

### Answer

B

### Why

The docs: "each level of the tree can be used as a doubly-linked list of
pages," so every page links to its left and right neighbours on the same
level. A range scan descends once to the first key, then walks the leaf
level sideways.

### Why not

- A) Re-descending per page would work but wastes reads; the sibling links
  exist to avoid it.
- C) Splits allocate new pages wherever space is free, so leaf pages are not
  kept in physical key order.
- D) The scan does not go back through the parent; sibling links let it
  move between leaves directly.

## data-intensive-L1-02-btree-pages-wal-q12

```yaml
id: data-intensive-L1-02-btree-pages-wal-q12
format: debug-snippet
difficulty: 2
tags: [wal-rule, write-ordering, durability]
source: https://www.postgresql.org/docs/17/wal-intro.html
last-verified: 2026-09-26
status: verified
```

### Stem

A toy engine claims write-ahead logging. Which change fixes its crash-safety
bug?

### Code

```python
def update(page_id, change):
    page = buffer_pool[page_id]
    page.apply(change)
    disk.write_page(page_id, page)          # step 1
    wal.append(("update", page_id, change))
    wal.fsync()                             # step 2
```

### Options

- A) Move `wal.fsync()` to the end of each transaction instead of every
  update, so the log is flushed less often under a heavy load
- B) Call `disk.fsync()` right after step 1 as well, so the data page is
  known to be durable before the engine writes its log record
- C) Keep the order but add a checksum to each page, so that recovery can
  spot the pages that step 1 wrote and skip replaying them
- D) Append and fsync the WAL record before the page is written, so no
  change reaches the data file ahead of its own log record

### Answer

D

### Why

The WAL rule is an ordering rule: "changes to data files ... must be written
only after those changes have been logged." Here a crash between step 1 and
step 2 leaves a changed page with no log record, so recovery cannot redo or
reason about it. Flushing the log first is the whole contract.

### Why not

- A) Batching fsyncs is a real optimisation (group commit) but leaves the
  wrong order in place.
- B) Syncing the page sooner makes the unlogged change more permanent; the
  log is still missing.
- C) A checksum can detect a bad page but cannot rebuild the change that
  was never logged.
