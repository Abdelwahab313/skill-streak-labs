# Search Engines and Inverted Indexes

_Field Note · Databases, Distributed Systems · ~45 min_

## Mental model

A B-tree maps a key to rows; an inverted index maps a **term** to the list of documents containing it (a posting list), usually sorted by document id so lists can be intersected by merging. Search is three pipelines glued together: **analysis** (turn text into terms — tokenize, lowercase, stem, drop stop words), **retrieval** (fetch and intersect/union posting lists), and **ranking** (score candidates, e.g. BM25, then maybe rerank). Most search bugs are analysis bugs: the query and the document were turned into different terms.

```
doc 1: "Kafka consumer lag"         analysis          posting lists
doc 2: "consumer groups in Kafka"  -------->   kafka    -> [1, 2, 3]
doc 3: "Kafka lag alerting"                    consum   -> [1, 2]
                                               lag      -> [1, 3]
query "kafka lag" -> analyze -> {kafka, lag} -> intersect [1,2,3] ∩ [1,3] = [1,3] -> BM25 rank
```

## Mechanics

1. **Analysis.** Tokenizer splits text; filters lowercase, fold accents, stem ("consumers" → "consum"), remove stop words, add synonyms. The same analyzer must run at index and query time (or a deliberately compatible one).
2. **Posting lists** store doc ids (delta + variable-byte/bit-packed compression), optionally term frequencies and positions (positions enable phrase queries "kafka lag").
3. **Segments (Lucene model).** New documents go into an in-memory buffer, flushed as an immutable segment. Deletes are tombstone bitmaps; updates = delete + add. Background merges combine small segments and purge deletes. A "refresh" opens new segments for search — that's why Elasticsearch/OpenSearch search is *near* real time. The default `index.refresh_interval` is 1 s, but an index that has received no search for 30 s goes "search idle" and skips refreshes until the next search arrives, so the first search after a quiet period can wait for one; `POST /index/_refresh` or `?refresh=wait_for` on the write forces visibility in tests.
4. **Scoring — BM25:** for each query term t in doc d:
   `idf(t) * tf * (k1 + 1) / (tf + k1 * (1 - b + b * |d| / avgdl))`, with `idf = ln(1 + (N - n + 0.5)/(n + 0.5))`. Lucene `BM25Similarity` defaults are `k1 = 1.2`, `b = 0.75` (verified Lucene 9.0 javadoc, 2026-10-27). tf saturates (10 mentions isn't 10x better); long documents are penalized via `b`.
5. **Top-k retrieval** doesn't score every match: WAND/block-max WAND skip documents that cannot beat the current k-th score.
6. **Distribution.** Index is split into shards (document-partitioned); a query scatters to all shards, each returns its top k, coordinator merges. Replicas serve reads. Shard count is hard to change later; too many shards = overhead per query.
7. **Postgres FTS.** `to_tsvector('english', body)` produces lexemes; a GIN index over the `tsvector` is an inverted index; `@@ to_tsquery(...)` matches; `ts_rank` ranks (not BM25). Good up to millions of rows with simple ranking needs. `pg_trgm` + GIN handles `ILIKE '%foo%'` and fuzzy matching.
8. **Keeping the index in sync** with the source DB: dual writes are racy; prefer outbox/CDC → indexer, with versioned upserts (external version) so out-of-order events don't regress documents.

## Trade-offs

| Option | Relevance | Ops | Freshness | Scale |
|---|---|---|---|---|
| `LIKE '%x%'` | None, substring | None | Instant | Seq scan; dies at millions |
| Postgres `tsvector` + GIN | Basic (ts_rank) | Same DB | Transactional | One node; typically fine into the tens of millions of docs, but measure with your data and queries |
| `pg_trgm` GIN | Fuzzy/substring | Same DB | Transactional | Big index |
| Elasticsearch/OpenSearch | BM25, analyzers, aggregations | Separate cluster | ~1 s refresh | Horizontal |
| Vector / hybrid search | Semantic | Embedding pipeline | Pipeline lag | ANN index memory |

## Failure modes in production

1. **"Search for 'running' doesn't find 'run'"** → no stemming or mismatched analyzer between index and query → same analyzer both sides; test analysis with `_analyze` / `ts_debug`.
2. **Updated product still shows old title** → indexer consumed events out of order → external versioning, `version_type=external` style upserts.
3. **Cluster slow, heap pressure** → thousands of tiny shards → fewer, larger shards; index lifecycle (rollover).
4. **Deep pagination (`from=100000`) kills nodes** → each shard must produce from+size hits → `search_after` cursors.
5. **Indexing throughput collapses** → refresh every write / forced merges → bulk indexing, longer refresh interval during backfill.
6. **Reindex needed for analyzer change** → mapping immutable → index aliases + reindex into new index + atomic alias swap.

## Worked interview answer

"How would you add search to an e-commerce catalog of 50M products?"

"I'd keep Postgres as source of truth and build a separate search index, because I need analyzers, BM25 relevance, facets and horizontal scale. Writes go to Postgres plus an outbox row; a CDC pipeline feeds an indexer that does versioned upserts, so out-of-order events can't regress a document. The index is document-partitioned into shards sized so each stays in a manageable range, with replicas for read throughput. Analysis is the core relevance decision: lowercase, stemming per language, synonyms for things like 'tv/television', and an edge-n-gram field for autocomplete. Ranking starts as BM25 across title (boosted) and description, then I'd add business signals — popularity, in-stock — via function scoring, and later a learned reranker over the top few hundred. Queries scatter-gather across shards; deep paging uses search_after. Freshness is near-real-time, about a second; if a seller needs read-your-write I'd show the DB value on their own page. Changing analyzers means reindexing behind an alias and swapping atomically."

**Likely follow-ups**

- *How do you do autocomplete?* A separate field indexed with edge n-grams (or a completion suggester / FST), queried with prefix semantics and ranked by popularity; keep it small and cached.
- *How do you handle typos?* Fuzzy queries bounded by edit distance 1–2 on longer terms, or trigram similarity; apply only after an exact pass returns too few hits, because fuzzy expansion is expensive.
- *Why not just Postgres?* Postgres FTS is right while one node handles the volume and ranking needs are simple; move to a search cluster when you need BM25 tuning, facets at scale, multiple analyzers per field, or horizontal query throughput.
- *How do you measure relevance?* Offline: judged query sets with NDCG/MRR. Online: click-through, zero-result rate, reformulation rate, A/B tests on ranking changes.

## Hands-on lab

```bash
docker run -d --name ftslab -e POSTGRES_PASSWORD=pw -p 55434:5432 postgres:18
psql postgres://postgres:pw@localhost:55434/postgres <<'SQL'
CREATE TABLE docs (id bigserial PRIMARY KEY, body text,
  tsv tsvector GENERATED ALWAYS AS (to_tsvector('english', body)) STORED);
INSERT INTO docs(body)
SELECT 'event ' || g || ' ' || (ARRAY['kafka lag','redis cache','postgres vacuum','node event loop'])[1+g%4]
       || CASE WHEN g % 10000 = 0 THEN ' zookeeper' ELSE '' END
       || ' ' || md5(g::text) FROM generate_series(1,1000000) g;
CREATE INDEX ON docs USING gin(tsv);
ANALYZE docs;
EXPLAIN ANALYZE SELECT count(*) FROM docs WHERE body ILIKE '%kafka%';
EXPLAIN ANALYZE SELECT count(*) FROM docs WHERE tsv @@ to_tsquery('english','kafka');
EXPLAIN ANALYZE SELECT count(*) FROM docs WHERE body ILIKE '%zookeeper%';
EXPLAIN ANALYZE SELECT count(*) FROM docs WHERE tsv @@ to_tsquery('english','zookeeper');
SELECT * FROM ts_debug('english', 'Consumers are lagging');
SQL
```

Expected: both `ILIKE` plans are a (parallel) Seq Scan; both `tsquery` plans use a Bitmap Index Scan of the GIN index. Measured on Postgres 17.8, Apple M-series laptop, 2026-10-28:

| Query | Matching rows | Plan | Time |
|---|---|---|---|
| `ILIKE '%kafka%'` | 250,000 (25%) | Parallel Seq Scan | 110 ms |
| `@@ 'kafka'` | 250,000 (25%) | Parallel Bitmap Heap Scan | 47 ms |
| `ILIKE '%zookeeper%'` | 100 (0.01%) | Parallel Seq Scan | 113 ms |
| `@@ 'zookeeper'` | 100 (0.01%) | Bitmap Heap Scan | 0.18 ms |

The index wins by about 2× on a term in a quarter of the rows, because it still has to visit every matching heap page, and by about 600× on a rare term. Selectivity, not the index type alone, decides the gap. Your absolute times will differ; the ratios are the point. `ts_debug` shows `consumers → consum`, `lagging → lag`, and `are` dropped as a stop word.

Bonus (no Docker): `node lab/bm25.ts` — a ~60-line BM25 in TypeScript: tokenize (lowercase, split on non-letters), `Map<term, {doc, tf}[]>`, compute `avgdl`, score with k1=1.2, b=0.75, over 501 deterministic docs. Output on Node v22.22.3, 2026-10-27:

```
docs=501 short=498 long=499 oneMention=500
  doc 498  score 9.138
  doc 500  score 7.046
  doc 499  score 3.793
short doc (tf=2) outranks long doc (tf=2): true
```

The short doc with two mentions wins, and a ~11-word doc with a *single* mention (500) still beats the 152-word doc with two (499): length normalization (`b`) outweighs one extra occurrence once tf saturates.

## Node.js angle

- In-process search libraries (`minisearch`, `flexsearch`; `lunr` still works but has had no release since 2020) are fine for a few thousand docs in memory; beyond that, building and scoring the index blocks the event loop — move it to a worker or a search cluster.
- Elasticsearch/OpenSearch have official JS clients (`@elastic/elasticsearch` v9, `@opensearch-project/opensearch` v3); use their bulk helpers (`client.helpers.bulk`) for backfills instead of one request per doc.
- Indexer consumers in Node: process CDC/outbox events per document key in order (or use external versions) — `Promise.all` over a batch reorders writes to the same doc.
- Postgres FTS from Node is plain SQL through `pg`; keep `to_tsquery` input parameterized (`plainto_tsquery`/`websearch_to_tsquery` for user input) to avoid syntax errors on raw user text.

## Further reading

- Manning, Raghavan, Schütze, *Introduction to Information Retrieval* (free online), chapters 1–2, 5, 6, 11.
- Robertson & Zaragoza, "The Probabilistic Relevance Framework: BM25 and Beyond", 2009.
- PostgreSQL docs, Chapter "Full Text Search": https://www.postgresql.org/docs/current/textsearch.html
- Apache Lucene docs (index file formats, segments).
- Ding & Suel, "Faster Top-k Document Retrieval Using Block-Max Indexes", SIGIR 2011.
