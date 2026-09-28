---
lesson: backend-engineering-L2-01-pagination-strategies
title: "Pagination: offset vs cursor"
skill: backend-engineering
track: api-contracts
level: L2
status: verified
version-pin: "PostgreSQL 17.11 (code items); concepts unpinned"
question-count: 12
updated: 2026-09-28
---

## backend-engineering-L2-01-pagination-strategies-q01

```yaml
id: backend-engineering-L2-01-pagination-strategies-q01
format: predict-output
difficulty: 2
tags: [offset-pagination, skipped-rows, deletes]
source: https://www.postgresql.org/docs/17/queries-limit.html
last-verified: 2026-09-28
status: verified
also: [system-design-L2-06-api-design]
```

### Stem

A moderator reports that the abuse queue "loses" a post every time they
delete one and move to the next page. This replay shows page 1, a delete,
then page 2 with the same OFFSET query: what does page 2 return?

### Code

```sql
-- posts 1..8, created one second apart; newest first, 3 per page
SELECT id FROM posts ORDER BY created_at DESC, id DESC LIMIT 3 OFFSET 0;   -- page 1: 8, 7, 6
DELETE FROM posts WHERE id = 8;                                            -- moderator removes post 8
SELECT id FROM posts ORDER BY created_at DESC, id DESC LIMIT 3 OFFSET 3;   -- page 2
```

### Options

- A) `4, 3, 2`: the delete moved every later row up one place, so post 5 was skipped
- B) `5, 4, 3`: page 2 continues where page 1 stopped, since the offset counts rows page 1 showed
- C) `6, 5, 4`: post 6 is shown again, since the delete shifted the result the other way
- D) `4, 3, 2` on this run but `5, 4, 3` after `VACUUM`, since the deleted row keeps its slot until then

### Answer

A

### Why

OFFSET "says to skip that many rows before beginning to return rows" of the
query as it stands now, not as it stood when page 1 was computed. After the
delete the list is 7, 6, 5, 4, 3, 2, 1: skipping three rows skips 7, 6 and
5, and post 5 is never shown. A keyset cursor carries the last row's sort
values instead of a count (`WHERE (created_at, id) < (...)`) and returned
`5, 4, 3` after the same delete.

### Why not

- B) That is the keyset result; an offset has no memory of which rows page 1 showed, only how many to skip.
- C) A delete shortens the list, so rows move up toward page 1, not down; repeats come from inserts at the top.
- D) MVCC keeps the dead tuple on disk, but it is invisible to the query at once; `VACUUM` reclaims space, it does not change results.

### Verified-output

```
== page 1
 id 
----
  8
  7
  6
== post 8 deleted between page loads
DELETE 1
== page 2
 id 
----
  4
  3
  2
== keyset page 2 after the same delete, cursor = (created_at, id) of the last row on page 1
 id 
----
  5
  4
  3
```

docker postgres:17 (PostgreSQL 17.11); 8 rows with one-second timestamps.

## backend-engineering-L2-01-pagination-strategies-q02

```yaml
id: backend-engineering-L2-01-pagination-strategies-q02
format: mcq
difficulty: 2
tags: [keyset-pagination, infinite-scroll, cursor-design]
source: https://docs.stripe.com/api/pagination
last-verified: 2026-09-28
status: verified
```

### Stem

The mobile team is building an infinite-scroll feed of posts, newest first,
and asks how `GET /posts` should page. Which contract do you give them?

Constraints: 40 million posts, hundreds inserted per minute at the top;
users scroll for minutes, so pages must not repeat or skip posts; the feed is
sorted by `created_at`, which has ties; no "jump to page N" in the design.

### Options

- A) `?offset=N&limit=20`, with the app tracking how many posts it has shown and asking for the next block
- B) `?cursor=<created_at,id of the last post>&limit=20`, with the server returning the next cursor
- C) `?session=<id>`, where the server materializes the post ids on the first call and pages that snapshot
- D) `?day=2026-09-28`, one page per calendar day, with the app stepping back a day at a time

### Answer

B

### Why

