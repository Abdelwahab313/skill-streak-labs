# Index Structures and Their Costs

Full notes: [NOTES.md](NOTES.md)

_Field Note · Databases, Fundamentals · ~26 min_

## What it covers
"Add an index" fixes most slow reads and hurts most write paths, and both facts come from how the B-tree works.

## Core ideas to own
- B+tree: sorted keys, O(log n) depth (3-4 levels for millions of rows), leaves linked for range scans.
- Every index is updated on every insert, and on updates touching indexed columns (Postgres HOT updates avoid this only if no indexed column changes).
- Composite index (a, b): serves `a=?`, `a=? AND b=?`, `a=? ORDER BY b`; not `b=?` alone, except that PostgreSQL 18's skip scan can use it for `b=?` when `a` has few distinct values.
- Covering index (`INCLUDE`) enables index-only scans; visibility map matters in Postgres.
- Selectivity: low-selectivity predicates (status with 3 values) often prefer seq scan; partial indexes (`WHERE status='pending'`) help.
- Functions on columns defeat indexes (`lower(email)`) unless you index the expression.
- Random UUIDv4 primary keys scatter inserts across the tree (page splits, cache misses); time-ordered IDs (UUIDv7, bigserial) insert at the right edge.
- `CREATE INDEX CONCURRENTLY` to avoid locking writes in production.
- Other types: hash, GIN (arrays, jsonb, full text; its pending list speeds inserts and slows searches until merged), GiST (geo, ranges), BRIN (huge append-only tables).

## Classic traps interviewers probe
- Index on every column "just in case".
- Wrong column order in a composite index.
- `LIKE '%foo'` expecting index use.
- Building an index without CONCURRENTLY on a hot table.
- N+1 queries blamed on missing indexes.

## How to test your understanding here
1. Self-quiz:
   1. Which queries can use index (user_id, created_at)?
   2. Why do UUIDv4 keys hurt insert performance?
   3. What's an index-only scan and what blocks it in Postgres?
   4. When does the planner ignore an index?
   5. How do you add an index on a busy table safely?
   <details><summary>Answers</summary>

   1. `user_id=?`, `user_id=? AND created_at > ?`, `user_id=? ORDER BY created_at DESC LIMIT 10`.
   2. Random insert positions → page splits, poor cache locality, write amplification.
   3. Answering from the index alone; blocked when pages aren't all-visible (needs vacuum).
   4. Low selectivity, small tables, functions on the column, type mismatch, stale stats.
   5. `CREATE INDEX CONCURRENTLY`, check for INVALID index if it fails.
   </details>
2. Hands-on: docker Postgres, `orders` with 5M rows (`generate_series`). `EXPLAIN (ANALYZE, BUFFERS)` for `WHERE user_id=? ORDER BY created_at DESC LIMIT 10` with no index, index on (created_at, user_id), then (user_id, created_at). Expected: last one is an index scan with a few buffers. Then time 1M inserts with 0 vs 5 indexes: noticeably slower with 5.

## Links to practice items
- Show recent orders on the profile page (code review)
- The Order That Shows Up Twice (bug hunt)
- Transactions, Isolation and Indexes, Log Before You Write: WAL and Crash Safety
