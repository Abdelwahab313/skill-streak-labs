---
lesson: backend-engineering-L2-03-caching-basics
title: "Caching: cache-aside & TTLs"
skill: backend-engineering
track: performance
level: L2
status: verified
version-pin: "Redis 8.10.2, PostgreSQL 17.11, Node 22.22.3 (code items); concepts unpinned"
question-count: 12
updated: 2026-09-28
---

## backend-engineering-L2-03-caching-basics-q01

```yaml
id: backend-engineering-L2-03-caching-basics-q01
format: mcq
difficulty: 3
tags: [cache-aside, shared-cache, in-process-cache]
source: https://redis.io/docs/latest/develop/pubsub/
last-verified: 2026-09-28
status: verified
also: [system-design-L1-04-caching-intro]
```

### Stem

Product pages read `products` 3,000 times a second across 12 API instances
and the database is at its limit; merchandisers edit prices through the
same API. Which cache do you add?

Constraints: a price edit must be visible on the next request from any
instance; Redis is already deployed; a product row is 2 KB; PostgreSQL
stays the system of record.

### Options

- A) An in-process LRU per instance with a 5 s TTL, so each instance refreshes on its own
- B) Cache-aside in Redis with a TTL, and delete `product:{id}` in the write path after the price commits
- C) An in-process LRU per instance, invalidated by a Redis pub/sub message the write path publishes
- D) Write-through: the write path stores the new row in Redis, and reads use Redis only

### Answer

B

### Why

One shared cache gives the write path one key to remove, and a deleted key
means the next read on any instance misses and reloads the committed row;
the TTL is the backstop for a missed delete. Invalidating 12 private caches
needs a broadcast, and Redis pub/sub "exhibits at-most-once message
delivery semantics ... If the subscriber is unable to handle the message
(for example, due to an error or a network disconnect) the message is
forever lost", so an instance that was reconnecting keeps the old price
until its TTL.

### Tradeoffs

- A) wins when 5 s of stale prices is acceptable — here the constraint is the next request, and 12 instances each keep their own stale copy for up to 5 s.
- B) fits — accept: a network hop per read and a delete per price edit, plus the ordering rule that the delete runs after the commit (q12).
- C) breaks at a missed message — pub/sub is at-most-once, so an instance that was disconnected during the publish serves the old price until its entry ages out, with no way to tell.
- D) wins when Redis can be the read path's only source — here an entry evicted under memory pressure or lost on a Redis restart has no fallback to PostgreSQL, and every product must be written to Redis before it can be read.

## backend-engineering-L2-03-caching-basics-q02

```yaml
id: backend-engineering-L2-03-caching-basics-q02
format: predict-output
difficulty: 2
tags: [redis-ttl, set-overwrite, keepttl]
source: https://redis.io/docs/latest/commands/expire/
last-verified: 2026-09-28
status: verified
```

### Stem

Redis memory has grown for weeks even though every cache entry is written
with a 60 s TTL; the refresh path overwrites entries with a plain `SET`.
What do the two `TTL` calls print?

### Code

```
SET product:42 '{"price":1999}' EX 60
TTL product:42
SET product:42 '{"price":1899}'
TTL product:42
```

### Options

- A) `60` then `60`: overwriting a key's value leaves its expiry in place
- B) `60` then `-2`: a `SET` without `EX` deletes and recreates the key, so the second `TTL` finds nothing
- C) `60` then `-1`: the second `SET` replaced the key with one that has no expiry
- D) `60` then `300`: the second `SET` reset the expiry to the server's default TTL

### Answer

C

### Why

The EXPIRE docs: "The timeout will only be cleared by commands that delete
or overwrite the contents of the key, including DEL, SET, GETSET and all the
*STORE commands", while "all the operations that conceptually alter the
value stored at the key without replacing it with a new one will leave the
timeout untouched" (INCR, LPUSH, HSET). Every refresh turned an expiring key
into a permanent one, which is the memory growth. `SET ... KEEPTTL` keeps
the remaining expiry (60 in the rerun), or pass `EX` again.

### Why not

