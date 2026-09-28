---
lesson: backend-engineering-L3-05-n-plus-one-queries
title: N+1 queries & batching
skill: backend-engineering
track: performance
level: L3
status: verified
version-pin: "PostgreSQL 17.11, Node 22.23.3, pg 8.23.0 (code items); concepts unpinned"
question-count: 12
updated: 2026-09-28
---

## backend-engineering-L3-05-n-plus-one-queries-q01

```yaml
id: backend-engineering-L3-05-n-plus-one-queries-q01
format: debug-snippet
difficulty: 3
tags: [pg-stat-statements, calls-ratio, per-row-lookup]
source: https://www.postgresql.org/docs/17/pgstatstatements.html
last-verified: 2026-09-28
status: verified
```

### Stem

The orders list endpoint's p95 doubled after a release; `pg_stat_statements`,
reset and then loaded with 100 requests of one 50-order page, shows the rows
below. What is the defect?

Constraints: `customers.id` is the primary key; the pool has 10 connections;
PostgreSQL 17.

### Code

```
 calls | mean_ms | total_ms | query
-------+---------+----------+---------------------------------------------------------------
  5000 |   0.002 |        9 | SELECT id, name FROM customers WHERE id = $1
   100 |   0.112 |       11 | SELECT id, customer_id, total_cents FROM orders_n ORDER BY i
```

### Options

- A) The customer lookup runs once per order row, 50 times per page; load the page's customers with one `WHERE id = ANY($1)` query
- B) The customer lookup is missing an index, which is why it is called so often; the executor retries the scan for every row it visits
- C) The list query is the slow one at 0.112 ms; the per-row lookups are cheap and cannot be what moved the endpoint's p95
- D) The pool is too small for 5,000 lookups; raise it to 50 so the per-row queries can run in parallel instead of queueing

### Answer

A

### Why

`calls` is the "number of times the statement was executed"
(pg_stat_statements docs): 5,000 calls for 100 pages is 50 per page, one
per order, the N+1 signature. Each call is 2 µs of execution, so the 9 ms
total is invisible in the database; the cost is 50 round trips of pool
checkout, network and driver work per request. One `= ANY($1)` per page
makes it 2 statements (200 lookups became 1 query in q02).

### Why not

- B) A mean of 0.002 ms is a primary-key lookup; a missing index would show in mean time, not in calls.
- C) Total server time is 20 ms for 100 requests; the endpoint's time is spent between the queries, not inside them.
- D) Parallel per-row queries are still 50 queries, and now hold up to 50 connections per request (q10).

### Verified-output

```
┌─────────┬────────┬─────────┬──────────┬────────────────────────────────────────────────────────────────┐
│ (index) │ calls  │ mean_ms │ total_ms │ query                                                          │
├─────────┼────────┼─────────┼──────────┼────────────────────────────────────────────────────────────────┤
│ 0       │ '5000' │ '0.002' │ '9'      │ 'SELECT id, name FROM customers WHERE id = $1'                 │
│ 1       │ '100'  │ '0.112' │ '11'     │ 'SELECT id, customer_id, total_cents FROM orders_n ORDER BY i' │
└─────────┴────────┴─────────┴──────────┴────────────────────────────────────────────────────────────────┘
```
docker postgres:17 (PostgreSQL 17.11) with `pg_stat_statements`, Node 22.23.3 with pg 8.23.0; `pg_stat_statements_reset()`, then 100 pages of 50 orders with one customer lookup per order

## backend-engineering-L3-05-n-plus-one-queries-q02

```yaml
id: backend-engineering-L3-05-n-plus-one-queries-q02
format: predict-output
difficulty: 3
trap: true
tags: [promise-all, batching-vs-concurrency, any-array]
source: https://www.postgresql.org/docs/17/functions-comparisons.html
last-verified: 2026-09-28
status: verified
```

### Stem

A teammate "fixed" the N+1 by wrapping the per-row lookups in `Promise.all`.
The script below counts statements sent for four strategies over a 200-order
page; what does it print for `parallel` and `any`?

Constraints: Node 22, pg 8.23, PostgreSQL 17; 200 orders across at most
1,000 customers; pool of 10.

### Code

