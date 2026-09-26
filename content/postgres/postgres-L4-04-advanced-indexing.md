---
lesson: postgres-L4-04-advanced-indexing
title: "Advanced indexing (GIN, BRIN, partial)"
skill: postgres
track: performance-indexing
level: L4
status: verified
version-pin: "PostgreSQL 16/17"
question-count: 12
updated: 2026-09-26
---

## postgres-L4-04-advanced-indexing-q01

```yaml
id: postgres-L4-04-advanced-indexing-q01
format: mcq
difficulty: 4
tags: [gin, jsonb-path-ops, operator-classes]
source: https://www.postgresql.org/docs/17/datatype-json.html
last-verified: 2026-09-26
status: verified
```

### Stem

A `jsonb` column is queried exclusively with containment (`@>`). Compared to the default `jsonb_ops`, what does building the GIN index with `jsonb_path_ops` trade away for its smaller size and faster containment searches?

### Options

- A) The ability to index documents nested more than three levels deep — `jsonb_path_ops` truncates deeper paths before hashing them, so containment probes below that depth fall back to heap rechecks
- B) Support for the key-existence operators (`?`, `?|`, `?&`) — `jsonb_path_ops` indexes only hashed paths, so it can serve `@>` (and jsonpath operators) but not "does this key exist"
- C) Crash safety — `jsonb_path_ops` indexes are unlogged
- D) Support for multi-column indexes

### Answer

B

### Why

`jsonb_path_ops` stores one hash per path-to-value instead of separate entries for every key and value, which makes it smaller and more selective for containment — but key-existence operators cannot be answered from path hashes, so `?`/`?|`/`?&` need the default `jsonb_ops` (or an expression index). Choosing the operator class is committing to a query shape.

### Why not

- A) Nesting depth is unlimited for both; paths of any depth hash fine.
- C) Logging is a table/index persistence property (`UNLOGGED`), unrelated to operator class.
- D) Multi-column support is an access-method property; both opclasses live in single- or multi-column GIN indexes alike.

## postgres-L4-04-advanced-indexing-q02

```yaml
id: postgres-L4-04-advanced-indexing-q02
format: what-breaks
difficulty: 5
tags: [gin, fastupdate, pending-list]
source: https://www.postgresql.org/docs/17/gin.html
last-verified: 2026-09-26
status: verified
```

### Stem

A search endpoint backed by a GIN index is usually 5 ms but degrades to 300 ms during ingest bursts, recovering after autovacuum. What mechanism explains this?

### Scenario

GIN index with default storage parameters (`fastupdate = on`); heavy INSERT traffic; autovacuum eventually visits the table.

### Options

- A) Searches block on the inserts' row locks until vacuum clears them
- B) The visibility map goes stale, forcing heap fetches for every match
- C) fastupdate queues new entries in an unsorted pending list that every search must scan; the list grows during bursts and shrinks when vacuum/autoanalyze merges it into the index
- D) The GIN entry tree becomes progressively unbalanced under heavy insert bursts, and autovacuum's periodic rebalancing pass afterward is what restores search performance to its baseline

### Answer

C

### Why

With `fastupdate` on (the default), GIN defers the many per-key insertions by appending to a pending list; entries move to the main structure when the table is vacuumed or autoanalyzed, when `gin_clean_pending_list()` is called, or when the list exceeds `gin_pending_list_limit` (default 4MB). Searches must scan the whole pending list linearly on top of the regular index — so search latency tracks pending-list size, and an insert that trips the limit pays a foreground cleanup. Remedies: more aggressive autovacuum, a smaller per-index `gin_pending_list_limit`, or `fastupdate = off` for consistent latency at higher per-insert cost.

### Why not

- A) Readers never block on writers' row locks in MVCC; the slowdown is extra index scanning, not lock waits.
- B) Stale visibility maps hurt index-only scans; GIN containment searches fetch the heap anyway, and the periodic sawtooth matches pending-list cleanup, not VM decay.
- D) GIN's entry tree is a B-tree that stays balanced; no rebalancing pass exists.

## postgres-L4-04-advanced-indexing-q03

```yaml
id: postgres-L4-04-advanced-indexing-q03
format: fill-blank
difficulty: 4
tags: [gin, jsonb-path-ops]
source: https://www.postgresql.org/docs/17/datatype-json.html
last-verified: 2026-09-26
status: verified
```

