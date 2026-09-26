---
lesson: data-intensive-L2-02-column-storage
title: Column-oriented storage
skill: data-intensive
track: storage-engines
level: L2
status: verified
version-pin: "DDIA 2nd ed. (O'Reilly, March 2026)"
question-count: 12
updated: 2026-09-26
---

## data-intensive-L2-02-column-storage-q01

```yaml
id: data-intensive-L2-02-column-storage-q01
format: mcq
difficulty: 2
tags: [oltp-vs-olap, column-storage, access-patterns]
source: https://parquet.apache.org/docs/concepts/
last-verified: 2026-09-26
status: verified
```

### Stem

A 120-column `sales` fact table gets two kinds of query. Which one gains the
most from storing the table column by column instead of row by row?

### Options

- A) Fetching one order by its primary key to show every one of its 120
  columns on an order detail page in the customer support tool
- B) Updating the status column of a single order when a courier scans the
  parcel, many thousands of times per minute across all orders
- C) Inserting each new order as it is placed, one row at a time, with all
  120 columns present in the insert statement sent by the checkout
- D) Summing `amount` grouped by `region` over a billion rows, which reads two
  of the 120 columns but touches every row in the table

### Answer

D

### Why

A columnar file stores each column's values together; Parquet guarantees a
column chunk is "contiguous in the file." A query touching 2 of 120 columns
reads roughly 2/120 of the bytes, over many rows: the analytic (OLAP) shape.
Whole-row reads and single-row writes are the transactional (OLTP) shape that
row storage serves better.

### Why not

- A) Reassembling all 120 columns of one row means a read per column; row
  storage fetches the row in one place.
- B) A single-row update touches one value in a column file that is normally
  compressed and immutable; this is OLTP work.
- C) Row-at-a-time inserts scatter one write across 120 column files; column
  stores want large batches instead.

## data-intensive-L2-02-column-storage-q02

```yaml
id: data-intensive-L2-02-column-storage-q02
format: debug-snippet
difficulty: 2
tags: [column-pruning, select-star, parquet]
source: https://parquet.apache.org/docs/concepts/
last-verified: 2026-09-26
status: verified
```

### Stem

An analyst's query over a 200-column Parquet dataset reads 1.8 TB, although
the report only shows each user's event count. What is the fix?

### Code

```sql
SELECT *
FROM events
WHERE event_date = DATE '2026-09-01';
-- the report then counts rows per user_id in Python
```

### Options

- A) Add an index on `event_date`, since Parquet files are read in full unless
  an index outside the file lists the matching rows for it
- B) Select only `user_id` and do the counting in SQL, since a columnar
  reader skips every column chunk that the query does not reference
- C) Convert the dataset to CSV first, since text files can be split by line
  and scanned in parallel far more easily than binary Parquet files can
- D) Raise the row group size so each row group spans a whole day, since a
  query then reads a single row group rather than many small row groups

### Answer

B

### Why

Each row group holds "a column chunk for each column," and column chunks are
contiguous, so a reader fetches only the chunks for referenced columns.
`SELECT *` asks for all 200, which throws away the main advantage of columnar
storage. Selecting `user_id` (and filtering on `event_date`) reads two columns.

### Why not

- A) Parquet readers can already skip whole columns; the problem is that
  this query asks for all of them.
- C) CSV is a row format; it forces every column to be read and parsed.
- D) Row group size changes how rows are grouped, not how many columns are
  read.

## data-intensive-L2-02-column-storage-q03

```yaml
id: data-intensive-L2-02-column-storage-q03
format: predict-output
difficulty: 2
tags: [run-length-encoding, sort-order, compression]
source: https://parquet.apache.org/docs/file-format/data-pages/encodings/
last-verified: 2026-09-26
status: verified
```

### Stem

Run-length encoding stores one entry per run of equal values. What does this
print: the number of runs before and after sorting the column?

### Code

```python
from itertools import groupby
col = ["FR", "DE", "FR", "DE", "DE", "FR", "DE"]
print(len(list(groupby(col))), len(list(groupby(sorted(col)))))
```

### Answer

`6 2`

### Why