```js
let queries = 0
const q = (...a) => { queries++; return pool.query(...a) }
const page = (await q('SELECT id, customer_id FROM orders_n ORDER BY id LIMIT 200')).rows
const run = async (label, fn) => { queries = 0; await fn(); console.log(`${label} queries=${queries}`) }

await run('loop',     async () => { for (const o of page) await q('SELECT name FROM customers WHERE id = $1', [o.customer_id]) })
await run('parallel', async () => { await Promise.all(page.map((o) => q('SELECT name FROM customers WHERE id = $1', [o.customer_id]))) })
await run('any',      async () => { await q('SELECT id, name FROM customers WHERE id = ANY($1::int[])', [[...new Set(page.map((o) => o.customer_id))]]) })
await run('join',     async () => { await q('SELECT o.id, c.name FROM orders_n o JOIN customers c ON c.id = o.customer_id ORDER BY o.id LIMIT 200') })
```

### Options

- A) `parallel queries=1` and `any queries=1`: both make one round trip once the driver pipelines the concurrent statements
- B) `parallel queries=200` and `any queries=200`: `= ANY` expands to one query per array element on the server side
- C) `parallel queries=200` and `any queries=1`: concurrency changes when the 200 queries run, not how many there are
- D) `parallel queries=10` and `any queries=1`: the pool of 10 coalesces the concurrent statements into one query per connection

### Answer

C

### Why

`Promise.all` starts all 200 promises before awaiting, but each still calls
`pool.query`, so 200 statements reach the server, at most 10 at a time
through the pool. Batching means changing the statement, not its
scheduling: with `= ANY (array)` "the left-hand expression is evaluated and
compared to each element of the array using the given operator" (row and
array comparisons docs), so the ids travel as a single parameter and come
back in a single result.

### Why not

- A) The driver does not merge distinct statements; pipelining, where used, sends them back to back and each is still executed.
- B) `= ANY(array)` is one statement with one array parameter; the server iterates the array inside one scan.
- D) A pool bounds concurrency; it never rewrites or merges queries.

### Verified-output

```
loop      queries=200 ms=26
parallel  queries=200 ms=35
any       queries=1 ms=1
join      queries=1 ms=3
```
Node 22.23.3, pg 8.23.0, docker postgres:17 (PostgreSQL 17.11) on the same Docker network; 5,000 orders over 1,000 customers

## backend-engineering-L3-05-n-plus-one-queries-q03

```yaml
id: backend-engineering-L3-05-n-plus-one-queries-q03
format: mcq
difficulty: 4
tags: [limit-after-join, two-queries, nested-children]
source: https://www.postgresql.org/docs/17/sql-select.html
last-verified: 2026-09-28
status: verified
```

### Stem

`GET /orders?page=n` must return 50 orders, each with its line items (up to
20 per order); the first draft fetches the items per order. Which query shape
do you use?

Constraints: PostgreSQL 17; pool of 10 per instance; line items are mapped to
typed model objects by the ORM; the response nests items under each order.

### Options

- A) One query: `orders JOIN line_items ... ORDER BY o.id LIMIT 50`, grouped into orders in application code
- B) Two queries: the 50 orders with `LIMIT 50`, then `line_items WHERE order_id = ANY($1)` with the 50 ids, grouped in code
- C) Fifty-one queries as drafted, but issued with `Promise.all` so the item fetches overlap instead of running one after another
- D) One query with a correlated `json_agg` subquery per order, so the database returns each order with its items already nested

### Answer

B

### Why

LIMIT restricts the rows the whole query returns, which for a join means
joined rows, so `JOIN ... LIMIT 50` returned 50 item rows covering 3 orders
(reproduced).
Even with the limit fixed by a subquery, a page of 50 orders with 20 items
each is 1,000 joined rows repeating every order's columns 20 times. Two
statements keep LIMIT on the parent and fetch every child of the page in one
round trip keyed by the parent ids.

### Tradeoffs

- A) breaks at the LIMIT — it counts joined rows, so the "page of 50" held 3 orders, and fixing that with a subquery still repeats every order's columns once per item.
- B) fits — accept: two round trips and grouping code, and an item result that can reach 1,000 rows per page. LIMIT stays on orders and the items arrive in one statement.
- C) wins when the round trips cannot be avoided (children from fifty different tables) — here they can, and 50 concurrent statements per request take the whole pool for one page.
- D) wins when the response can be built straight from JSON the database produced — here the items must pass through the ORM's typed mapping, which `json_agg` bypasses.

### Verified-output