Hundreds of inserts a minute at the top shift every offset while the user
scrolls, so page N+1 by count repeats posts page N showed (q01 shows the
mirror case for deletes). A cursor names a position in the sort order,
"after this post", which inserts above it cannot move; Stripe's list APIs
work this way, with `starting_after` taking "an object ID that defines your
place in the list". Pairing `created_at` with `id` makes the position unique
even when timestamps tie (q03), and the condition is an index range rather
than a skip.

### Tradeoffs

- A) breaks at the first insert during a scroll — every later offset shifts by one, so the next page repeats the last post of the previous one; and page 2,000 skips 40,000 rows before returning 20 (q07).
- B) fits — accept: no random access to page N, and a cursor that is only meaningful for this sort order (q10).
- C) wins when a user needs a frozen list for a short, bounded task (a review queue, an export) — here every scrolling user would hold a server-side snapshot for minutes, 40 million rows deep.
- D) breaks at days with thousands of posts — a "page" is unbounded, and quiet days return almost nothing.

## backend-engineering-L2-01-pagination-strategies-q03

```yaml
id: backend-engineering-L2-01-pagination-strategies-q03
format: debug-snippet
difficulty: 3
tags: [keyset-pagination, tie-break, composite-cursor]
source: https://www.postgresql.org/docs/17/queries-limit.html
last-verified: 2026-09-28
status: verified
```

### Stem

The comments feed uses a `created_at` cursor and QA found that comments
posted by a bulk import, all stamped `09:00:00`, vanish between pages. What
is the defect?

### Code

```sql
-- page 1
SELECT id, created_at FROM comments ORDER BY created_at DESC, id DESC LIMIT 2;
-- page 2, cursor = created_at of the last row on page 1
SELECT id, created_at FROM comments
 WHERE created_at < '2026-09-28 09:00:00+00'
 ORDER BY created_at DESC, id DESC LIMIT 2;
```

```
== page 1
 id |       created_at
----+------------------------
  4 | 2026-09-28 09:00:00+00
  3 | 2026-09-28 09:00:00+00
== page 2
 id |       created_at
----+------------------------
  5 | 2026-09-28 08:59:00+00
  6 | 2026-09-28 08:58:00+00
```

### Options

- A) The cursor compares `created_at` alone, so rows sharing the last row's timestamp are excluded; compare `(created_at, id)` instead
- B) The `ORDER BY` needs an index on `(created_at DESC, id DESC)` so that the ties are returned in a stable order between calls
- C) `LIMIT 2` is too small for a bulk import; page sizes must be at least the largest group of equal timestamps
- D) Timestamps need microsecond precision so that no two comments share a value; store `clock_timestamp()` at insert

### Answer

A

### Why

Comments 2 and 1 also carry `09:00:00`, but `created_at < '09:00:00'`
excludes everything with that timestamp, so they fall between page 1 and
page 2. The sort key must identify a row uniquely for a cursor to name a
position, which is why the ORDER BY already breaks ties with `id`: the WHERE
has to follow the same order, `(created_at, id) < ('09:00:00', 3)`, a row
comparison that means "earlier timestamp, or the same timestamp and a lower
id". With that change page 2 returned 2 and 1.

### Why not

- B) The order is already stable because `id` breaks the tie; the index would speed the query without changing which rows the WHERE excludes.
- C) Groups of equal timestamps can be any size (an import of 10,000 rows), and the page size does not change what `<` excludes.
- D) Precision lowers the odds of a tie without removing them, and the import already exists with its shared timestamp.

### Verified-output

```
== page 2, cursor = created_at only
 id |       created_at       
----+------------------------
  5 | 2026-09-28 08:59:00+00
  6 | 2026-09-28 08:58:00+00
== page 2, cursor = (created_at, id)
 id |       created_at       
----+------------------------
  2 | 2026-09-28 09:00:00+00
  1 | 2026-09-28 09:00:00+00
```

docker postgres:17 (PostgreSQL 17.11); comments 1-4 stamped 09:00:00, 5 and
6 one and two minutes earlier.

## backend-engineering-L2-01-pagination-strategies-q04

