# Search Engines and Inverted Indexes: Node.js angle

Shared notes: [NOTES.md](NOTES.md)

## Node.js angle
- In-process search libraries (`minisearch`, `flexsearch`; `lunr` still works but has had no release since 2020) are fine for a few thousand docs in memory; beyond that, building and scoring the index blocks the event loop — move it to a worker or a search cluster.
- Elasticsearch/OpenSearch have official JS clients (`@elastic/elasticsearch` v9, `@opensearch-project/opensearch` v3); use their bulk helpers (`client.helpers.bulk`) for backfills instead of one request per doc.
- Indexer consumers in Node: process CDC/outbox events per document key in order (or use external versions) — `Promise.all` over a batch reorders writes to the same doc.
- Postgres FTS from Node is plain SQL through `pg`; keep `to_tsquery` input parameterized (`plainto_tsquery`/`websearch_to_tsquery` for user input) to avoid syntax errors on raw user text.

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

## How to test your understanding here

2. Hands-on in Postgres:
   - Load 1M rows of text and add a `tsvector` generated column with a GIN index.
   - Compare `EXPLAIN ANALYZE` of `body ILIKE '%kafka%'` (expect a seq scan) with `tsv @@ to_tsquery('kafka')` (expect a bitmap index scan). With `kafka` in 25% of rows the index is only about 2× faster (110 ms vs 47 ms on Postgres 17.8); repeat with a term in 0.01% of rows and the gap grows to about 600× (113 ms vs 0.18 ms).
   - Bonus: run `node lab/bm25.ts`, a ~60-line TypeScript inverted index with BM25 over 501 docs, and check that the ranking order makes sense.