```
JOIN ... LIMIT 50      -> rows=50 distinct orders=3
LIMIT 50, then = ANY  -> orders=50 item rows=1000
json_agg subquery      -> rows=50 skus in first row=20
```
Node 22.23.3, pg 8.23.0, docker postgres:17 (PostgreSQL 17.11); 5,000 orders with 20 line items each

## backend-engineering-L3-05-n-plus-one-queries-q04

```yaml
id: backend-engineering-L3-05-n-plus-one-queries-q04
format: predict-output
difficulty: 4
trap: true
tags: [batching-loader, event-loop-tick, sequential-await]
source: https://www.postgresql.org/docs/17/functions-comparisons.html
last-verified: 2026-09-28
status: verified
```

### Stem

You wrote a minimal batching loader (collect the ids requested in one tick,
load them with one `= ANY` query); a teammate uses it inside a `for` loop.
What does the script print?

Constraints: Node 22, pg 8.23, PostgreSQL 17; 50 orders on the page.

### Code

```js
function makeLoader() {
  let pending = null
  return (id) => new Promise((resolve, reject) => {
    if (!pending) {
      pending = []
      queueMicrotask(async () => {
        const batch = pending; pending = null; queries++
        const { rows } = await pool.query('SELECT id, name FROM customers WHERE id = ANY($1::int[])', [batch.map((b) => b.id)])
        const byId = new Map(rows.map((r) => [r.id, r])); batch.forEach((b) => b.resolve(byId.get(b.id)))
      })
    }
    pending.push({ id, resolve, reject })
  })
}
let load = makeLoader(); queries = 0
for (const o of orders) o.customer = await load(o.customer_id)            // teammate's version
console.log(`for..await  queries=${queries}`)
load = makeLoader(); queries = 0
await Promise.all(orders.map(async (o) => { o.customer = await load(o.customer_id) }))
console.log(`Promise.all queries=${queries}`)
```

### Options

- A) `for..await queries=1` and `Promise.all queries=1`: the loader batches by key set, so both loops produce one query
- B) `for..await queries=50` and `Promise.all queries=50`: a microtask runs after each `load` call, so nothing ever batches
- C) `for..await queries=1` and `Promise.all queries=50`: the sequential loop keeps one batch open across iterations, while `map` fires 50 separate loads
- D) `for..await queries=50` and `Promise.all queries=1`: `await` in the loop yields before the next `load` call, so each batch holds one id

### Answer

D

### Why

The loader flushes on a microtask. `await load(...)` inside the loop
suspends the loop until that promise resolves, which happens after the
flush, so each flush sees one id. `Promise.all(orders.map(...))` calls
`load` 50 times synchronously before any await resolves, so one flush sees
all 50 ids and sends one `= ANY` statement. A batching loader only batches
what callers request concurrently; a sequential loop defeats it silently.

### Why not

- A) Batching is per flush, not per key set; the loader cannot see ids that have not been requested yet.
- B) The microtask runs after the current synchronous work, which is exactly why the concurrent version batches.
- C) Reversed: the loop is what serializes, and `map` is what puts all 50 requests into one tick.

### Verified-output

```
for..await  queries=50
Promise.all queries=1
```
Node 22.23.3, pg 8.23.0, docker postgres:17 (PostgreSQL 17.11)

## backend-engineering-L3-05-n-plus-one-queries-q05

```yaml
id: backend-engineering-L3-05-n-plus-one-queries-q05
format: order-steps
difficulty: 3
tags: [diagnosis, pg-stat-statements, replay-load]
source: https://www.postgresql.org/docs/17/pgstatstatements.html
last-verified: 2026-09-28
status: verified
```

### Stem

An endpoint's latency grows with the size of the page it returns, and you
suspect a per-row query. Order the diagnosis so the fix is proven, not
guessed.

Constraints: `pg_stat_statements` is loaded on staging; staging takes
replayed traffic.

### Steps

- A) `SELECT pg_stat_statements_reset()` on staging
- B) Replay a known load: 100 requests of one 50-row page
- C) Sort `pg_stat_statements` by `calls` and look for a statement whose calls equal the page size times the request count
- D) Find the code path that issues that statement per row and replace it with one `= ANY($1)` or join per page
- E) Reset, replay the same 100 requests, and confirm the statement's calls dropped to the request count and the endpoint's p95 moved

### Answer

A, B, C, D, E

### Why

The counters must start from a known state (A) under a known load (B), or
"5,000 calls" means nothing. `calls`, not time, is the N+1 signature, since
each call is cheap and only the count betrays it (C). The fix changes the
statement, not its scheduling (D). The same replay after the change is what
turns "should be faster" into a number, in the view and at the endpoint (E).