```yaml
id: backend-engineering-L2-01-pagination-strategies-q04
format: mcq
difficulty: 2
tags: [offset-pagination, page-jumping, admin-tables]
source: https://www.postgresql.org/docs/17/queries-limit.html
last-verified: 2026-09-28
status: verified
```

### Stem

The internal admin tool lists a tenant's invoices in a numbered-page table
with a "go to page" box, sorted by any column the operator clicks. Which
paging do you implement for `GET /admin/invoices`?

Constraints: at most 20,000 invoices per tenant; 50 per page; a few
operators, a few hundred views a day; invoices are appended monthly, not
during a browsing session.

### Options

- A) A keyset cursor on `(created_at, id)`, with "go to page" replaced by next and previous links
- B) A server-side snapshot of the invoice ids per browsing session, paged by position
- C) `?page=N&limit=50` mapped to `OFFSET (N-1)*50`, with an ORDER BY that ends in `id`
- D) A keyset cursor per sortable column, precomputing a cursor for every page boundary on each request

### Answer

C

### Why

The docs' two cautions about OFFSET are that a large offset "might be
inefficient" because skipped rows "still have to be computed inside the
server", and that without a unique ORDER BY you "get an unpredictable subset".
At 20,000 rows the worst page computes 19,950 rows and discards them, a few
milliseconds; the list does not change while an operator browses, so nothing
shifts; and `id` last in the ORDER BY makes the pages deterministic.
Random access to page N is the one thing a cursor cannot offer, and the tool
needs it.

### Tradeoffs

- A) wins when the list changes under the reader or grows past a million rows — here it is static during a session and small, and the constraint asks for page jumping.
- B) wins when operators need a frozen list across many minutes while writes arrive — here writes arrive monthly, so the snapshot buys nothing and costs a store per session.
- C) fits — accept: the last page computes up to 19,950 rows to return 50, and a sort without `id` last would make pages overlap.
- D) breaks at the per-request cost — computing 400 page boundaries per sortable column on each request is more work than the offsets it replaces.

## backend-engineering-L2-01-pagination-strategies-q05

```yaml
id: backend-engineering-L2-01-pagination-strategies-q05
format: cloze-config
difficulty: 2
tags: [link-header, rel-next, web-linking]
source: https://www.rfc-editor.org/rfc/rfc8288.html#section-3
last-verified: 2026-09-28
status: verified
```

### Stem

Partners keep building page URLs by hand and break whenever the cursor
format changes; you decide to send the next page's URL in a standard header
so clients follow it instead. Fill in the link relation.

### Config

```
HTTP/1.1 200 OK
Content-Type: application/json
Link: <https://api.example.com/orders?cursor=eyJpZCI6OTh9&limit=50>; rel="____"
```

### Answer

`next`

### Why

RFC 8288 defines the `Link` header as "a means for serialising one or more
links into HTTP headers", each with a relation type; `next` is the registered
relation for the next resource in a sequence. GitHub's REST API paginates the
same way, with `rel="next"`, `rel="prev"`, `rel="first"` and `rel="last"`
links in the response header, so a client "can use the link header from the
response to request additional pages" without parsing or constructing the
cursor. The cursor stays opaque: change its encoding and clients that follow
the link never notice.

## backend-engineering-L2-01-pagination-strategies-q06

```yaml
id: backend-engineering-L2-01-pagination-strategies-q06
format: order-steps
difficulty: 3
tags: [api-migration, sunset-header, cursor-rollout]
source: https://www.rfc-editor.org/rfc/rfc8594.html
last-verified: 2026-09-28
status: verified
```

### Stem

`GET /orders` has paginated by `offset` for four years and 60 partner
integrations use it; you are moving it to cursors. Order the rollout so no
partner breaks before they have had a chance to move.

### Steps

- A) Add a `cursor` parameter and a `next_cursor` field to responses, while `offset` keeps working as before
- B) Release SDK versions that follow `next_cursor` and stop sending `offset`
- C) Wait until fewer than 1% of `/orders` requests, measured per API key, still send `offset`
- D) Announce the removal date, pointing partners to the cursor-based SDK versions, and add a `Sunset` header to responses that used `offset`
- E) Reject `offset` with 400 and a link to the migration guide

### Answer

A, B, D, C, E

### Why