- A) That holds for INCR or HSET, which alter the value in place; SET replaces the whole key, expiry included.
- B) `-2` is the reply for a key that does not exist; the key is present, it just has no expiry (`-1`).
- D) Redis has no default TTL; a key either carries an expiry set by a command or lives until deleted or evicted.

### Verified-output

```
OK
60
OK
-1
== with KEEPTTL
OK
OK
60
== INCR keeps the expiry
OK
2
60
```

docker redis:8 (redis_version 8.10.2), redis-cli; the KEEPTTL block ran
`SET product:43 ... EX 60`, `SET product:43 ... KEEPTTL`, `TTL product:43`.

## backend-engineering-L2-03-caching-basics-q03

```yaml
id: backend-engineering-L2-03-caching-basics-q03
format: cloze-config
difficulty: 2
tags: [vary, cache-key, content-negotiation]
source: https://www.rfc-editor.org/rfc/rfc9111.html#name-calculating-cache-keys-with
last-verified: 2026-09-28
status: verified
```

### Stem

Since `GET /products/42` went behind a shared HTTP cache, French users
sometimes receive the English description: the response depends on the
request's `Accept-Language` but the cache keys on the URL alone. Fill in
the header that fixes the cache key.

### Config

```
HTTP/1.1 200 OK
Content-Type: application/json
Content-Language: fr
Cache-Control: public, max-age=300
____: Accept-Language
```

### Answer

`Vary`

### Why

RFC 9111: when a stored response contains a Vary header field, "the cache
MUST NOT use that stored response without revalidation unless all the
presented request header fields nominated by that Vary field value match
those fields in the original request". Naming `Accept-Language` makes the
language part of the cache key, so the French and English responses are
stored side by side instead of the first one winning. Name only the headers
the response really depends on: `Vary: *` or `Vary: User-Agent` fragments
the cache into near-useless entries.

## backend-engineering-L2-03-caching-basics-q04

```yaml
id: backend-engineering-L2-03-caching-basics-q04
format: what-breaks
difficulty: 3
tags: [cache-key-design, derived-data, hit-rate]
source: https://redis.io/docs/latest/develop/reference/eviction/
last-verified: 2026-09-28
status: verified
```

### Stem

The product endpoint caches its rendered JSON under `product:{id}`, and
after currency support shipped a user in Tokyo saw a price in euros. How do
you restructure the cache?

Constraints: 120 currencies; exchange rates change hourly; converting a
price is one multiplication; the expensive part is the aggregate query that
builds the product (40 ms); Redis has 2 GB for this cache.

### Scenario

```
GET /products/42  Accept-Currency: EUR   -> miss, render, SET product:42
GET /products/42  Accept-Currency: JPY   -> hit product:42, returns EUR prices
```

### Options

- A) Key the rendered JSON by product and currency, `product:{id}:{currency}`, with the same TTL
- B) Cache the currency-neutral aggregate under `product:{id}` and apply the requested currency's rate at request time
- C) Key by product and user, `product:{id}:{user}`, so every reader gets the response built for them
- D) Keep `product:{id}` and set a 60 s TTL so a wrong currency is corrected within a minute

### Answer

B

### Why

A cache key must include every input the cached value depends on, or it
returns one caller's answer to another; the fix is either to add the input
to the key or to remove it from the value. Here the 40 ms aggregate does not
depend on the currency, the conversion is a multiplication, and rates move
hourly, so caching the neutral form keeps one entry per product, serves all
120 currencies from it, and needs no cache change when a rate changes. The
per-currency form would multiply keys by 120 against a 2 GB limit, where
the eviction docs describe what happens at `maxmemory`: entries evicted and
misses that were hits.

### Tradeoffs

- A) wins when there are a handful of currencies and the rendering itself is the expensive part — here 120 keys per product and an hourly rate change that stales every one of them.
- B) fits — accept: a conversion on every response and a rate table the API must keep fresh; the cached aggregate no longer is the response body.
- C) breaks at the hit rate — one entry per user per product means almost every request is a miss and a 40 ms query, which is the database load the cache exists to remove.
- D) breaks at the first minute — for up to 60 s every reader of a product gets whichever currency populated the entry, which is the incident as reported.

## backend-engineering-L2-03-caching-basics-q05

