# The Order That Shows Up Twice

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [app/](app/)

_Incident Drill · api · 12 min_

## Symptom
`GET /orders` returns the same order on two consecutive pages. The listing calls it an off-by-one.

## Likely root causes
1. **Offset math off by one.** `offset = page * size` with 1-based `page`, or `offset = (page-1)*size - 1`, or `LIMIT size+1` used for "has more" without trimming the extra row from the response. Look for `+1`/`-1` near `LIMIT`/`OFFSET`, and `<=` where `<` belongs in a slice bound (`rows[start:end+1]`).
2. **Non-deterministic sort.** `ORDER BY created_at` with ties. Postgres can return tied rows in a different order on each query, so a row can land on both pages. Smell: an ORDER BY with no unique tiebreaker (`id`).
3. **Offset pagination over a changing table.** A new insert at the head shifts every row down by one, so the last row of page N shows up again as the first row of page N+1. Smell: OFFSET on a feed that sorts newest first.
4. **Inclusive cursor.** Keyset query uses `WHERE id <= :cursor` instead of `<`, so the boundary row repeats.

## How to reproduce and test it here
Go `testing` against the in-memory `Store`, which mirrors the LIMIT/OFFSET semantics of the SQL in its comment.

- `TestListOrders_WalkAllPagesNoDuplicates` (the shipped `app/solution_test.go.txt`): table-driven over `(total, size)` in `(25,10) (10,10) (11,10) (3,1)`, one `t.Run` per pair. Follow `NextPage` until it is nil; assert no page holds more than `size` items, no id repeats, and the union has `total` ids. Catches #1 and #2.
- `TestStableUnderInsert`: fetch page 1, insert a newer order, fetch page 2; assert no id from page 1 appears on page 2. The offset version fails; the keyset version passes. Catches #3 (not the planted bug, but the follow-up an interviewer asks next).
- `TestCursorExclusive` (keyset version only): the first item of page 2 differs from the last item of page 1. Catches #4.

## Fix
The offset (`(page-1)*size`) and the tiebreaker (`ORDER BY created_at DESC, id DESC`) are already correct. The only defect is the probe row:

- Fetch `size+1`, set `NextPage` from `len(rows) > size`, then return `rows[:size]`.
- Better for a feed: keyset pagination with `WHERE (created_at, id) < ($1, $2) ORDER BY created_at DESC, id DESC LIMIT $3`, and an opaque base64url cursor that encodes both values.
- Lock it with the walk-all-pages test above.
- Verified 2026-10-28 in a scratch copy: with `p.Items = rows[:size]` the repro passes and the 3 existing tests stay green.

## Debugging approach to narrate in the interview
1. Reproduce: fetch both pages and diff the ids. Note which row repeats: the last row of N and first row of N+1, or a random one?
2. Boundary repeat points to offset math or an inclusive cursor. A random repeat points to a non-unique sort.
3. Log the generated SQL with its bound params, then run it in psql with `EXPLAIN` to confirm the sort keys.
4. Check whether writes happen between the two requests (feed vs. static report).

## Interview follow-ups
- Why is OFFSET slow at depth? The DB still scans and discards `offset` rows, so cost is O(offset).
- Keyset pagination downside? There is no "jump to page 37", and a filter or sort change invalidates the cursor.
- Which index is needed? Composite `(customer_id, created_at DESC, id DESC)` matching the filter and ORDER BY.
- How do you expose a cursor? Use an opaque base64url of the sort-key values. Sign it if tampering matters.
- Total counts? Return them separately and approximately. `COUNT(*)` on every page is expensive.

## Verification
- Planted bug: the `size+1` probe row used to detect `next_page` is returned to the client instead of trimmed (hypothesis 1).
- `go vet` and `go test` pass on `app/` (2026-10-27).
- `app/solution_test.go.txt` copied to a `_test.go` file fails on the buggy code.
- repro verified failing: yes
