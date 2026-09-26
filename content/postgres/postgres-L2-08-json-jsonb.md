---
lesson: postgres-L2-08-json-jsonb
title: JSON & JSONB
skill: postgres
track: sql-queries
level: L2
status: verified
version-pin: "PostgreSQL 16/17"
question-count: 12
updated: 2026-09-26
---

## postgres-L2-08-json-jsonb-q01

```yaml
id: postgres-L2-08-json-jsonb-q01
format: mcq
difficulty: 2
tags: [json-vs-jsonb, storage]
source: https://www.postgresql.org/docs/17/datatype-json.html
last-verified: 2026-09-26
status: verified
```

### Stem

How do the `json` and `jsonb` types differ in what they store?

### Options

- A) `json` stores an exact text copy reparsed on each use; `jsonb` stores a decomposed binary form that is slower to write but faster to process and indexable
- B) `jsonb` stores text with an attached hash; `json` is binary
- C) They store identically; `jsonb` merely adds operators
- D) `json` validates lazily, deferring syntax checks until a document is first read; `jsonb` validates eagerly on write, which is why jsonb inserts are slower

### Answer

A

### Why

`json` keeps the input text verbatim and reparses it for every processing operation; `jsonb` converts to a decomposed binary format on input — slightly slower to ingest, significantly faster to operate on, and the only one supporting GIN indexing.

### Why not

- B) Inverted — binary is jsonb ("b" for binary).
- C) The storage difference is the whole point; the operator sets differ because of it.
- D) Both types validate JSON syntax at input time; neither defers validation.

## postgres-L2-08-json-jsonb-q02

```yaml
id: postgres-L2-08-json-jsonb-q02
format: predict-output
difficulty: 3
tags: [jsonb, duplicate-keys]
source: https://www.postgresql.org/docs/17/datatype-json.html
last-verified: 2026-09-26
status: verified
```

### Stem

What exactly does this print?

### Code

```sql
SELECT '{"a":1, "a":2}'::jsonb;
```

### Answer

`{"a": 2}`

### Why

jsonb keeps only the *last* value for a duplicate key and normalizes formatting (one space after each colon, no insignificant whitespace preserved). The same cast to `json` would print the input verbatim, duplicates and all.

## postgres-L2-08-json-jsonb-q03

```yaml
id: postgres-L2-08-json-jsonb-q03
format: predict-output
difficulty: 3
tags: [arrow-operators, text-extraction]
source: https://www.postgresql.org/docs/17/functions-json.html
last-verified: 2026-09-26
status: verified
```

### Stem

Two extraction operators, same key. What two values are printed, left column then right column?

### Code

```sql
SELECT '{"s": "hi"}'::jsonb -> 's' AS arrow,
       '{"s": "hi"}'::jsonb ->> 's' AS arrows;
```

### Answer

`"hi"` then `hi`

### Why

`->` returns a `jsonb` value, so a JSON string keeps its double quotes in output; `->>` returns SQL `text`, with the JSON string unwrapped. Mixing them up breaks comparisons: `doc -> 's' = 'hi'` fails with `invalid input syntax for type json` (the literal is parsed as jsonb), and against a `text` value there is no `jsonb = text` operator at all.

## postgres-L2-08-json-jsonb-q04

```yaml
id: postgres-L2-08-json-jsonb-q04
format: fill-blank
difficulty: 2
tags: [path-operators, text-extraction]
source: https://www.postgresql.org/docs/17/functions-json.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the query so it extracts the nested customer name as SQL `text` (not jsonb) using a single path operator.

### Code

```sql
SELECT doc ____ '{customer,name}' FROM orders;
```

### Answer

`#>>`

### Why

`#>` and `#>>` extract at a path given as a text array; the doubled-arrow form returns `text` while `#>` returns jsonb. It is the path-walking equivalent of the `->`/`->>` pair.

## postgres-L2-08-json-jsonb-q05

