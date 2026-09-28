---
lesson: backend-engineering-L4-02-cache-invalidation
title: Cache invalidation under writes
skill: backend-engineering
track: performance
level: L4
status: verified
version-pin: "Redis 8.10.2, PostgreSQL 17.11, Node 22.22.3 with ioredis 5.11.1 and pg 8.23.0 (code items); concepts unpinned"
question-count: 12
updated: 2026-09-28
---

## backend-engineering-L4-02-cache-invalidation-q01

```yaml
id: backend-engineering-L4-02-cache-invalidation-q01
format: what-breaks
difficulty: 4
tags: [stale-set, leases, read-write-race]
source: https://www.usenix.org/system/files/conference/nsdi13/nsdi13-final170_update.pdf
last-verified: 2026-09-28
status: verified
also: [system-design-L3-03-cache-invalidation]
```

### Stem

A price change was invisible for an hour on one product although the writer
deleted the cache key after commit; the timeline below was reconstructed
from logs. Pick the fix.

Constraints: the key serves 20,000 reads/s; a hit may cost one Redis round
trip; DB reads take up to 900 ms under load; a price must be right within
1 s of its change; Redis 8, PostgreSQL 17.

### Scenario

```
t=0 ms    reader   GET p:42 -> miss, starts DB read (row: price 1000)
t=100 ms  writer   UPDATE products SET price 1200; COMMIT; DEL p:42
t=300 ms  reader   DB read returns 1000; SET p:42 1000 EX 3600
t=300 ms+ readers  GET p:42 -> 1000 for the next hour
```

### Options

- A) Cut the key's TTL from 3600 s to 5 s, so a stale fill is replaced within seconds by the next miss
- B) Delete the key before the DB write and again 500 ms after commit, so a fill from an overlapping read is removed
- C) Take a lease token on a miss before the DB read; the fill lands only if the token survives, and the writer deletes key and lease together
- D) Keep a version counter per product in Redis, bump it after commit, and read and fill under `p:42:v{n}`

### Answer

C

### Why

The paper that introduced leases names this exact failure a "stale set",
which "can occur when concurrent updates to memcache get reordered", and the
remedy: a token handed out on a miss that the server invalidates on a
delete, so a fill with a dead token is refused. The reader's fill at 300 ms
carries a token the writer's delete at 100 ms already removed, so it is
dropped and the next reader fills the current price. The extra work is one
SET on a miss and one more key in the writer's DEL; hits stay one round
trip.

### Tradeoffs

- A) wins when a 5 s stale window is acceptable — here the limit is 1 s, and at 20,000 reads/s each expiry sends a burst of readers to a 900 ms DB read.
- B) breaks at a DB read slower than the delay — a read that started before the write and finishes after the second delete (up to 900 ms here, delay 500 ms) fills the stale value again.
- C) fits — accept: one lease SET per miss, a Lua fill that checks the token, and a writer that deletes two keys. A fill can no longer overtake a delete.
- D) wins when the read path can afford two round trips (version, then value) — here a hit is allowed one.

### Verified-output

```
naive     db=1200 next reader=1000  <- stale
lease     db=1200 next reader=1200
versioned db=1200 next reader=1200
```
docker redis:8 (redis_version 8.10.2), Node v22.22.3 with ioredis 5.11.1; a reader misses at t=0 with a 300 ms DB read, the writer commits and invalidates at t=100 ms; `lease` fills through `EVAL` only if `lease:p:42` still holds the reader's token

## backend-engineering-L4-02-cache-invalidation-q02

```yaml
id: backend-engineering-L4-02-cache-invalidation-q02
format: predict-output
difficulty: 4
tags: [client-side-caching, resp3, invalidation-push]
source: https://redis.io/docs/latest/develop/reference/client-side-caching/
last-verified: 2026-09-28
status: verified
```

### Stem

You are prototyping an in-process cache on Redis client tracking. Connection
1 sends the three commands below over a raw socket and prints whatever
arrives; connection 2 then runs `SET product:42 '{"price":1200}'`. What
does connection 1 print after the SET?

Constraints: Redis 8.10; connection 1 sends nothing after its GET.

### Code

```
HELLO 3
CLIENT TRACKING ON
GET product:42
```

### Options