### Stem

Only `@>` containment queries will ever hit this index, and it must be as small and fast as possible. Complete the definition with the non-default operator class.

### Code

```sql
CREATE INDEX docs_payload_idx ON docs USING gin (payload ____);
```

### Answer

`jsonb_path_ops`

### Why

Naming an operator class after the column overrides the default (`jsonb_ops`). `jsonb_path_ops` builds hash-of-path entries, giving a smaller index and better containment performance, at the cost of not supporting key-existence operators.

## postgres-L4-04-advanced-indexing-q04

```yaml
id: postgres-L4-04-advanced-indexing-q04
format: cloze-config
difficulty: 4
tags: [brin, pages-per-range]
source: https://www.postgresql.org/docs/17/sql-createindex.html
last-verified: 2026-09-26
status: verified
```

### Stem

A BRIN index on an append-only log should summarize finer-grained ranges than the default 128 heap pages, making range scans skip more blocks. Complete the storage parameter.

### Config

```sql
CREATE INDEX logs_ts_brin ON logs USING brin (created_at)
  WITH (____ = 32);
```

### Answer

`pages_per_range`

### Why

`pages_per_range` (default 128) sets how many table blocks one BRIN summary covers. Smaller ranges mean a larger index but tighter min/max bounds per range, so fewer false-positive block reads on selective range queries — the core BRIN size/precision dial.

## postgres-L4-04-advanced-indexing-q05

```yaml
id: postgres-L4-04-advanced-indexing-q05
format: mcq
difficulty: 4
tags: [brin, correlation]
source: https://www.postgresql.org/docs/17/brin.html
last-verified: 2026-09-26
status: verified
```

### Stem

A BRIN index on `orders.customer_id` (values scattered randomly across the table) performs no better than a sequential scan. Why is that expected?

### Options

- A) BRIN requires the table to be partitioned first
- B) BRIN only works on timestamp columns
- C) Each block range's min/max summary spans nearly the whole value domain when values are unordered, so almost no range can ever be skipped
- D) The index was never summarized, so it is empty

### Answer

C

### Why

BRIN stores per-block-range summaries (e.g. min/max). Its power is skipping ranges whose summary excludes the queried value — which requires physical storage order to correlate with the column's ordering. With random placement, every range's min/max covers almost everything, every range matches, and the "index scan" degenerates into reading the whole table plus the index.

### Why not

- A) BRIN has no partitioning prerequisite; it operates on plain heap block ranges.
- B) BRIN works on any type with a suitable opclass (minmax, inclusion, bloom); timestamps are just the classic well-correlated case.
- D) Unsummarized ranges are a real operational issue but would show as *missing* summaries after appends, not uniform uselessness on a settled table.

## postgres-L4-04-advanced-indexing-q06

```yaml
id: postgres-L4-04-advanced-indexing-q06
format: mcq
difficulty: 4
tags: [covering-index, include]
source: https://www.postgresql.org/docs/17/indexes-index-only-scans.html
last-verified: 2026-09-26
status: verified
```

### Stem

`CREATE UNIQUE INDEX ON orders (order_nr) INCLUDE (status, total)`. What do the INCLUDE columns provide, and what can they never be used for?

### Options

- A) They are index-only payload so `SELECT order_nr, status, total ... WHERE order_nr = ?` can be an index-only scan; they take no part in the search key or the uniqueness constraint
- B) They speed up `WHERE status = ?` lookups on this index
- C) They extend the uniqueness constraint to the whole triple of columns, so two orders may share an `order_nr` as long as their `status` or `total` values differ — a way to widen uniqueness without another index
- D) They are stored compressed in the heap, shrinking the table

### Answer

A

### Why

INCLUDE adds non-key columns to index tuples purely so queries needing them can avoid heap visits (index-only scans). Uniqueness continues to apply to the key columns alone — which is precisely the trick for "unique on X, but covering Y and Z" — and the planner cannot use payload columns as search conditions.

### Why not

- B) Payload columns are not searchable index columns; a `status` predicate cannot descend the tree.
- C) Widening uniqueness would require putting the columns in the key; INCLUDE exists to *avoid* that.
- D) INCLUDE grows the index and changes nothing about heap storage.