Clients can only move once the new parameter exists and their SDK uses it,
so A precedes B, and the announcement points partners at those SDK versions,
so B precedes D. The announcement gives every integration the same deadline:
RFC 8594's `Sunset` header "indicates that a URI is likely to become
unresponsive at a specified point in the future", and sending it only on
offset responses reaches exactly the callers who still need to move. The
measurement in C is what the announcement drives, so it follows D and gates
E; rejecting `offset` before the share is small breaks whoever is left.

## backend-engineering-L2-01-pagination-strategies-q07

```yaml
id: backend-engineering-L2-01-pagination-strategies-q07
format: predict-output
difficulty: 3
tags: [offset-cost, explain, deep-pages]
source: https://www.postgresql.org/docs/17/queries-limit.html
last-verified: 2026-09-28
status: verified
```

### Stem

A crawler walks the public catalog page by page, and the deep pages are
now the slowest queries on the primary. `items` has a primary key on `id`
and 1 million rows; what does the plan's Index Scan line report for page
25,001?

### Code

```sql
EXPLAIN (ANALYZE, COSTS OFF, SUMMARY OFF)
SELECT id, name FROM items ORDER BY id LIMIT 20 OFFSET 500000;
```

### Options

- A) `Index Scan using items_pkey ... rows=20`, because the B-tree jumps straight to entry 500,001
- B) `Index Scan using items_pkey ... rows=500020`, because the skipped rows are read and then discarded by the Limit node
- C) `Seq Scan on items ... rows=1000000`, because an OFFSET disables index use and the whole table is sorted
- D) `Index Only Scan using items_pkey ... rows=20`, because the offset is counted inside the index without visiting the heap

### Answer

B

### Why

"The rows skipped by an OFFSET clause still have to be computed inside the
server; therefore a large OFFSET might be inefficient." A B-tree can seek to
a key, not to the 500,001st entry, so the scan walks 500,020 entries and
fetches their heap rows before the Limit node throws 500,000 away: 43 ms
here, growing with the page number. The keyset form `WHERE id > 500000
ORDER BY id LIMIT 20` seeks to the key and reads 20 rows in 0.04 ms.

### Why not

- A) A B-tree is ordered by key value; it has no way to count to the Nth entry without walking there.
- C) The index still serves the ORDER BY; OFFSET changes how many index entries are consumed, not whether the index is used.
- D) The offset is applied to rows the scan produces, each fetched from the heap; and this query selects `name`, which is not in the index.

### Verified-output

```
 Limit (actual time=43.316..43.319 rows=20 loops=1)
   ->  Index Scan using items_pkey on items (actual time=0.013..35.070 rows=500020 loops=1)
(2 rows)

 Limit (actual time=0.038..0.040 rows=20 loops=1)
   ->  Index Scan using items_pkey on items (actual time=0.037..0.039 rows=20 loops=1)
         Index Cond: (id > 500000)
(3 rows)
```

docker postgres:17 (PostgreSQL 17.11); 1,000,000 rows; the second plan is
`WHERE id > 500000 ORDER BY id LIMIT 20`.

## backend-engineering-L2-01-pagination-strategies-q08

```yaml
id: backend-engineering-L2-01-pagination-strategies-q08
format: mcq
difficulty: 3
tags: [total-count, has-more, filtered-lists]
source: https://docs.stripe.com/api/pagination
last-verified: 2026-09-28
status: verified
```

### Stem

Product wants "showing 1-20 of 48,213" above the events list, which users
filter by any combination of type, actor and date range. How do you handle
the total?

Constraints: 40 million events; a `count(*)` over a typical filter takes
2-6 s; the list must answer in under 200 ms; the number may be approximate
or absent, but must not be wrong by more than a few percent if shown.

### Options

- A) Run `count(*)` with the same filters on every list request and return the exact total alongside the page
- B) Return the planner's estimated row count for the filtered query as the total
- C) Return no total; send `has_more` and a next cursor, and show "1-20" with a load-more control
- D) Cache the exact count per filter combination for 60 s and return it on repeat requests

### Answer

C

### Why