- A) Nothing; invalidation state is only checked when connection 1 sends its next command, which then returns the new value
- B) A push frame `>2 invalidate product:42` arrives piggybacked on the reply to connection 1's next command only
- C) A push frame carrying the new value, `>2 product:42 {"price":1200}`, so the local cache can be updated in place
- D) An unsolicited push frame `>2 invalidate` carrying the array `product:42`; the next GET fetches the new value

### Answer

D

### Why

In the default tracking mode "the server remembers what keys a given client
accessed, and sends invalidation messages when the same keys are modified";
over RESP3 those messages are push frames on the same connection, sent at
modification time, not on the next request. The push names the key, never
the value: the client "is required to remove the corresponding keys" and
refetch, which keeps the protocol cheap and lets the server forget the key.

### Why not

- A) Assumes the RESP2 model where a client must ask; RESP3 exists so the server can speak first.
- B) The push is not tied to a reply; it arrives on its own while the connection is idle.
- C) Redis sends key names in invalidation messages, not values; the client refetches.

### Verified-output

```
+OK\r\n
$14\r\n
{"price":1000}\r\n
--- other client: SET product:42
>2\r\n
$10\r\n
invalidate\r\n
*1\r\n
$10\r\n
product:42\r\n
```
docker redis:8 (redis_version 8.10.2), Node v22.22.3 raw `net` socket printing every byte received, with `\r\n` shown literally

## backend-engineering-L4-02-cache-invalidation-q03

```yaml
id: backend-engineering-L4-02-cache-invalidation-q03
format: mcq
difficulty: 4
tags: [client-side-caching, in-process-cache, fan-out]
source: https://redis.io/docs/latest/develop/reference/client-side-caching/
last-verified: 2026-09-28
status: verified
```

### Stem

Your 40 API pods each keep an in-process copy of about 50,000 hot product
records in front of Redis, and product managers want a price change visible
on every pod within 250 ms. How do the pods learn about writes?

Constraints: Redis 8 at 60% CPU; the `product:` keyspace holds 10 million
keys and takes 5,000 writes/s spread across it; client libraries speak
RESP3.

### Options

- A) Give the in-process entries a 250 ms TTL and re-read from Redis on expiry, with no invalidation channel at all
- B) Enable default-mode client tracking on each pod's connection and evict a local entry on its invalidation push
- C) Have every writer publish the changed key on a Pub/Sub channel after commit, and have each pod subscribe and evict
- D) Enable broadcasting-mode client tracking with the `product:` prefix so each pod hears every write in the keyspace

### Answer

B

### Why

Default-mode tracking sends a pod invalidations "only for the set of keys
that the client might have in memory", so each pod hears about the small
share of the 5,000 writes/s that touch its 50,000 keys, and hears it at
modification time (q02). The docs also spell out the price: the server
keeps an invalidation table that can overflow and evict entries "by
pretending that such key was modified", and a client whose connection drops
must flush its local cache because pushes sent meanwhile are gone.

### Tradeoffs

- A) breaks at Redis load — 40 pods refreshing 50,000 keys every 250 ms is 8 million GETs/s against a server already at 60% CPU.
- B) fits — accept: server memory for the invalidation table, spurious invalidations when it overflows, and a local flush on every reconnect. Each pod hears only about its own keys, as they change.
- C) wins when clients cannot speak RESP3 — here every writer must remember to publish, and a writer that dies after commit leaves the key stale on all 40 pods.
- D) wins when pods cache most of the prefix — here each pod holds 0.5% of the 10 million keys, so 99.5% of the 5,000 pushes/s it receives concern keys it does not hold.

## backend-engineering-L4-02-cache-invalidation-q04

```yaml
id: backend-engineering-L4-02-cache-invalidation-q04
format: cloze-config
difficulty: 4
tags: [http-caching, stale-while-revalidate, cdn]
source: https://www.rfc-editor.org/rfc/rfc5861.html
last-verified: 2026-09-28
status: verified
```

### Stem

Your catalog API sits behind a CDN; after the 60 s freshness window, users
must keep getting an answer at once while the edge fetches a fresh copy,
and a price may be up to 5 minutes old in that window. Fill in the
directive.

Constraints: origin p99 800 ms; the origin is healthy, so the directive
must apply on every revalidation, not only when the origin errors.