Unsorted, the values change almost every row (FR|DE|FR|DE DE|FR|DE, six
runs); sorted, they collapse into two runs. Parquet's RLE/bit-packing hybrid
exists "to more efficiently store repeated values," so the sort order a column
store chooses directly decides how well its columns compress.

### Verified-output

```text
6 2
```

docker python:3.12 (Python 3.12.14)

## data-intensive-L2-02-column-storage-q04

```yaml
id: data-intensive-L2-02-column-storage-q04
format: mcq
difficulty: 3
tags: [sort-key, cardinality, compression]
source: https://clickhouse.com/docs/guides/best-practices/sparse-primary-indexes
last-verified: 2026-09-26
status: verified
```

### Stem

A ClickHouse MergeTree table is sorted by `(UserID, IsRobot)`. `IsRobot` has 2
distinct values and `UserID` has millions. What does the ClickHouse guide
recommend about the order of these key columns?

### Options

- A) Put `UserID` first, since the column with the most distinct values makes
  the most selective prefix, and selectivity is what compresses best
- B) Keep the order the queries filter in, since key column order changes
  query speed but has no effect on how well the columns compress
- C) Put `IsRobot` first, since ordering key columns by ascending cardinality
  clusters similar values on disk and improves compression
- D) Put `IsRobot` last and add a hash of `UserID` in front of it, which
  spreads rows evenly across the table's granules to help compression

### Answer

C

### Why

The guide advises ordering primary key columns by cardinality in ascending
order. With the low-cardinality column first, rows sharing its value are
contiguous, so the following columns are also locally sorted and compress far
better. The guide's worked example shows a large drop in compressed column
size from reordering the key columns alone.

### Why not

- A) Mixes up index selectivity with compression; a high-cardinality first
  column leaves the columns after it effectively unsorted.
- B) The sorting key decides physical order, which drives both compression
  and granule skipping.
- D) Hashing a key destroys locality, the opposite of what compression
  needs.

## data-intensive-L2-02-column-storage-q05

```yaml
id: data-intensive-L2-02-column-storage-q05
format: what-breaks
difficulty: 3
tags: [sparse-index, key-order, granule-skipping]
source: https://clickhouse.com/docs/guides/best-practices/sparse-primary-indexes
last-verified: 2026-09-26
status: verified
```

### Stem

A ClickHouse table is sorted by `(UserID, URL)`, and `UserID` has very high
cardinality. A new dashboard filters only on `URL`. What happens to its
queries?

### Scenario

The table has billions of rows; there is no other index or projection on
`URL`.

### Options

- A) They read almost every granule, because `URL` is sorted only inside each
  `UserID`, so the index can exclude hardly any granules for a `URL`
- B) They use binary search on `URL` just as they would on `UserID`, because
  the sparse index covers all key columns with the same efficiency
- C) They fail with an error, because a MergeTree query must filter on the
  first key column before any later key column can be used in it
- D) They are fast at first but slow down as merges run, because merges
  re-sort the parts by `UserID` alone and discard the order of `URL`

### Answer

A

### Why

The guide: binary search applies to the first key column; later columns use
"generic exclusion search," which works well only when the columns before them
have low cardinality. With a unique-ish `UserID` first, each granule spans many
`URL` values, so almost none can be ruled out.

### Why not

- B) Only the first key column gets binary search; later columns depend on
  their predecessors.
- C) Filtering on any column is allowed; it just may not use the index well.
- D) Merges preserve the full sorting key; they do not drop later columns.

## data-intensive-L2-02-column-storage-q06

```yaml
id: data-intensive-L2-02-column-storage-q06
format: cloze-config
difficulty: 2
tags: [sparse-index, granules, mergetree]
source: https://clickhouse.com/docs/guides/best-practices/sparse-primary-indexes
last-verified: 2026-09-26
status: verified
```

### Stem

A ClickHouse MergeTree sparse primary index keeps one mark per granule. Fill in
the default granule size in rows.

### Config

```sql
CREATE TABLE hits (UserID UInt64, URL String, EventTime DateTime)
ENGINE = MergeTree
ORDER BY (UserID, URL)
SETTINGS index_granularity = ____;
```

### Answer

`8192`

### Why