## backend-engineering-L3-05-n-plus-one-queries-q06

```yaml
id: backend-engineering-L3-05-n-plus-one-queries-q06
format: cloze-config
difficulty: 4
tags: [lateral-join, top-n-per-parent, single-statement]
source: https://www.postgresql.org/docs/17/sql-select.html
last-verified: 2026-09-28
status: verified
also: [postgres-L1-02-joins]
```

### Stem

The order list must show each order's three newest line items; the draft
runs one `LIMIT 3` query per order. Fill the keyword that lets the subquery
use `o.id`, so the whole page is one statement.

Constraints: PostgreSQL 17; 50 orders per page; "three newest" is per order,
not per page.

### Config

```sql
SELECT o.id, li.sku
FROM orders_n o
CROSS JOIN ____ (
  SELECT sku FROM line_items
  WHERE order_id = o.id
  ORDER BY id DESC LIMIT 3
) li
ORDER BY o.id
LIMIT 50;
```

### Answer

`LATERAL` (accepted: `lateral`)

### Why

"The LATERAL key word can precede a sub-SELECT FROM item. This allows the
sub-SELECT to refer to columns of FROM items that appear before it in the
FROM list" (SELECT docs); without it "each sub-SELECT is evaluated
independently and so cannot cross-reference any other FROM item". The
per-order `LIMIT 3` then runs inside one statement, once per order row,
instead of 50 round trips; a plain `= ANY` batch cannot say "top three per
order".

### Verified-output

```
 id |  sku   
----+--------
  1 | sku-20
  1 | sku-19
  1 | sku-18
  2 | sku-20
  2 | sku-19
  2 | sku-18
(6 rows)
```
docker postgres:17 (PostgreSQL 17.11), the query above with `LATERAL` filled in and `LIMIT 6`

## backend-engineering-L3-05-n-plus-one-queries-q07

```yaml
id: backend-engineering-L3-05-n-plus-one-queries-q07
format: debug-snippet
difficulty: 4
tags: [bind-parameters, int16-limit, unnest-arrays]
source: https://www.postgresql.org/docs/17/protocol-message-formats.html
last-verified: 2026-09-28
status: verified
```

### Stem

The nightly importer batches 20,000 events into one INSERT with a
placeholder per value and fails with the error below. What is the fix?

Constraints: Node 22, pg 8.23; PostgreSQL 17; the rows must land in one
statement or one transaction.

### Code

```js
const rows = events.map((e) => [e.id, e.kind, e.ts, e.payload])          // 20,000 rows
const values = rows.map((_, i) => `($${i * 4 + 1}, $${i * 4 + 2}, $${i * 4 + 3}, $${i * 4 + 4})`).join(',')
await pool.query(`INSERT INTO events (id, kind, ts, payload) VALUES ${values}`, rows.flat())
```

```
error: bind message has 14464 parameter formats but 0 parameters
```

### Options

- A) The error is a driver bug with large parameter arrays; upgrade `pg`, or fall back to interpolating the values into the SQL text
- B) The Bind message counts parameters in 16 bits, so 80,000 wraps to 14,464; send four arrays and `INSERT ... SELECT FROM unnest(...)`, or chunk below 65,535 parameters
- C) 20,000 rows exceed the statement length limit; split into batches of 1,000 rows so the statement text stays under the 1 MB ceiling
- D) `ts` is a JavaScript Date that the server cannot bind as a timestamptz; cast the column in SQL and the two parameter counts will line up again

### Answer

B

### Why

In the Bind message "the number of parameter values that follow" is an
Int16 (protocol message formats), so 80,000 is sent as 80,000 - 65,536 =
14,464 and the server sees a count that no longer matches. One array
parameter per column carries any number of rows: `unnest` of four arrays
inserted the 20,000 rows with 4 parameters (reproduced), and COPY is the
other unbounded route.

### Why not

- A) The driver wrote what the protocol can express; interpolating values reopens SQL injection to save a cast.
- C) No statement-length limit is involved; the count field, not the text, overflowed.
- D) Dates bind fine; the message names formats and parameters, not a type.

### Verified-output

```
one INSERT with 20000 rows x 4 columns = 80000 parameters -> bind message has 14464 parameter formats but 0 parameters
unnest of 4 arrays = 4 parameters -> inserted 20000 rows
```
Node 22.23.3, pg 8.23.0, docker postgres:17 (PostgreSQL 17.11)