### Config

```nginx
location /api/products/ {
    add_header Cache-Control "public, max-age=60, ____=300";
    proxy_pass http://catalog;
}
```

### Answer

`stale-while-revalidate`

### Why

RFC 5861 defines `stale-while-revalidate` as the directive that lets a cache
"immediately return a stale response while it revalidates it in the
background", for up to the given number of seconds after the response
became stale; here 60 s fresh plus 300 s of background refresh. Its sibling
`stale-if-error` only applies when the revalidation fails with an error, so
it would still make users wait 800 ms on every healthy revalidation.

## backend-engineering-L4-02-cache-invalidation-q05

```yaml
id: backend-engineering-L4-02-cache-invalidation-q05
format: mcq
difficulty: 4
tags: [cdn-purge, http-invalidation, shared-caches]
source: https://www.rfc-editor.org/rfc/rfc9111.html#name-invalidating-stored-response
last-verified: 2026-09-28
status: verified
```

### Stem

`GET /products/42` and `GET /products?category=shoes` are cached for 5
minutes at 200 CDN edges; after `PUT /products/42` changes a price, it must
be correct at every edge within 10 s. How do you invalidate?

Constraints: API clients construct these URLs themselves; the origin runs
at 70% CPU; the CDN exposes a purge API with global propagation under 5 s.

### Options

- A) Rely on the edge invalidating the PUT's target URI, which RFC 9111 requires of a cache that forwards an unsafe request
- B) After the commit, call the CDN purge API for the product URL and for the category listing URL it appears in
- C) Serve both responses with `max-age=0` and an ETag so every edge revalidates each request against the origin
- D) Put a version in the URL, `/products/42?v=8`, serve it with a one-year `max-age`, and bump the version on write

### Answer

B

### Why

RFC 9111 makes invalidation a duty of the cache that saw the write: "A cache
MUST invalidate the target URI ... when it receives a non-error status code
in response to an unsafe request method", and it "MAY invalidate other
URIs". The PUT passed through one edge, so 199 edges never saw it, and the
listing URL is not the target URI on any of them. The purge API is the
out-of-band channel that reaches all edges and all affected URLs.

### Tradeoffs

- A) breaks at the other 199 edges — the obligation binds the cache that forwarded the PUT; the rest keep both responses for the full 5 minutes.
- B) fits — accept: the writer must know every URL a change affects, and a purge call on each write. Every edge drops both responses within 5 s.
- C) wins when the origin has headroom for a conditional request per read — here it runs at 70% CPU and the edges would forward every request.
- D) wins when clients get URLs from you (links in HTML or responses) — here they build `/products/42` themselves and keep hitting the old cached URL.

## backend-engineering-L4-02-cache-invalidation-q06

```yaml
id: backend-engineering-L4-02-cache-invalidation-q06
format: debug-snippet
difficulty: 4
tags: [write-through, transaction-atomicity, phantom-value]
source: https://www.postgresql.org/docs/17/tutorial-transactions.html
last-verified: 2026-09-28
status: verified
```

### Stem

Support found a product whose cached price was `-500` while the database
row said `1000`, after an admin submitted a bad price. The write path and
the log are below; what is the defect?

Constraints: PostgreSQL 17 with `CHECK (price_cents > 0)`; Redis 8; the key
has no TTL.

### Code

```js
await db.query('BEGIN')
await redis.set('p:42', String(newPrice))          // write-through
await db.query(`UPDATE products SET price_cents = $1 WHERE id = 42`, [newPrice])
await db.query('COMMIT')
```

```
db: new row for relation "products" violates check constraint "products_price_cents_check"
cache=-500 db=1000
```

### Options

- A) The cache is written before the transaction commits, so a rejected UPDATE leaves the cache holding a value the database never had
- B) The key has no TTL, so a bad value stays forever; a 60 s TTL would have limited the exposure to a minute
- C) The write-through sets a value instead of deleting the key, so the next reader cannot repair it from the database
- D) The `CHECK` constraint fires at COMMIT rather than at UPDATE, too late for the handler to roll the cache write back

### Answer

A

### Why