```yaml
id: backend-engineering-L2-03-caching-basics-q05
format: mcq
difficulty: 2
tags: [cache-control, no-store, sensitive-responses]
source: https://www.rfc-editor.org/rfc/rfc9111.html#name-no-store-2
last-verified: 2026-09-28
status: verified
```

### Stem

A security review asks that `GET /accounts/42/statement` must not be
written to disk by any cache, browser or proxy. Which `Cache-Control`
directive do you send?

Constraints: the response is personalized and about 300 KB; a fresh copy on
every view is acceptable; the API sits behind a shared reverse-proxy cache.

### Options

- A) `no-cache`, so a cache must ask the origin before reusing the response
- B) `private, max-age=0`, so only the browser may keep it and it expires at once
- C) `max-age=0, must-revalidate`, so the copy is stale on arrival and must be checked
- D) `no-store`, so no cache keeps the request or the response at all

### Answer

D

### Why

RFC 9111 draws the line between storing and reusing: `no-store` "indicates
that a cache MUST NOT store any part of either the immediate request or the
response", and applies "to both private and shared caches". Every other
directive here governs when a stored copy may be reused; `no-cache` in
particular means the response "MUST NOT be used to satisfy any other request
without forwarding it for validation", which still allows it to sit on disk.

### Tradeoffs

- A) breaks at the disk — the statement is stored and merely revalidated before reuse, which is the thing the review forbids.
- B) wins when the goal is to keep the response out of shared caches only — the browser's private cache may still write it to disk.
- C) breaks at the same disk — stale-on-arrival plus revalidation describes reuse rules, not storage; the copy exists.
- D) fits — accept: every view fetches 300 KB from the origin, and the browser's back button refetches too.

## backend-engineering-L2-03-caching-basics-q06

```yaml
id: backend-engineering-L2-03-caching-basics-q06
format: predict-output
difficulty: 2
tags: [etag, conditional-get, 304]
source: https://www.rfc-editor.org/rfc/rfc9110.html#name-304-not-modified
last-verified: 2026-09-28
status: verified
```

### Stem

5,000 kiosks poll `GET /catalog` (a 575 KB JSON) every 30 s, and the
catalog changes a few times a day; you add an ETag and have the kiosk send
it back. What does the second request print?

### Code

```js
const first = await fetch(url)
const body = await first.arrayBuffer()
console.log(`GET /catalog -> ${first.status}, ${body.byteLength} bytes, ETag ${first.headers.get('etag')}`)
const second = await fetch(url, { headers: { 'If-None-Match': first.headers.get('etag') } })
console.log(`GET /catalog If-None-Match -> ${second.status}, ${(await second.arrayBuffer()).byteLength} bytes`)
```

Server, per request: compute the catalog's ETag; if `If-None-Match` equals
it, answer 304 with the ETag header; otherwise 200 with the body.

### Options

- A) `GET /catalog If-None-Match -> 304, 0 bytes`
- B) `GET /catalog If-None-Match -> 200, 588901 bytes`, since ETags only matter with `Cache-Control`
- C) `GET /catalog If-None-Match -> 304, 588901 bytes`, since 304 still carries the representation
- D) `GET /catalog If-None-Match -> 412, 0 bytes`, since the precondition matched

### Answer

A

### Why

RFC 9110's 304 means "a conditional GET or HEAD request has been received
and would have resulted in a 200 (OK) response if it were not for the fact
that the condition evaluated to false"; the server is "redirecting the
client to make use of that stored representation", so no body is sent. With
5,000 kiosks polling every 30 s, that turns 96 GB an hour of catalog bytes
into 5,000 tiny responses, and the kiosk's copy is refreshed only when the
tag changes.

### Why not

- B) Validation and freshness are separate: an ETag is compared whenever the client sends `If-None-Match`, with or without cache directives.
- C) A 304 by definition carries no content; the client reuses the representation it already holds.
- D) 412 belongs to `If-Match` on a write when the precondition fails; a matching `If-None-Match` on a GET is the 304 case.

### Verified-output

```
GET /catalog -> 200, 588901 bytes, ETag "df5f062be200162e"
GET /catalog If-None-Match -> 304, 0 bytes
```