```yaml
id: postgres-L2-08-json-jsonb-q05
format: fill-blank
difficulty: 2
tags: [containment, gin-index]
source: https://www.postgresql.org/docs/17/datatype-json.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the WHERE clause with the containment operator — the query shape a GIN index on `attrs` can serve.

### Code

```sql
SELECT * FROM products WHERE attrs ____ '{"color": "red"}';
```

### Answer

`@>`

### Why

`@>` tests whether the left jsonb contains the right jsonb at the top level; it is the primary indexable jsonb operator, supported by both GIN operator classes. Extracting with `->>` and comparing text works too, but a plain GIN index cannot serve that form.

## postgres-L2-08-json-jsonb-q06

```yaml
id: postgres-L2-08-json-jsonb-q06
format: mcq
difficulty: 2
tags: [existence-operator, jsonb]
source: https://www.postgresql.org/docs/17/functions-json.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does `attrs ? 'warranty'` test when `attrs` is a jsonb object?

### Options

- A) Whether any value anywhere in the document equals `'warranty'`
- B) Whether `'warranty'` exists as a top-level key
- C) Whether the key `'warranty'` has a non-null value
- D) Whether `'warranty'` matches a jsonpath expression

### Answer

B

### Why

`?` tests top-level existence: for objects, whether the string is a key; for arrays, whether it is a top-level string element. It does not recurse into nested objects.

### Why not

- A) No operator does whole-document value search; that needs jsonpath or expansion functions.
- C) A key with JSON `null` still exists — `'{"warranty": null}'::jsonb ? 'warranty'` is true.
- D) jsonpath matching is `@?`/`@@`, a different operator family.

## postgres-L2-08-json-jsonb-q07

```yaml
id: postgres-L2-08-json-jsonb-q07
format: what-breaks
difficulty: 3
tags: [json-vs-jsonb, semantics-change]
source: https://www.postgresql.org/docs/17/datatype-json.html
last-verified: 2026-09-26
status: verified
```

### Stem

A column is migrated from `json` to `jsonb` for indexing. The API contractually echoes stored documents back to clients byte-for-byte. What breaks?

### Scenario

`ALTER TABLE events ALTER COLUMN payload TYPE jsonb USING payload::jsonb;`

### Options

- A) Reads slow down because jsonb must be reserialized
- B) Nothing observable changes; jsonb only swaps the internal storage format, and clients keep receiving the documents exactly as they were stored
- C) Stored documents are silently normalized: whitespace and key order are not preserved, and duplicate keys collapse to the last one
- D) All existing rows fail the cast and the migration aborts

### Answer

C

### Why

jsonb does not preserve insignificant whitespace, key order, or duplicate keys (last wins). Any client that hashes, signs, or diffs the raw document text sees changes after the migration — semantics, not just storage, changed.

### Why not

- A) jsonb serialization is fast; performance is not the casualty here, fidelity is.
- B) "Only internal" is exactly the assumption this migration breaks; output text is regenerated from the binary form.
- D) Valid json casts to jsonb fine; the data is not rejected, it is normalized.

## postgres-L2-08-json-jsonb-q08

```yaml
id: postgres-L2-08-json-jsonb-q08
format: mcq
difficulty: 3
tags: [jsonb-path-ops, gin-index]
source: https://www.postgresql.org/docs/17/datatype-json.html
last-verified: 2026-09-26
status: verified
```

### Stem

Compared to the default `jsonb_ops` GIN operator class, what tradeoff does `jsonb_path_ops` make?

### Options

- A) Smaller index and faster containment searches, but it supports fewer operators — key-existence (`?` family) queries cannot use it
- B) Identical performance, but it can index json as well as jsonb
- C) Faster writes because it skips indexing values, only keys
- D) Larger index that additionally accelerates full-text search

### Answer

A

### Why

`jsonb_path_ops` indexes hashes of full paths (key chain plus value), typically yielding a smaller index and better `@>`/jsonpath performance — but it has entries only for whole paths, so operators like `?`, `?|`, `?&` are not supported by it.

### Why not