A transaction is "a single, all-or-nothing operation", but Redis is outside
it: the SET is applied the moment it runs and no ROLLBACK reaches it. Any
cache write must therefore happen after COMMIT, or be a delete that the
next reader repairs from committed data. The rollback here came from a
constraint, but a crash, a serialization failure or a deadlock between the
SET and the COMMIT would have left the same phantom value.

### Why not

- B) A TTL bounds the damage, but the cache still serves a price the database rejected until it expires.
- C) DEL before the UPDATE is safe only because it holds nothing; the ordering, not the verb, is the defect.
- D) The constraint failed on the UPDATE itself (see the log); the cache write had already happened one line earlier.

### Verified-output

```
db: new row for relation "products" violates check constraint "products_price_cents_check"
cache=-500 db=1000
```
docker postgres:17 (PostgreSQL 17.11) and docker redis:8 (redis_version 8.10.2), Node v22.22.3 with pg 8.23.0 and ioredis 5.11.1

## backend-engineering-L4-02-cache-invalidation-q07

```yaml
id: backend-engineering-L4-02-cache-invalidation-q07
format: what-breaks
difficulty: 4
tags: [out-of-band-writers, cdc-invalidation, listen-notify]
source: https://www.postgresql.org/docs/17/logicaldecoding-explanation.html
last-verified: 2026-09-28
status: verified
```

### Stem

Your app deletes a product's cache key after each write, but a vendor's
nightly import and another team's admin tool write the `products` table
with plain SQL, so their price changes stay hidden for the key TTL of one
hour. Pick the invalidation path.

Constraints: PostgreSQL 17; 200,000 product keys serving 20,000 reads/s;
the database has headroom for 5,000 more reads/s; the vendor import is a
closed binary; the invalidation service restarts on deploys several times a
day.

### Scenario

The import updates 30,000 prices at 02:00 while the invalidation service is
mid-restart for 15 s.

### Options

- A) Ask every writer, including the vendor and the admin team, to call the app's `/invalidate` endpoint after each write
- B) Add an `AFTER UPDATE` trigger that runs `pg_notify` with the product id, and have the invalidation service LISTEN and DEL
- C) Run the invalidation service as a logical decoding consumer on a replication slot, deleting the key for each committed row change
- D) Drop the key TTL from one hour to 5 s so that any writer's change is picked up by the next miss

### Answer

C

### Why

A replication slot is durable on the server: "Slots persist independently
of the connection using them and are crash-safe", so the 30,000 changes
made during the restart are waiting in the retained WAL when the consumer
reconnects, whereas a NOTIFY sent while no session listens is gone (q03 of
the outbox lesson reproduced this). Decoding also sees every committed
write regardless of who made it, closing the vendor-import gap without
touching the vendor.

### Tradeoffs

- A) wins when every writer is code you ship — here the vendor's binary cannot be changed, so its 30,000 updates stay invisible.
- B) breaks at the 15 s restart — notifications fired while nobody listens are not queued, so those prices stay stale for the full hour.
- C) fits — accept: `wal_level = logical`, a slot whose retained WAL grows while the consumer is down, and about 100 ms from commit to delete.
- D) wins when the database can absorb the misses — here 200,000 keys expiring every 5 s is 40,000 reads/s against 5,000 of headroom.

## backend-engineering-L4-02-cache-invalidation-q08

```yaml
id: backend-engineering-L4-02-cache-invalidation-q08
format: mcq
difficulty: 4
tags: [delete-vs-update, write-reordering, cache-aside]
source: https://redis.io/docs/latest/commands/set/
last-verified: 2026-09-28
status: verified
```

### Stem

After each committed stock change, your inventory service writes the new
count into the cache; the count is sometimes off by one adjustment until
the next restock. Which write-side rule do you adopt?

Constraints: a hot SKU takes 50 stock writes/s at peak, from several pods;
a cache miss costs one primary-key lookup of under 1 ms on PostgreSQL 17;
stock rows carry no version column; Redis 8.

### Options

- A) After commit, DEL the SKU's key and let the next reader fill it from the database
- B) After commit, SET the SKU's key to the count the transaction just committed
- C) After commit, SET the key through a Lua script that keeps the write only if its version beats the cached one
- D) Update the cached count first and flush it to the database from a background writer

### Answer

A

### Why