## backend-engineering-L3-05-n-plus-one-queries-q08

```yaml
id: backend-engineering-L3-05-n-plus-one-queries-q08
format: what-breaks
difficulty: 3
tags: [multi-row-insert, autocommit-cost, copy]
source: https://www.postgresql.org/docs/17/sql-copy.html
last-verified: 2026-09-28
status: verified
```

### Stem

The importer inserts 2 million rows a night with one INSERT per row in
autocommit and now overruns its window. Which change do you make?

Constraints: rows may already exist and must be upserted with
`ON CONFLICT (id) DO UPDATE`; the importer streams rows from an HTTP source;
PostgreSQL 17.

### Scenario

```
100,000 single-row INSERTs, autocommit:          202.5 s
100 INSERTs of 1,000 rows each, one transaction:   0.49 s
COPY FROM csv, 100,000 rows:                       0.19 s
```

### Options

- A) Keep the single-row INSERTs but open one transaction for the whole night's run, so that only one commit is paid at the end
- B) Multi-row `INSERT ... VALUES (...), (...)` in chunks of 1,000 rows with the ON CONFLICT clause, committing each chunk
- C) Stream everything through `COPY FROM STDIN`, the fastest load path there is, and skip the upsert for this run
- D) Run 32 importer workers, each doing single-row autocommit INSERTs on its own slice of the stream

### Answer

B

### Why

A single-row autocommit insert pays a round trip and a commit per row, about
2 ms each measured, 202 s for 100,000 rows. A multi-row statement pays one of
each per 1,000 rows (0.49 s per 100,000, 400 times faster) and keeps
INSERT's `ON CONFLICT` clause. COPY is faster still, but COPY FROM "copies
data from a file to a table (appending the data to whatever is in the table
already)" and has no conflict action, so the upsert would need a staging
table first.

### Tradeoffs

- A) breaks at the crash at 05:00 — one transaction for the night rolls back every row inserted, and until then holds 2 million row locks and pins VACUUM's cutoff, while the 2 million round trips remain.
- B) fits — accept: 1,000-row statements to build (or four `unnest` arrays), and a partial load if a chunk fails midway. Round trips and commits drop a thousandfold and the upsert stays.
- C) wins when the target is empty or a staging table that is merged afterwards with `INSERT ... SELECT ... ON CONFLICT` — here loading straight into the live table skips the upsert the data needs.
- D) wins when the per-row cost is client-side CPU that can be spread — here it is a server round trip and commit per row, which 32 workers multiply against the same WAL rather than remove.

### Verified-output

```
100,000 single-row INSERTs, autocommit: 3:22.53 total
100000
100 INSERTs of 1,000 rows each, one transaction: 0.487 total
100000
COPY FROM csv (100,000 rows): 0.186 total
100000
```
docker postgres:17 (PostgreSQL 17.11), psql fed from generated SQL files, timed from the host; each run followed by `SELECT count(*)`

## backend-engineering-L3-05-n-plus-one-queries-q09

```yaml
id: backend-engineering-L3-05-n-plus-one-queries-q09
format: mcq
difficulty: 3
tags: [http-n-plus-one, expand-parameter, round-trips]
source: https://docs.stripe.com/api/expanding_objects
last-verified: 2026-09-28
status: verified
also: [system-design-L2-06-api-design]
```

### Stem

The mobile order list calls `GET /orders` (50 ids) and then
`GET /customers/{id}` for each; at 200 ms RTT the screen takes seconds.
Which API change do you make?

Constraints: you own the API and the app; the list screen shows the
customer's current name inline; other screens fetch customers on their own.

### Options

- A) Let the list embed related objects on request (`GET /orders?expand[]=customer`), so one round trip returns orders with their customers
- B) Add `GET /customers?ids=1,2,...` so the app fetches the page's customers in a second round trip once the list of orders has arrived
- C) Denormalize `customer_name` into each order row at write time, so the list needs no customer lookup at all
- D) Cache customers on the device for a day, so only customers not seen recently cost a round trip on this screen

### Answer

A

### Why

Stripe's API lets a request name related objects in an `expand[]` parameter
and returns them inline instead of as ids to fetch separately, and several
can be expanded "at the same time by identifying multiple items in the
expand array" (expanding responses). Two dependent round trips at 200 ms
are 400 ms before the first row renders; one is 200, and the server does the
join with the batching from q02.