- B) Only jsonb is GIN-indexable; plain json never is.
- C) It indexes path+value combinations, not keys alone — closer to the opposite.
- D) Full-text search is tsvector's domain; neither jsonb opclass touches it.

## postgres-L2-08-json-jsonb-q09

```yaml
id: postgres-L2-08-json-jsonb-q09
format: debug-snippet
difficulty: 3
tags: [jsonb-path-ops, operator-mismatch]
source: https://www.postgresql.org/docs/17/datatype-json.html
last-verified: 2026-09-26
status: verified
```

### Stem

Despite the GIN index, this query sequential-scans a 100M-row table. Why?

### Code

```sql
CREATE INDEX products_attrs_idx
  ON products USING gin (attrs jsonb_path_ops);

SELECT * FROM products WHERE attrs ? 'discontinued';
```

### Options

- A) The index name must match the operator family
- B) GIN indexes require `ANALYZE` before first use
- C) `?` is not indexable by any GIN opclass; only containment (`@>`) can ever use a GIN index on jsonb, so the planner falls back to a sequential scan
- D) `jsonb_path_ops` does not support the `?` operator; use the default `jsonb_ops` opclass or rewrite the query as a containment test

### Answer

D

### Why

The non-default `jsonb_path_ops` class supports only containment/jsonpath operators; key-existence queries need `jsonb_ops`. Either recreate the index with the default class, or — when the semantics fit — query `attrs @> '{"discontinued": true}'` so the existing index applies.

### Why not

- A) Index names are labels; operator support comes from the opclass.
- B) Statistics affect plan choice but the operator class makes this plan *impossible*, not merely unattractive.
- C) The default `jsonb_ops` class does support `?`, `?|`, `?&`.

## postgres-L2-08-json-jsonb-q10

```yaml
id: postgres-L2-08-json-jsonb-q10
format: fill-blank
difficulty: 3
tags: [jsonb-set, updates]
source: https://www.postgresql.org/docs/17/functions-json.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the function name that returns `doc` with the value at path `{status}` replaced.

### Code

```sql
UPDATE orders
SET doc = ____(doc, '{status}', '"shipped"')
WHERE id = 42;
```

### Answer

`jsonb_set`

### Why

`jsonb_set(target, path, new_value)` returns the target with the path's value replaced (creating it when the optional fourth argument, create_if_missing, is true — the default). The new value must itself be jsonb, hence the quoted-inside-quotes `'"shipped"'`.

## postgres-L2-08-json-jsonb-q11

```yaml
id: postgres-L2-08-json-jsonb-q11
format: predict-output
difficulty: 2
tags: [json, text-preservation]
source: https://www.postgresql.org/docs/17/datatype-json.html
last-verified: 2026-09-26
status: verified
```

### Stem

Note the type is `json`, not `jsonb`. What exactly does this print?

### Code

```sql
SELECT '{"a":   1}'::json;
```

### Answer

`{"a":   1}`

### Why

`json` stores an exact copy of the input text, so the three spaces survive. Cast to `jsonb` the output would be normalized to `{"a": 1}`. This pair is the quickest demonstration of the two types' storage difference.

## postgres-L2-08-json-jsonb-q12

```yaml
id: postgres-L2-08-json-jsonb-q12
format: command-recall
difficulty: 2
tags: [gin-index, jsonb]
source: https://www.postgresql.org/docs/17/datatype-json.html
last-verified: 2026-09-26
status: verified
```

### Stem

Give the SQL command to create a GIN index (default operator class) on the jsonb column `attrs` of table `products`.

### Answer

`CREATE INDEX ON products USING gin (attrs);` (accepted: named variant `CREATE INDEX products_attrs_idx ON products USING GIN (attrs);`, case variants)

### Why

`USING gin` selects the index access method; with no opclass specified, jsonb's default `jsonb_ops` applies, supporting `@>`, `?`, `?|`, `?&` and the jsonpath operators. B-tree (the default method) would index whole-document comparisons only.
