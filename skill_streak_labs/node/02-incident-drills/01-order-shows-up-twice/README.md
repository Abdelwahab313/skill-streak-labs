# The Order That Shows Up Twice

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [app/](app/)

_Incident Drill · api · 12 min_

## Symptom
`GET /orders` returns the same order on two consecutive pages. The listing calls it an off-by-one.

## Likely root causes
1. **Offset math off by one.** `offset = page * size` with 1-based `page`, or `LIMIT size + 1` used for "has more" without trimming the extra row from the response. Look for `+ 1`/`- 1` near `limit`/`offset`, and `slice(start, end + 1)`.
2. **Non-deterministic sort.** `ORDER BY created_at` with ties. Postgres can return tied rows in a different order on each query, so a row can land on both pages. Smell: an ORDER BY with no unique tiebreaker (`id`). In JS, a comparator that returns `0` for ties is stable within one call but says nothing about the DB.
3. **Offset pagination over a changing table.** A new insert at the head shifts every row down by one, so the last row of page N shows up again as the first row of page N+1.
4. **Inclusive cursor.** Keyset query uses `WHERE id <= $cursor` instead of `<`, so the boundary row repeats.

## How to reproduce and test it here
`node:test` against the in-memory `Store`, which mirrors the LIMIT/OFFSET semantics (swap for Postgres via `pg` + a docker container if you want the real thing).

- `walking all pages returns every order exactly once`: for `(total, size)` in `(25,10) (10,10) (11,10) (3,1)`, follow `nextPage` until it is absent; assert no page exceeds `size`, no id repeats, and the union has `total` ids. Catches #1 and #2.
- `stable under insert`: fetch page 1, insert a newer order, fetch page 2; assert no id from page 1 appears on page 2. Offset fails, keyset passes. Catches #3.
- `cursor is exclusive`: first item of page 2 differs from last item of page 1. Catches #4.

## Fix
- Trim the probe row: `const items = rows.slice(0, size)`; set `nextPage` from `rows.length > size`.
- Keep a unique tiebreaker: `ORDER BY created_at DESC, id DESC`.
- Better: keyset pagination with `WHERE (created_at, id) < ($1, $2) ORDER BY created_at DESC, id DESC LIMIT $3`, and an opaque base64url cursor encoding both values.
- Lock it with the walk-all-pages test above.

## Debugging approach to narrate in the interview
1. Reproduce: fetch both pages and diff the ids. Which row repeats: the last of N and first of N+1, or a random one?
2. Boundary repeat points to offset math or an inclusive cursor. A random repeat points to a non-unique sort.
3. Log the generated SQL with bound params, run it in psql with `EXPLAIN` to confirm the sort keys.
4. Check whether writes happen between the two requests (feed vs. static report).

## Interview follow-ups
- Why is OFFSET slow at depth? The DB still reads and discards `offset` rows, so cost is O(offset).
- Keyset downside? No "jump to page 37", and a filter or sort change invalidates the cursor.
- Which index? Composite `(customer_id, created_at DESC, id DESC)` matching the filter and ORDER BY.
- How to expose a cursor? Opaque base64url of the sort-key values; sign it if tampering matters.
- Total counts? Separate and approximate. `COUNT(*)` on every page is expensive.

## Verification
- Planted bug: `listOrders` fetches `size + 1` rows to detect `nextPage` and returns all of them, so each page carries the first row of the next page (hypothesis 1).
- `node --test` passes on `app/` (4 tests) and `tsc --noEmit` is clean (2026-10-27).
- `app/solution.test.ts.txt` copied to `app/zz_repro.test.ts` fails on the buggy code.
- repro verified failing: yes
