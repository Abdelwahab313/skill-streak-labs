# Search Engines and Inverted Indexes: Go angle

Shared notes: [NOTES.md](NOTES.md)

## Hands-on lab
```bash
docker run -d --name ftslab -e POSTGRES_PASSWORD=pw -p 55434:5432 postgres:18
psql postgres://postgres:pw@localhost:55434/postgres <<'SQL'
CREATE TABLE docs (id bigserial PRIMARY KEY, body text,
  tsv tsvector GENERATED ALWAYS AS (to_tsvector('english', body)) STORED);
INSERT INTO docs(body)
SELECT 'event ' || g || ' ' || (ARRAY['kafka lag','redis cache','postgres vacuum','go runtime'])[1+g%4]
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

Bonus Go: 50-line BM25 — tokenize (lowercase, split on non-letters), `map[string][]posting{doc, tf}`, compute `avgdl`, score with k1=1.2, b=0.75; check that a short doc mentioning the term twice outranks a long doc mentioning it twice.

## How to test your understanding here

2. Hands-on in Postgres:
   - Load 1M rows of text and add a `tsvector` generated column with a GIN index.
   - Compare `EXPLAIN ANALYZE` of `body ILIKE '%kafka%'` (expect a seq scan) with `tsv @@ to_tsquery('kafka')` (expect a bitmap index scan). With `kafka` in 25% of rows the index is only about 2× faster (110 ms vs 47 ms on Postgres 17.8); repeat with a term in 0.01% of rows and the gap grows to about 600× (113 ms vs 0.18 ms).
   - Bonus: build a 50-line Go inverted index with BM25 over 500 docs, and check that the ranking order makes sense.