## postgres-L4-04-advanced-indexing-q07

```yaml
id: postgres-L4-04-advanced-indexing-q07
format: debug-snippet
difficulty: 4
tags: [index-only-scan, visibility-map]
source: https://www.postgresql.org/docs/17/indexes-index-only-scans.html
last-verified: 2026-09-26
status: verified
```

### Stem

The plan says Index Only Scan, but it is barely faster than a plain index scan. What do the heap fetches mean, and what reduces them?

### Code

```
Index Only Scan using orders_nr_idx on orders
  (actual time=..., rows=2000000)
  Heap Fetches: 1904312
```

### Options

- A) Nearly every index hit came from a page not marked all-visible, so the heap had to be checked for tuple visibility anyway; a VACUUM that sets the visibility map bits fixes it
- B) The index is bloated; REINDEX removes the heap fetches
- C) The INCLUDE columns are missing, forcing heap access for the payload
- D) `Heap Fetches` counts rows returned to the client and is expected to equal the row count

### Answer

A

### Why

An index-only scan still must prove each tuple visible: it consults the visibility map, and only pages flagged all-visible skip the heap. After heavy churn (or on a never-vacuumed table) few pages carry the bit, so the "index-only" scan degenerates into an index scan plus VM lookups. Vacuum (manual or autovacuum) sets the bits; on mostly-static data heap fetches then drop toward zero.

### Why not

- B) Bloat inflates index size and I/O, but heap fetches are visibility work, not bloat.
- C) Missing payload columns would prevent the planner from choosing Index Only Scan at all, not add fetches to one.
- D) `Heap Fetches` counts visibility-forced heap visits; the ideal is near 0, however many rows return.

## postgres-L4-04-advanced-indexing-q08

```yaml
id: postgres-L4-04-advanced-indexing-q08
format: fill-blank
difficulty: 4
tags: [operator-classes, text-pattern-ops]
source: https://www.postgresql.org/docs/17/indexes-opclass.html
last-verified: 2026-09-26
status: verified
```

### Stem

The database uses a non-C locale, and `WHERE name LIKE 'sm%'` refuses to use a plain B-tree on `name`. Complete the index definition so anchored LIKE patterns can use it.

### Code

```sql
CREATE INDEX users_name_like_idx ON users (name ____);
```

### Answer

`text_pattern_ops` (accepted: `varchar_pattern_ops` for varchar columns)

### Why

Under non-C locales, default B-tree text comparison follows locale collation rules, which do not support character-by-character prefix matching — so anchored LIKE cannot use the index. The `text_pattern_ops` operator class compares strings strictly character by character, enabling `LIKE 'prefix%'` index scans; equality-with-collation queries then still want the default-opclass index.

## postgres-L4-04-advanced-indexing-q09

```yaml
id: postgres-L4-04-advanced-indexing-q09
format: mcq
difficulty: 4
tags: [gin, gist, full-text-search]
source: https://www.postgresql.org/docs/17/textsearch-indexes.html
last-verified: 2026-09-26
status: verified
```

### Stem

For a `tsvector` full-text search column with a read-heavy workload, how do GIN and GiST compare?

### Options

- A) They are equivalent since PostgreSQL 14 merged their implementations under one access method; the two names survive only for backward compatibility in `CREATE INDEX`
- B) GiST searches faster; GIN exists only for arrays
- C) GIN cannot index tsvector; full-text requires GiST
- D) GIN searches faster (and exactly) but is larger and slower to build/update; GiST is faster to update but returns candidate matches that must be rechecked

### Answer

D

### Why

The full-text chapter's guidance: GIN is the preferred text-search index type — inverted entries per lexeme give fast, exact lookups — at the price of bigger, slower-to-maintain indexes; GiST is lossy for tsvector (signature-based), so every hit is rechecked against the heap, and false-match rates climb with vocabulary size. Read-heavy search picks GIN; high-churn or size-constrained cases may accept GiST.

### Why not

- A) They remain distinct access methods with different structures and tradeoffs.
- B) Reversed — and GIN's domain is any composite value (arrays, tsvector, jsonb).
- C) GIN on tsvector is the canonical full-text index (`USING GIN (tsv)`).