An exact count over an arbitrary filter is a scan of every matching row,
which the 2-6 s measurement already shows is beyond the 200 ms budget, and
no precomputed number describes a filter combination nobody has asked for
before. Stripe's list responses carry `has_more`, a boolean: "Whether or not there
are more elements available after this set",
and no total; the client learns what it needs to page, and the page itself
stays a cheap indexed range.

### Tradeoffs

- A) breaks at the 200 ms budget — every list request pays a 2-6 s scan for a number the user glances at.
- B) breaks at the accuracy bound — planner estimates for multi-column filters can be off by orders of magnitude, not a few percent, because the planner assumes independence between columns unless extended statistics exist.
- C) fits — accept: no "of 48,213" and no last-page link; the UI shows a range and a way to load more.
- D) wins when the filter combinations are few and fixed (a handful of tabs) — here they are user-composed, so most requests miss the cache and pay the scan.

## backend-engineering-L2-01-pagination-strategies-q09

```yaml
id: backend-engineering-L2-01-pagination-strategies-q09
format: what-breaks
difficulty: 2
tags: [keyset-pagination, uuid, sort-order]
source: https://docs.stripe.com/api/pagination
last-verified: 2026-09-28
status: verified
```

### Stem

The posts API pages with `WHERE id > $last_id ORDER BY id LIMIT 20`, and
after the switch from serial ids to UUIDs users see a feed in no
recognizable order, though no post repeats or goes missing. Which change
do you make?

Constraints: ids are UUIDv4 and are embedded in partner integrations, so
the id scheme cannot change; the feed must read newest first; `created_at`
is indexed with `id`.

### Scenario

```
page 1: 9b1c…, 0f42…, e771…   (created 2026-09-12, 2026-09-27, 2026-08-30)
page 2: f0aa…, 12d9…, 7c3e…   (created 2026-09-25, 2026-07-02, 2026-09-28)
```

### Options

- A) Switch new posts to UUIDv7 so that id order follows creation time and the id cursor reads newest first
- B) Keep the id cursor and sort each page by `created_at` in the app before rendering
- C) Sort by `created_at DESC` with `OFFSET`, since a cursor needs an ordered key
- D) Order by `(created_at DESC, id DESC)` and make the cursor the last row's `(created_at, id)`

### Answer

D

### Why

A keyset cursor gives stable, non-repeating pages in whatever order the key
defines; UUIDv4 values are random, so the pages are stable and meaningless.
The cursor has to be the sort key the user cares about: `created_at` for
newest-first, with `id` as the tie-breaker (q03), which Stripe's design
mirrors by returning objects "in reverse chronological order" while the
cursor names the last object. The existing `(created_at, id)` index serves
the range directly.

### Tradeoffs

- A) wins when the id scheme is yours to change — here partner integrations pin UUIDv4, and every existing post would keep its random id anyway.
- B) breaks at page boundaries — each page is sorted, but page 2 still holds posts newer than page 1's, so the feed jumps back and forth in time.
- C) breaks at the inserts — hundreds of new posts a minute shift every offset (q01), and deep pages compute and discard their skipped rows (q07).
- D) fits — accept: a two-part cursor to encode and a row comparison in the WHERE clause; the pages read newest first and stay stable.

## backend-engineering-L2-01-pagination-strategies-q10

```yaml
id: backend-engineering-L2-01-pagination-strategies-q10
format: what-breaks
difficulty: 3
tags: [opaque-cursor, sort-change, cursor-validation]
source: https://docs.github.com/en/rest/using-the-rest-api/using-pagination-in-the-rest-api
last-verified: 2026-09-28
status: verified
```

### Stem

A partner switched `?sort=price` on mid-scroll while reusing the cursor
they got under `?sort=created_at`, and the next page came back as a mix of
random-looking rows. What do you change in the API?

Constraints: the API is public with 60 integrations; cursors are base64 of
the last row's sort values; wrong pages must surface as errors, not as
silently odd data.

### Scenario

```
GET /products?sort=created_at&limit=20         -> cursor c1 (last created_at, id)
GET /products?sort=price&cursor=c1&limit=20    -> 20 rows, neither the next page by date nor by price
```

### Options