### Tradeoffs

- A) fits — accept: a larger list response, and an expand parameter to validate and cap. The screen's data arrives in one round trip.
- B) wins when several screens need the same customer objects and share a client cache keyed by id — here the list is one screen, and it still costs two dependent round trips.
- C) wins when the name at the time of the order is the meaning wanted (an invoice) — here the list shows the current name, so every rename must fan out to every order row.
- D) wins when the working set of customers is small and stable — here a day-old name shows until the cache expires, and a cold start still costs the 50 calls.

## backend-engineering-L3-05-n-plus-one-queries-q10

```yaml
id: backend-engineering-L3-05-n-plus-one-queries-q10
format: debug-snippet
difficulty: 4
tags: [pool-exhaustion, parallel-n-plus-one, connection-timeout]
source: https://www.postgresql.org/docs/17/runtime-config-connection.html
last-verified: 2026-09-28
status: verified
```

### Stem

After the `Promise.all` change, the endpoint fails under 40 concurrent
requests with the error below although the database is idle. What is the
defect?

Constraints: pool `max: 10`, `connectionTimeoutMillis: 2000`; each request
issues 50 per-row lookups concurrently; PostgreSQL 17 with the default
`max_connections`.

### Code

```js
const pool = new pg.Pool({ max: 10, connectionTimeoutMillis: 2000, ... })
const request = () => Promise.all(Array.from({ length: 50 }, () => pool.query('SELECT pg_sleep(0.05)')))
const results = await Promise.allSettled(Array.from({ length: 40 }, request))
```

```
requests=40 queries=2000 pool max=10 -> failed requests=33 in 2039 ms
first error: timeout exceeded when trying to connect
waiting in pool queue at end: 49
```

### Options

- A) `connectionTimeoutMillis` is too low for 40 requests; raise it to 30 s so queued queries wait their turn instead of failing
- B) The pool is too small for the concurrency; set `max: 2000` so every in-flight query gets a connection of its own
- C) Each request queues 50 queries on a pool of 10, so 2,000 queries wait behind 10 connections; batch each request's lookups into one query
- D) The pool leaks: `pool.query` does not release the client back to the pool, so after 10 requests nothing can connect at all

### Answer

C

### Why

`pool.query` acquires a client per statement: 40 × 50 = 2,000 acquisitions
for 10 clients, each holding one for 50 ms, so most wait longer than the 2 s
timeout and fail (33 of 40 requests, 49 still queued at the end). Batching
makes it 40 acquisitions. The parallel N+1 did not remove the 50 queries; it
moved their wait from the network to the pool queue.

### Why not

- A) Longer waits still queue 2,000 queries behind 10 connections; p99 becomes seconds instead of errors.
- B) A server backend per connection: 2,000 per app instance is far past the default `max_connections` of 100 (runtime-config-connection), before the second instance connects.
- D) `pool.query` releases on completion; the queue is full of live requests, not leaked clients.

### Verified-output

```
requests=40 queries=2000 pool max=10 -> failed requests=33 in 2039 ms
first error: timeout exceeded when trying to connect
waiting in pool queue at end: 49
```
Node 22.23.3, pg 8.23.0, docker postgres:17 (PostgreSQL 17.11); each query is `SELECT pg_sleep(0.05)`

## backend-engineering-L3-05-n-plus-one-queries-q11

```yaml
id: backend-engineering-L3-05-n-plus-one-queries-q11
format: mcq
difficulty: 3
tags: [in-list-arity, statement-shapes, any-array]
source: https://www.postgresql.org/docs/17/pgstatstatements.html
last-verified: 2026-09-28
status: verified
```

### Stem

Your batched lookups build `WHERE id IN ($1, $2, ...)` with one placeholder
per id, and `pg_stat_statements` now holds hundreds of rows for the "same"
query. Which shape do you standardize on?

Constraints: id lists range from 1 to 500 entries; the driver caches prepared
statements by text; PostgreSQL 17.

### Options

- A) `IN ($1, ..., $n)` padded to the next power of two with repeated ids, so the number of distinct shapes stays small
- B) A temporary table filled with the ids and joined, so the query text does not change and the ids do not appear in it
- C) `IN (...)` as it is, with `pg_stat_statements.max` raised so the many entries stop being evicted from the view
- D) `WHERE id = ANY($1::bigint[])`, one array parameter whatever the length of the list