Node v22.22.3 (darwin/arm64), in-process `http` server; the 96 GB figure is
5,000 x 120 polls x 575 KB.

## backend-engineering-L2-03-caching-basics-q07

```yaml
id: backend-engineering-L2-03-caching-basics-q07
format: mcq
difficulty: 3
tags: [negative-caching, cache-miss-storm, not-found]
source: https://redis.io/docs/latest/commands/set/
last-verified: 2026-09-28
status: verified
```

### Stem

Old marketing emails link to 40,000 discontinued products, and each click
misses the cache, queries the database, and returns 404; those lookups are
now 300 of the database's 1,000 queries per second. What do you change?

Constraints: cache-aside in Redis with a 10-minute TTL for products;
discontinued products are re-listed a few times a week and must show
within a minute of re-listing; the database is at 80% CPU.

### Options

- A) Cache a not-found marker for the id, `SET product:{id} "-" EX 60`, and serve 404 from it
- B) Keep a Bloom filter of every live product id in memory and skip the database when it says no
- C) Change nothing; a 404 lookup is a cheap primary-key miss and 300 of them is fine
- D) Serve 404 from a static list of discontinued ids rebuilt nightly

### Answer

A

### Why

Cache-aside only stores what the database returned, so an id with no row is
a miss on every request and the cache does nothing for it. Storing the
negative answer under the same key makes the next click a hit; a short TTL
(60 s, versus 10 minutes for products) bounds how long a re-listed product
stays invisible, and the write path's delete on re-listing (q01) removes it
sooner. `SET` with `EX` is one command and one key per id, so the 40,000
markers cost a few megabytes.

### Tradeoffs

- A) fits — accept: a marker value the read path must recognize, and up to 60 s of 404 after a re-listing if the delete is missed.
- B) wins when the id space is huge and misses dominate all traffic — here 40,000 markers fit in Redis, and a filter of live ids must be rebuilt on every listing change to avoid false "no" answers.
- C) breaks at 80% CPU — 300 primary-key misses a second are 30% of the load on a database with no headroom.
- D) breaks at the re-listing rule — a nightly list keeps a product invisible for up to a day.

## backend-engineering-L2-03-caching-basics-q08

```yaml
id: backend-engineering-L2-03-caching-basics-q08
format: what-breaks
difficulty: 3
tags: [cache-unavailable, command-timeout, fail-open]
source: https://redis.io/docs/latest/develop/clients/nodejs/produsage/
last-verified: 2026-09-28
status: verified
```

### Stem

Redis became unreachable for 40 s during a network change, and for those
40 s every API request hung instead of falling through to the database.
Which change do you make to the cache client?

Constraints: the database can carry the full read load for a few minutes
(it did before the cache existed); the cache is an optimization only; the
client's connect timeout is the default 5 s and commands have no timeout.

### Scenario

```
12:00:00  redis unreachable (connect timeouts, existing sockets stall)
12:00:00  GET product:42 ... no reply
12:00:05  request 1 fails after 5 s; requests behind it are still queued
12:00:40  redis back; 40 s of requests answered late or not at all
```

### Options

- A) Retry each Redis command 3 times with backoff before giving up on it
- B) Fail closed: answer 503 while Redis is unreachable, so the database is protected from the miss storm
- C) Give every command a 50 ms timeout and treat a timeout like a miss: read the database and carry on
- D) Remove the cache; the database carried the load before and can again

### Answer

C

### Why

The Node-Redis production guidance separates the connection timeout
(`connectTimeout`, default 5 s) from per-command timeouts, which it shows
being set with an `AbortController`; without one, a command against a
stalled connection waits as long as the socket does. A cache that is an
optimization must be allowed to fail like one: bound the wait at a few
times its normal latency, and on timeout do what a miss does. Forty
seconds of misses is a load the constraint says the database can take.

### Tradeoffs

- A) breaks at the wait — three attempts against a stalled connection triple the time each request spends before it can fall through.
- B) wins when the database cannot survive the miss storm (a cache absorbing 99% of reads in front of a database sized for the 1%) — here the constraint says it can, so a 503 is an outage the system did not need.
- C) fits — accept: a 50 ms timeout that must sit above Redis's normal p99, and during a cache outage every request pays 50 ms plus a database read.
- D) wins when the cache was never needed — here the database is at its limit with the cache in place (q01), so removing it is a permanent outage instead of a 40 s one.