Instead of one index entry per row, ClickHouse keeps "one index entry (known as
a 'mark') per group of rows (called 'granule')," 8,192 rows by default. That
keeps the whole index small enough for memory, at the cost of reading at least
one full granule per match.

## data-intensive-L2-02-column-storage-q07

```yaml
id: data-intensive-L2-02-column-storage-q07
format: mcq
difficulty: 2
tags: [writes, parts, background-merges]
source: https://clickhouse.com/docs/engines/table-engines/mergetree-family/mergetree
last-verified: 2026-09-26
status: verified
```

### Stem

Column files are sorted and compressed, so writing one row in place would mean
rewriting each column file. How does ClickHouse's MergeTree accept inserts
anyway?

### Options

- A) It appends each new row to the end of every column file and re-sorts all
  of the files in a background job once each night, while queries pause
- B) Each insert writes a new sorted part, and a background process merges
  parts into larger ones, much as an LSM-tree compacts its SSTables
- C) It holds inserts in a row-oriented side table, and every query reads that
  side table in full along with the column files, until it is purged
- D) It decompresses the affected column blocks, updates them in place and
  compresses them again, which is cheap since compressed blocks are small

### Answer

B

### Why

The MergeTree docs: "Insert operations create table parts which are merged by a
background process with other table parts," and data within each part is sorted
by the sorting key. Immutable sorted parts plus background merges is the same
write strategy as an LSM-tree, applied to column files.

### Why not

- A) Appending unsorted rows would break the sort order the sparse index
  depends on; there is no nightly re-sort.
- C) Some column stores do buffer writes in a row store, but MergeTree
  writes a new sorted part per insert.
- D) In-place block rewrites are what the part-and-merge design avoids.

## data-intensive-L2-02-column-storage-q08

```yaml
id: data-intensive-L2-02-column-storage-q08
format: what-breaks
difficulty: 3
tags: [small-inserts, too-many-parts, batching]
source: https://clickhouse.com/docs/best-practices/selecting-an-insert-strategy
last-verified: 2026-09-26
status: verified
```

### Stem

A service writes each tracking event to ClickHouse as its own synchronous
`INSERT` of one row, about 3,000 inserts per second. What breaks?

### Scenario

The events table uses MergeTree. Nothing batches the inserts on the client or
the server.

### Options

- A) Nothing: MergeTree collects single-row inserts in memory and writes them
  out as one part per second, whatever rate the client uses
- B) Queries return rows out of order, since parts written this quickly are
  not sorted by the table's key until the next merge completes
- C) Disk usage grows tenfold, since each one-row part is stored without any
  compression until the background merge can recompress it
- D) Each insert creates a new part, and background merges fall behind, so
  parts pile up and inserts start failing with "too many parts"

### Answer

D

### Why

ClickHouse's insert guide: each insert creates a part, and "sending too many
insert queries per second can lead to situations where the background merging
can't keep up with the number of new parts," causing "too many parts" errors.
It recommends batches of at least 1,000 rows, ideally 10,000–100,000, or
asynchronous inserts.

### Why not

- A) Server-side batching needs asynchronous inserts (or a Buffer table), and
  the scenario rules both out.
- B) Each part is sorted by the key when written; result order is a query
  matter, not a merge matter.
- C) Parts are compressed when written; the problem is their number, not
  missing compression.

## data-intensive-L2-02-column-storage-q09

```yaml
id: data-intensive-L2-02-column-storage-q09
format: mcq
difficulty: 2
tags: [parquet, footer, single-pass-write]
source: https://parquet.apache.org/docs/file-format/
last-verified: 2026-09-26
status: verified
```

### Stem

A Parquet file keeps its metadata, including where each column chunk starts,
in a footer at the end of the file. Why at the end?

### Options

- A) So a writer can stream the data out in a single pass and record the
  offsets only once it knows them, after the data has been written
- B) So readers can start decoding rows before the metadata arrives, since
  each column chunk contains its own full copy of the file's schema
- C) So a file can be appended to later by moving the footer further back,
  which lets new row groups join the file without rewriting it
- D) So the footer can be left out of a file when it is small, since a
  reader can scan the pages to rebuild the metadata if it is missing

### Answer

A

### Why

