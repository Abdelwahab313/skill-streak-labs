# Search Engines and Inverted Indexes

Full notes: [NOTES.md](NOTES.md)

_Field Note · Databases, Distributed Systems · ~45 min_

## What it covers
A B-tree answers "rows where column = X". Full-text search answers "documents containing these words, ranked by relevance", and needs a structure built for that from the start: the inverted index.

## Core ideas to own
- Inverted index: term → postings list (sorted doc IDs, plus frequencies and positions).
- Built by an analysis chain: tokenize → lowercase → stopwords → stem/lemmatize → synonyms. Index time and query time must use the same analyzer.
- Query evaluation:
  - AND intersects sorted postings (skip pointers make it fast). OR unions them.
  - Phrase queries check positions.
  - Top-k pruning uses WAND or MaxScore.
- Ranking: BM25 is the default. Term-frequency saturation (`k1`) plus document-length normalization (`b`), weighted by IDF.
- Segments (Lucene model):
  - Immutable segments. New documents sit in a buffer and become searchable on refresh (near-real-time, about 1 s).
  - Deletes are tombstones. Background merges compact segments.
- Distribution:
  - Shard by document. Queries scatter to all shards and gather the top-k.
  - Replicas add read throughput.
  - Per-shard IDF skews scores on small shards.
- Sync from the primary DB: CDC or outbox → indexer. For mapping changes, reindex into a new index and swap an alias.
- Deep pagination (`from+size`) is expensive. Use `search_after` cursors.

## Classic traps interviewers probe
- `LIKE '%term%'` at scale (no index use).
- Dual writes to DB and search without an outbox, so the two drift.
- Expecting read-after-write from the search index.
- Over-sharding: thousands of tiny shards.

## How to test your understanding here
1. Self-quiz
   1. Why can't a B-tree serve "contains word X" efficiently?
   2. What does BM25 fix compared to raw term frequency?
   3. Why is a new document not searchable immediately?
   4. How do you change an analyzer on a live index?
   5. How do you keep the search index consistent with Postgres?
   <details><summary>Answers</summary>

   1. A B-tree orders by the whole value or a prefix. An infix word match needs a full scan.
   2. It saturates repeated terms and normalizes for document length, so long or spammy docs don't dominate.
   3. It sits in the in-memory buffer until a refresh writes a searchable segment.
   4. Create a new index with the new mapping, reindex (backfill plus catch-up), then swap the alias atomically.
   5. Write domain changes and an outbox row in one transaction (or use CDC), then have an idempotent indexer consume them.
   </details>
2. Hands-on in Postgres:
   - Load 1M rows of text and add a `tsvector` generated column with a GIN index.
   - Compare `EXPLAIN ANALYZE` of `body ILIKE '%kafka%'` (expect a seq scan) with `tsv @@ to_tsquery('kafka')` (expect a bitmap index scan). With `kafka` in 25% of rows the index is only about 2× faster (110 ms vs 47 ms on Postgres 17.8); repeat with a term in 0.01% of rows and the gap grows to about 600× (113 ms vs 0.18 ms).
   - Bonus: run `node lab/bm25.ts`, a ~60-line TypeScript inverted index with BM25 over 501 docs, and check that the ranking order makes sense.

## Links to practice items
- Field Notes: Index Structures and Their Costs (18); Cross-Service Payment Flows: Sagas and Outbox (24)