## backend-engineering-L2-03-caching-basics-q09

```yaml
id: backend-engineering-L2-03-caching-basics-q09
format: order-steps
difficulty: 2
tags: [cache-sizing, maxmemory, eviction-policy]
source: https://redis.io/docs/latest/develop/reference/eviction/
last-verified: 2026-09-28
status: verified
```

### Stem

Your team is introducing a Redis cache for the product API and must decide
how much memory to buy and how to configure it. Order the steps.

### Steps

- A) Set `maxmemory` to the working set plus headroom for replication and client buffers
- B) Measure the working set: distinct keys read per hour times the average value size
- C) Choose `allkeys-lru` as the `maxmemory-policy` applied once memory reaches that limit, since every entry can be rebuilt
- D) Watch `evicted_keys` and the hit rate from `INFO`, and grow memory if the hit rate stays below target

### Answer

B, A, C, D

### Why

A memory limit you cannot justify is a guess, so the measurement comes
first, and the docs advise leaving "a little RAM free to store the buffers"
when replication or persistence is on, which is the headroom in A. The
policy decides what happens at that limit, so it follows A: the eviction docs recommend
`allkeys-lru` "if you have no reason to prefer any others", and note that
the `volatile-*` policies behave like `noeviction` when keys carry no
expiry. Then the docs' own advice: "use information from the INFO command
at runtime to check or improve your choice of policy".

## backend-engineering-L2-03-caching-basics-q10

```yaml
id: backend-engineering-L2-03-caching-basics-q10
format: mcq
difficulty: 3
tags: [s-maxage, shared-cache, browser-cache]
source: https://www.rfc-editor.org/rfc/rfc9111.html#name-s-maxage
last-verified: 2026-09-28
status: verified
```

### Stem

`GET /products/42` is served through a CDN that you can purge by URL when
a product changes, and product managers also want the browser to show an
edit within about 10 s. Which `Cache-Control` do you send?

Constraints: 20,000 requests per second, 95% of them for 2,000 hot
products; the response is identical for every user; purges take effect at
the CDN within a second.

### Options

- A) `public, max-age=300`, and rely on the purge to clear the CDN when a product changes
- B) `private, max-age=10`, so each browser keeps its copy for 10 s and the CDN stays out of it
- C) `public, max-age=10`, so every cache in the chain refetches after 10 s
- D) `public, max-age=10, s-maxage=300`, and purge the CDN by URL on a product change

### Answer

D

### Why

RFC 9111: `s-maxage` "indicates that, for a shared cache, the maximum age
specified by this directive overrides the maximum age specified by either
the max-age directive or the Expires header field". Browsers are private
caches, so they follow `max-age=10` and refetch within 10 s; the CDN is a
shared cache, holds the response for 300 s, and is purged by URL the moment
a product changes. Two freshness lifetimes for two kinds of cache, each set
to the failure it can afford.

### Tradeoffs

- A) breaks at the browser — a purge clears the CDN, but a browser that loaded the page keeps its copy for up to 300 s, and there is no purge for browsers.
- B) breaks at the origin — with the CDN forbidden to store the response, 20,000 requests a second reach the origin, of which 19,000 are for the same 2,000 products.
- C) wins when there is no purge API — here every 10 s each of the 2,000 hot products expires at the CDN and refetches, when a purge could have kept them fresh for 5 minutes.
- D) fits — accept: a purge call on every product change and a CDN that may serve a product up to 300 s stale if a purge is missed.

## backend-engineering-L2-03-caching-basics-q11

```yaml
id: backend-engineering-L2-03-caching-basics-q11
format: mcq
difficulty: 2
tags: [http-caching, cache-placement, public-responses]
source: https://www.rfc-editor.org/rfc/rfc9111.html#name-storing-responses-in-caches
last-verified: 2026-09-28
status: verified
also: [system-design-L2-03-cdn-static]
```

### Stem