The format spec: "File metadata is written after the data to allow for single
pass writing." Column chunk offsets are unknown until the chunks exist; a
header would force the writer to buffer the whole file or seek back. Readers
pay one extra read: the fixed-size tail gives the footer's length, then the
footer.

### Why not

- B) Readers need the footer first to locate chunks; chunks do not repeat
  the schema.
- C) Parquet files are written once; adding data means writing new files.
- D) The footer is mandatory; without it a reader cannot find the data.

## data-intensive-L2-02-column-storage-q10

```yaml
id: data-intensive-L2-02-column-storage-q10
format: mcq
difficulty: 3
tags: [parquet, pages, compression-unit]
source: https://parquet.apache.org/docs/concepts/
last-verified: 2026-09-26
status: verified
```

### Stem

A Parquet reader needs one value from one column in one row group. What is the
smallest unit it must decompress to get that value?

### Options

- A) The whole column chunk, because a chunk is compressed as one stream from
  its first value to its last and cannot be entered anywhere else
- B) The whole row group, because the row group is the unit of compression,
  with every column in it compressed together as a single block
- C) The page that holds the value, because a page is the indivisible unit of
  compression and encoding inside each column chunk of the file
- D) Only the value itself, because Parquet compresses each value separately
  so that any single cell can be decoded without touching the others

### Answer

C

### Why

Parquet's concepts: "Column chunks are divided up into pages. A page is
conceptually an indivisible unit (in terms of compression and encoding)." Pages
are the trade-off point: big enough to compress well, small enough that a point
read does not decompress a whole chunk.

### Why not

- A) A chunk is split into pages exactly so that it is not one opaque
  stream.
- B) A row group is a logical horizontal slice with "no physical structure
  that is guaranteed"; columns in it are compressed separately.
- D) Per-value compression would forfeit almost all of the gain that
  similar neighbouring values provide.

## data-intensive-L2-02-column-storage-q11

```yaml
id: data-intensive-L2-02-column-storage-q11
format: what-breaks
difficulty: 3
tags: [dictionary-encoding, high-cardinality, parquet]
source: https://parquet.apache.org/docs/file-format/data-pages/encodings/
last-verified: 2026-09-26
status: verified
```

### Stem

A team expects dictionary encoding to shrink every Parquet column. One column
holds a random UUID per row. What happens to that column?

### Scenario

A row group holds several million rows, so several million distinct UUIDs.

### Options

- A) The UUID column compresses the best of all the columns, because the
  dictionary gives every UUID a small integer id stored in its place
- B) The writer fails the file, because a dictionary-encoded column may not
  have more distinct values than the configured dictionary page size
- C) The dictionary stays but spills into the data pages, so each value is
  written twice, once in the dictionary and once as a plain value
- D) The dictionary grows too big, so the writer falls back to plain encoding
  for that column, and dictionary encoding gives it no saving

### Answer

D

### Why

The encodings spec: "If the dictionary grows too big, whether in size or number
of distinct values, the encoding will fall back to the plain encoding." A
dictionary pays off only when values repeat; with every value unique, the
dictionary would be as large as the data plus the ids.

### Why not

- A) With no repeats, ids save nothing, since the dictionary must still hold
  every UUID once.
- B) Overflowing the dictionary triggers a fallback, not an error.
- C) The fallback switches encodings; it does not store values twice.

## data-intensive-L2-02-column-storage-q12

```yaml
id: data-intensive-L2-02-column-storage-q12
format: order-steps
difficulty: 2
tags: [sparse-index, query-execution, granules]
source: https://clickhouse.com/docs/guides/best-practices/sparse-primary-indexes
last-verified: 2026-09-26
status: verified
```

### Stem

Order how ClickHouse answers `SELECT count() FROM hits WHERE UserID = 749927693`
on a table sorted by `UserID`.

### Steps

- A) Read only the selected granules from the `UserID` column file
- B) Binary-search the in-memory primary index marks for the key range
- C) Decompress those granules and filter their rows for the exact value
- D) Pick the candidate granules whose mark range may contain the value

### Answer

B, D, A, C

### Why

The sparse index maps marks to granules, not rows, so the index can only
narrow the search to candidate granules; the exact match happens after those
granules are read and decompressed. Reading one column file for one granule
range is why such a query touches a tiny fraction of the table.