Two pods can commit in one order and reach Redis in the other: the second
committed value is overwritten by the first pod's later SET, since SET
overwrites "regardless of its type" and knows nothing about order
(reproduced below: db=1300, cache=1200). DEL has no value to get wrong;
whichever DEL lands last, the next reader fills from the committed row.
With misses this cheap, the refill is the smaller price.

### Tradeoffs

- A) fits — accept: one database read after every write, up to 50/s per hot SKU, and a brief miss window. Reordered deletes cannot leave a wrong value behind.
- B) breaks at reordered acknowledgements — a SET carrying an older committed count lands after a newer one and stays until the next write.
- C) wins when rows already carry a version and misses are expensive — here there is no version to compare, and adding one plus a script buys nothing over a sub-millisecond lookup.
- D) wins when the cache may be the system of record for a few seconds — here a Redis restart would lose stock adjustments not yet flushed.

### Verified-output

```
--- two writers, SET after commit, acks reordered
cache=1200 db=1300
```
docker postgres:17 (PostgreSQL 17.11) and docker redis:8 (redis_version 8.10.2), Node v22.22.3; writer 1 commits 1200 and SETs 150 ms later, writer 2 starts 20 ms after writer 1, commits 1300 and SETs at once

## backend-engineering-L4-02-cache-invalidation-q09

```yaml
id: backend-engineering-L4-02-cache-invalidation-q09
format: predict-output
difficulty: 4
trap: true
tags: [ttl-reset, keepttl, refresh-on-write]
source: https://redis.io/docs/latest/commands/set/
last-verified: 2026-09-28
status: verified
```

### Stem

A teammate's refresh-on-write path replaces the cached value after each
commit and keeps the 5-minute cap that limits how long any stale value can
live. What does the last command print?

Constraints: Redis 8.10; no other client touches the key.

### Code

```
SET p:42 1300 EX 300
SET p:42 1350
TTL p:42
```

### Options

- A) `300`, because the second SET refreshes the expiry to the value set earlier on the key
- B) An integer between 1 and 300, the seconds remaining from the first SET's expiry
- C) `-2`, because the second SET replaced the key with a new one that has already expired
- D) `-1`, because a plain SET discards the key's previous expiry, so it now lives forever

### Answer

D

### Why

The SET reference states that "any previous time to live associated with
the key is discarded on successful SET operation"; the 5-minute cap
vanished on the refresh, and the value stays until the next write or an
eviction. The option that keeps it is `SET p:42 1350 KEEPTTL`, which the
same page defines as "retain the time to live associated with the key".

### Why not

- A) A TTL is not a property the key remembers across SETs; the second SET set no expiry at all.
- B) That is the answer for `SET ... KEEPTTL`, or for a value written with `EXPIRE` afterwards.
- C) `-2` means the key does not exist; the key is present with value 1350.

### Verified-output

```
ttl after SET EX 300: 300
ttl after plain SET:  -1
ttl after SET KEEPTTL: -1
```
docker redis:8 (redis_version 8.10.2), Node v22.22.3 with ioredis 5.11.1; the KEEPTTL line ran after the plain SET, so there was no expiry left to keep

## backend-engineering-L4-02-cache-invalidation-q10

```yaml
id: backend-engineering-L4-02-cache-invalidation-q10
format: order-steps
difficulty: 4
tags: [rolling-deploy, key-versioning, payload-shape]
source: https://redis.io/docs/latest/develop/using-commands/keyspace/
last-verified: 2026-09-28
status: verified
```

### Stem

You are changing the JSON shape stored under `p:{id}` (price moves from a
number to a `{amount, currency}` object) across a rolling deploy of 40
pods, where old and new pods share Redis for about 10 minutes. Order the
rollout.

Constraints: keys have a 1-hour TTL; a pod that fails to parse a cached
value returns 500.

### Steps

- A) Deploy readers that accept both the old and the new shape
- B) Switch writers to the new shape under a new prefix, `p2:{id}`
- C) Wait one TTL, or delete the remaining `p:*` keys, so no old-shape value is left
- D) Remove the old-shape parsing from the readers

### Answer

A, B, C, D

### Why

During the 10-minute overlap an old pod can read a value a new pod wrote,
so the new shape may only appear once every reader can parse it; a new
prefix keeps the two shapes from ever sharing a key, so old pods keep
finding old-shape values under `p:` until they are gone. Keys with a TTL
disappear on their own after an hour, which is what makes step C a wait
rather than a migration, and only then can the old parser go.