`GET /products/{id}` is 60% of your API's traffic, identical for every
caller, and the team is choosing where to cache it. Which placement do you
pick?

Constraints: 20,000 requests per second from three regions; an edit may
take up to 60 s to become visible; a gateway cache and a CDN already sit in
front of the API; 40 API instances.

### Options

- A) Cache-aside in Redis inside the API, with a 60 s TTL per product
- B) `Cache-Control: public, max-age=60` on the response, and let the gateway and CDN caches serve it
- C) An in-process LRU per API instance with a 60 s TTL
- D) `Cache-Control: no-store` on the response and double the API instances

### Answer

B

### Why

RFC 9111 lets a cache store a response when, among other conditions, it
carries "a public response directive" or an explicit freshness lifetime
such as `max-age`; a response that is the same for every caller and may be
60 s stale is the case HTTP caching was built for. The caches already in
the path answer the request before it reaches any of the 40 instances, in
the region where it was made, so the API never sees the 12,000 requests a
second that are hits.

### Tradeoffs

- A) wins when the response is personalized or must be invalidated the instant it changes (q01) — here neither holds, and every request still crosses the network to reach an API instance and then Redis.
- B) fits — accept: up to 60 s of stale product data at the edge and no per-user variation without `Vary`; a purge is needed for anything faster.
- C) wins when instances are few — here 40 instances each miss once per product per minute, and a user routed across instances sees different ages of the same product.
- D) breaks at the bill and at latency — 20,000 requests a second reach the origin for a response that could have been served from the edge.

## backend-engineering-L2-03-caching-basics-q12

```yaml
id: backend-engineering-L2-03-caching-basics-q12
format: debug-snippet
difficulty: 3
tags: [cache-write-ordering, rollback, stale-cache]
source: https://www.postgresql.org/docs/17/tutorial-transactions.html
last-verified: 2026-09-28
status: verified
```

### Stem

A price update failed and rolled back, yet product pages showed the new
price for five minutes. The handler and a replay are below; what is the
defect?

### Code

```js
async function updatePrice(id, price) {
  await db.query('BEGIN')
  try {
    await db.query('UPDATE products SET price_cents = $2 WHERE id = $1', [id, price])
    await cache.set(`product:${id}`, JSON.stringify({ id, price_cents: price }), { EX: 300 })
    await db.query('INSERT INTO price_audit (product_id) VALUES ($1)', [id])   // failed
    await db.query('COMMIT')
  } catch (err) {
    await db.query('ROLLBACK'); console.log(`rolled back: ${err.message}`)
  }
}
```

```
rolled back: relation "price_audit" does not exist
cache says {"id":42,"price_cents":1499}
database says price_cents=1999
```

### Options

- A) The TTL is too long; with `EX: 30` the wrong price would have lasted half a minute at most
- B) The cache write should use `NX`, so an existing entry is not overwritten until it expires
- C) The handler should write Redis first and PostgreSQL second, so a database failure leaves the cache untouched
- D) The cache write runs before `COMMIT`, and a rollback cannot undo it; touch the key only after the commit

### Answer

D

### Why

The PostgreSQL tutorial's definition of a transaction is that it "bundles
multiple steps into a single, all-or-nothing operation", but Redis is not
inside it: the `SET`
completed the moment it ran, and the `ROLLBACK` reached only the row. Any
cache write before `COMMIT` publishes a state that may never exist. Move
the cache step after a successful commit, and prefer a delete to a set
there, so the next reader loads the committed row (q01).

### Why not

- A) A shorter TTL shrinks the window for a value that should never have been written; the ordering is still wrong.
- B) `NX` skips the write only while an entry exists; on a cold key the rolled-back price is still written and served.
- C) That inverts the problem: a Redis write that succeeds followed by a database failure leaves the same uncommitted price in the cache.

### Verified-output

```
rolled back: relation "price_audit" does not exist
cache says {"id":42,"price_cents":1499}
database says price_cents=1999
```

Node v22.22.3 (darwin/arm64), `pg` 8.23.0 and `redis` 6.2.1 clients
against docker postgres:17 (PostgreSQL 17.11) and docker redis:8 (8.10.2).