### Answer

D

### Why

pg_stat_statements groups by normalized query text, "hash code to identify
identical normalized queries" (`queryid`); every list length is a different
text, so 20 lengths produced 20 entries with one call each while the array
form produced one entry with 20 calls (reproduced). The driver's
prepared-statement cache splits the same way. One array parameter is one
statement, one plan-cache entry and one row for any length.

### Tradeoffs

- A) wins when the driver cannot bind arrays — here it can, and padding still leaves about nine shapes plus a trick every reader must be told about.
- B) wins when the list is tens of thousands of ids or comes with per-id data — here a temp table costs a round trip to create and one to fill, per request.
- C) breaks at the next new list length — the entries keep multiplying, and calls for the same intent stay split across them however large the view.
- D) fits — accept: an explicit array cast, and a driver that binds arrays. One text, one plan-cache entry, one pg_stat_statements row.

### Verified-output

```
┌─────────┬────────────────────┬────────────┬───────┐
│ (index) │ shape              │ statements │ calls │
├─────────┼────────────────────┼────────────┼───────┤
│ 0       │ '= ANY($1)'        │ '1'        │ '20'  │
│ 1       │ 'IN ($1, $2, ...)' │ '20'       │ '20'  │
└─────────┴────────────────────┴────────────┴───────┘
```
Node 22.23.3, pg 8.23.0, docker postgres:17 (PostgreSQL 17.11) with `pg_stat_statements`; lists of 1 to 20 ids sent once each in both shapes

## backend-engineering-L3-05-n-plus-one-queries-q12

```yaml
id: backend-engineering-L3-05-n-plus-one-queries-q12
format: mcq
difficulty: 4
tags: [counter-column, count-per-parent, denormalization]
source: https://www.postgresql.org/docs/17/sql-explain.html
last-verified: 2026-09-28
status: verified
```

### Stem

The feed page shows 50 posts with their comment counts; the draft runs
`SELECT count(*) FROM comments WHERE post_id = $1` per post. Which design do
you ship?

Constraints: the busiest posts have 2 million comments; the feed serves 5,000
requests/s; counts must survive a cache restart without a rebuild;
PostgreSQL 17.

### Options

- A) One query per page: `SELECT post_id, count(*) ... WHERE post_id = ANY($1) GROUP BY post_id`, so 50 counts arrive in one statement
- B) A correlated subquery `(SELECT count(*) ...)` in the posts query, so the counts come with the posts in one round trip
- C) A `comments_count` column on `posts`, incremented in the same transaction as each comment insert, read with the post
- D) A Redis counter per post, `INCR`ed on each comment insert and read back with one `MGET` for the 50 posts on the page

### Answer

C

### Why

A count is a scan of the post's comment entries every time it runs:
`EXPLAIN (ANALYZE)` shows 61 ms for a 2-million-comment post (reproduced),
and 50 such counts per request are 3 s of database time per feed request,
batched or not. A stored count costs one row update per comment and is
read for free with the post; in the same transaction it cannot drift, and
it survives any restart because it is a column.

### Tradeoffs

- A) breaks at the busiest posts — batching removes 49 round trips but still scans 2 million entries per big post per request, at 5,000 requests/s.
- B) wins when counts are small (tens of comments per post) — here the correlated count is the same 61 ms scan, now inside the posts query.
- C) fits — accept: an extra row update per comment insert and delete, a backfill to seed the column, and contention on a viral post's row.
- D) wins when a few seconds of drift and a rebuild after a restart are acceptable (a like counter) — here a comment committed in Postgres while Redis is down is never counted.

### Verified-output

```
  count  
---------
 2008000
(1 row)

Time: 60.900 ms
                                  QUERY PLAN                                  
------------------------------------------------------------------------------
 Finalize Aggregate (actual rows=1 loops=1)
   ->  Gather (actual rows=3 loops=1)
         Workers Planned: 2
         Workers Launched: 2
         ->  Partial Aggregate (actual rows=1 loops=3)
               ->  Parallel Seq Scan on comments (actual rows=669333 loops=3)
                     Filter: (post_id = 1)
                     Rows Removed by Filter: 130667
```
docker postgres:17 (PostgreSQL 17.11), `comments` with 2,400,000 rows, 2,008,000 of them on post 1, btree index on `post_id`; `SELECT count(*) FROM comments WHERE post_id = 1` with `\timing`, then `EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF, SUMMARY OFF)`