- A) Encode the sort and filters inside the cursor, and answer 400 when a cursor's sort does not match the request
- B) Apply the requested sort and read the cursor's values as the new sort's keys, since both are just column values
- C) Ignore a cursor whose values do not fit the requested sort and return the first page of the new sort
- D) Move the sort into the path, `/products/by-price?cursor=`, so a cursor from one sort cannot reach the other

### Answer

A

### Why

A cursor is a position in one specific ordering; under a different ORDER BY
the same values mean nothing, and the comparison `(price, id) < (created_at,
id)` produces a page that is neither. GitHub's pagination docs hand clients
the next page as a URL ("The link header contains URLs that you can use to
fetch additional pages of results"), which keeps the cursor opaque; making
it carry the sort and filters it belongs to
lets the server detect a mismatch and refuse it, so the partner sees a 400
with a reason instead of a plausible-looking wrong page.

### Tradeoffs

- A) fits — accept: a longer cursor, a validation step per request, and a documented error type for a mismatched cursor.
- B) breaks at the first mixed request — the cursor's values are compared against columns they were never taken from, which is the page in the scenario.
- C) wins when the client is your own UI and a silent restart is the friendliest recovery — here the constraint says integrations must see an error, and a silent reset hides their bug.
- D) breaks at reuse across paths — nothing stops a client from sending a by-date cursor to `/products/by-price`, so the server still has to validate it.

## backend-engineering-L2-01-pagination-strategies-q11

```yaml
id: backend-engineering-L2-01-pagination-strategies-q11
format: mcq
difficulty: 2
tags: [has-more, limit-plus-one, page-signal]
source: https://docs.stripe.com/api/pagination
last-verified: 2026-09-28
status: verified
```

### Stem

Your cursor-paged list must tell the client whether another page exists,
and the SDK team wants `has_more` in every response. How does the server
compute it?

Constraints: the list runs one query per request with a p99 of 8 ms; no
count query is affordable on this table; an empty extra round trip counts as
a bug in the SDK's tests.

### Options

- A) Run `count(*)` with the same filters and compare it with the rows returned so far
- B) Return `has_more: true` on every page until a request comes back with zero rows
- C) Return the total number of matching rows in every response and let the client compute whether more remain
- D) Query `limit + 1` rows, set `has_more` from whether the extra row came back, return `limit`

### Answer

D

### Why

The one query the page already runs can answer the question: ask for one
row more than the page size, and its presence proves there is a next page
while its absence proves there is not. The extra row is dropped from the
response and the cursor is taken from the last row kept. This is how a
response can carry Stripe's `has_more` ("Whether or not there are more
elements available after this set") without a second query or a count.

### Tradeoffs

- A) breaks at the count — a full scan of the filtered rows per request, which the constraint rules out.
- B) wins when an extra empty request is acceptable to every client — here the SDK's tests treat it as a bug, and a last page that is exactly full always triggers it.
- C) breaks at the same count, and adds a total the API cannot keep cheap (q08).
- D) fits — accept: one extra row fetched per page and a response that must drop it before serializing.

## backend-engineering-L2-01-pagination-strategies-q12

```yaml
id: backend-engineering-L2-01-pagination-strategies-q12
format: cloze-config
difficulty: 2
tags: [stripe-pagination, starting-after, object-id-cursor]
source: https://docs.stripe.com/api/pagination
last-verified: 2026-09-28
status: verified
```

### Stem

Your reconciliation job lists Stripe customers 100 at a time and must
continue from the last customer of the previous page. Fill in the query
parameter that names that place in the list.

### Config

```
GET /v1/customers?limit=100&____=cus_4QFJOjw2pOmAGJ
```

### Answer

`starting_after`

### Why

Stripe's list methods "use cursor-based pagination through the
`starting_after` and `ending_before` parameters. Both parameters accept an
existing object ID value" and return objects in reverse chronological order:
"if you make a list request and receive 100 objects, ending with `obj_foo`,
your subsequent call can include `starting_after=obj_foo` to fetch the next
page of the list". The cursor is the last object's id, not a count, so a
customer created while the job runs cannot shift the pages. `ending_before`
walks the other way, and `limit` alone restarts from the newest object.