## backend-engineering-L4-02-cache-invalidation-q11

```yaml
id: backend-engineering-L4-02-cache-invalidation-q11
format: mcq
difficulty: 4
tags: [derived-keys, generation-keys, scan-cost]
source: https://redis.io/docs/latest/commands/keys/
last-verified: 2026-09-28
status: verified
```

### Stem

A product write must also invalidate every cached listing page of the
product's category, but those keys are built by 30 query shapes (sorts,
filters, pages) across three services and the writer does not know their
names. How do you invalidate them?

Constraints: every cached listing is scoped to exactly one category; 20,000
listing reads/s; Redis 8 holds 10 million keys; a listing may be stale for
at most 2 s after a write.

### Options

- A) On every listing read, `SADD` the key name into `deps:product:{id}` for each product shown; on write, read the set and DEL its members
- B) Put a category generation number in every listing key, `cat:7:g{n}:...`; a write to a product in category 7 increments the generation
- C) Give listing and search keys a 30 s TTL and accept that a write shows up when the next expiry happens to come around
- D) On write, `SCAN` the keyspace for `*cat:7*` and DEL each match, running the scan from the writer before it returns

### Answer

B

### Why

A generation in the key name turns invalidation into one INCR: readers
fetch the generation, build the key, and after a write they build names no
one has written yet, so they miss and refill, while the abandoned keys
expire on their own. Nothing has to enumerate the derived keys. The KEYS
and SCAN family is the wrong tool for this on purpose: the docs warn to
"use extreme care when using this command in production environments" and
that it "may ruin performance when it is executed against large
databases".

### Tradeoffs

- A) wins when reads are rare — here every one of 20,000 listing reads/s becomes a write to a dependency set, and the sets outlive the keys they name.
- B) fits — accept: one extra GET for the generation on each read (or a local copy of it), and orphaned keys that occupy memory until their TTL runs out.
- C) wins when 30 s of staleness is acceptable — here the limit is 2 s, and a 2 s TTL would refill every listing 10 times a second.
- D) breaks at the keyspace size — a full SCAN over 10 million keys per write, on the write path, with the same O(N) cost the docs warn about for KEYS.

## backend-engineering-L4-02-cache-invalidation-q12

```yaml
id: backend-engineering-L4-02-cache-invalidation-q12
format: debug-snippet
difficulty: 5
tags: [browser-cache, target-uri, collection-invalidation]
source: https://www.rfc-editor.org/rfc/rfc9111.html#name-invalidating-stored-response
last-verified: 2026-09-28
status: verified
```

### Stem

After renaming an item, the SPA's list view keeps showing the old name for
up to 5 minutes, while the item's own page is correct at once. The network
log is below; what explains it?

Constraints: both GET responses carry `Cache-Control: max-age=300`; the
browser cache is the only cache in the path.

### Code

```
PUT  /api/items/42   -> 204 No Content
GET  /api/items/42   -> 200 (network)        name: "Q4 plan"
GET  /api/items      -> 200 (disk cache)     name: "Q3 plan"
```

### Options

- A) The browser invalidated only the PUT's target URI, as RFC 9111 requires; the collection URL keeps its 300 s freshness
- B) A 204 is not a success for cache purposes, so the browser invalidated nothing and the item page was fetched by chance
- C) The collection response lacks an ETag, so the browser cannot revalidate it and serves it until `max-age` expires
- D) The PUT should have been a POST, since browsers only invalidate cached entries after form submissions

### Answer

A

### Why

RFC 9111 §4.4 makes the cache invalidate "the target URI" on a non-error
response to an unsafe method and only "MAY invalidate other URIs", naming
`Location` and `Content-Location` as the candidates; `/api/items` is none
of these, so its stored response stays fresh for 300 s. Mark collection
responses `Cache-Control: no-cache` with an ETag so they revalidate on each
use, or return the PUT with a `Content-Location` the cache may act on.

### Why not

- B) 204 is a non-error status; the item page being fresh shows the target URI was invalidated.
- C) A missing validator only decides how a stale entry is refreshed; this entry is still fresh.
- D) Invalidation is keyed on unsafe methods, which include PUT, POST and DELETE alike.