## postgres-L4-04-advanced-indexing-q10

```yaml
id: postgres-L4-04-advanced-indexing-q10
format: what-breaks
difficulty: 5
tags: [hot-updates, write-amplification]
source: https://www.postgresql.org/docs/17/storage-hot.html
last-verified: 2026-09-26
status: verified
```

### Stem

A table's rows are updated constantly (a `last_seen_at` heartbeat column). Someone adds a B-tree index on `last_seen_at` for a dashboard query. Write throughput drops and all the table's indexes start bloating. What did the new index change?

### Scenario

Before: updates touched only unindexed columns. After: the updated column is indexed.

### Options

- A) B-tree indexes on timestamps fragment faster than on other types
- B) The new index forces every update to rewrite the whole row in place, holding a page-level lock while all the row's index entries are rewritten, which writers queue behind
- C) The index makes autovacuum skip the table, so bloat accumulates
- D) Updates that previously qualified as HOT no longer do — every update now inserts entries into *all* indexes on the table, not just the new one

### Answer

D

### Why

HOT (heap-only tuple) updates apply when no column referenced by any of the table's indexes is modified (summarizing indexes like BRIN excepted): the new tuple version lives on the same heap page and *no index entries are created at all*. Indexing the frequently-updated column disqualifies every heartbeat update from HOT, so each one must insert a new entry into every index on the table — the hidden cost that makes "just add an index" a write-path regression.

### Why not

- A) Key type does not decide HOT eligibility; any indexed-column modification does.
- B) MVCC updates always create a new tuple version; there is no in-place rewrite or page lock semantics change.
- C) Autovacuum keeps running; the bloat comes from the flood of new index entries and dead tuples, not from vacuum skipping.

## postgres-L4-04-advanced-indexing-q11

```yaml
id: postgres-L4-04-advanced-indexing-q11
format: command-recall
difficulty: 5
tags: [gin, pending-list, maintenance]
source: https://www.postgresql.org/docs/17/gin.html
last-verified: 2026-09-26
status: verified
```

### Stem

Before a latency-sensitive traffic window, you want to merge a GIN index's pending list into its main structure *now*, without waiting for autovacuum. Which SQL call does it for the index `docs_payload_idx`?

### Answer

`SELECT gin_clean_pending_list('docs_payload_idx'::regclass);` (accepted: without the explicit `::regclass` cast, quoted name variants)

### Why

`gin_clean_pending_list()` moves the pending entries into the main GIN structure on demand — the third documented trigger besides vacuum/autoanalyze and overflowing `gin_pending_list_limit`. It returns the number of pages removed from the pending list (0 when there is nothing to merge); running it pre-peak buys the flat search latency of an empty pending list.

## postgres-L4-04-advanced-indexing-q12

```yaml
id: postgres-L4-04-advanced-indexing-q12
format: mcq
difficulty: 5
tags: [brin, autosummarize]
source: https://www.postgresql.org/docs/17/brin.html
last-verified: 2026-09-26
status: verified
```

### Stem

A BRIN-indexed append-only table receives constant inserts, but queries keep reading the newest blocks slowly — the freshest page ranges have no summaries. When do new ranges get summarized under default settings, and what changes it?

### Options

- A) Immediately on each insert — unsummarized ranges indicate index corruption
- B) Only when vacuum processes the table, or when summarization functions are called by hand; enabling the index's `autosummarize` parameter (off by default) queues summarization as ranges fill
- C) On the first SELECT that touches an unsummarized range — the reader builds and stores that range's summary on the way through, which is why the newest blocks read slowly exactly once and then are fast
- D) Every `checkpoint_timeout` interval

### Answer

B

### Why

BRIN does not summarize a new block range at insert time; unsummarized ranges are simply read in full by queries. Summaries appear when the table is vacuumed, when `brin_summarize_new_values()`/`brin_summarize_range()` run, or — if `autosummarize = on` (default off) — via work queued to autovacuum as each range fills. On low-churn append-only tables that rarely trigger autovacuum, forgetting this leaves a permanently unsummarized hot tail.

### Why not

- A) Deferred summarization is the designed behavior, not corruption.
- C) Reads never build summaries; they just scan unsummarized ranges unconditionally.
- D) Checkpoints flush buffers; they run no index maintenance.

