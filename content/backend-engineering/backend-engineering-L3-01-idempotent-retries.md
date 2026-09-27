---
lesson: backend-engineering-L3-01-idempotent-retries
title: Idempotent retries
skill: backend-engineering
track: failure-handling
level: L3
status: verified
version-pin: "PostgreSQL 17.11, Redis 8.10.2 (code items); concepts unpinned"
question-count: 12
updated: 2026-09-27
---

## backend-engineering-L3-01-idempotent-retries-q01

```yaml
id: backend-engineering-L3-01-idempotent-retries-q01
format: mcq
difficulty: 3
tags: [idempotency-key, double-charge, client-retry]
source: https://docs.stripe.com/api/idempotent_requests
last-verified: 2026-09-27
status: verified
```

### Stem

Your mobile checkout's `POST /v1/payments` times out after 10 s on flaky
networks, the app offers "Try again", and 0.3% of payments are charged twice.
Which fix do you ship?

Constraints: 2 backend devs, ships Friday; the app must show the charge result
on screen; PostgreSQL 17 is the only datastore.

### Options

- A) Disable the Pay button from the tap until the response or the timeout, and remove the app's automatic retry on timeout
- B) Before charging, look for a payment with the same user and amount in the last 60 s, and reject the request if one exists
- C) Have the app mint one Idempotency-Key per checkout and resend it on retry; the server saves key and result, then replays it
- D) Publish each payment to a new queue whose single consumer drops duplicate message ids, and have the app poll for the result

### Answer

C

### Why

A timeout leaves the client unable to know whether the charge ran, so the
retry must carry something that lets the server recognise it as the same
operation (IETF Idempotency-Key draft, section 1). Stripe's implementation of
exactly this saves the status code and body of the first request for a key
and returns them for every repeat. A key chosen once per checkout survives
the "Try again" tap, so the second request replays instead of charging.

### Tradeoffs

- A) wins when duplicates come from double taps on one live screen — here they follow a 10 s timeout, and the "Try again" request is a new request the server cannot tell apart from a new purchase.
- B) breaks at two retries in flight together — both run the lookup before either inserts its payment, so both charge (the same check-then-act shape is reproduced in q03); it also rejects a real second purchase of the same amount.
- C) fits — accept: a key table written on every payment, 24 h of key retention, and an app release that sends the key. A retry replays the stored result instead of charging again.
- D) wins when payments are already asynchronous and the app shows "processing" — here the screen needs the charge result now, and a new queue plus polling is not shippable by Friday.

## backend-engineering-L3-01-idempotent-retries-q02

```yaml
id: backend-engineering-L3-01-idempotent-retries-q02
format: what-breaks
difficulty: 4
tags: [redis-lock, lock-ttl, in-flight-claim]
source: https://redis.io/docs/latest/develop/clients/patterns/distributed-locks/
last-verified: 2026-09-27
status: verified
```

### Stem

Your payments handler guards each Idempotency-Key with a Redis lock, charges,
then stores the response; during a processor incident the timeline below
double-charged customers. Which change do you make?

Constraints: the processor's charge API has no idempotency key; the
processor client times out at 60 s; PostgreSQL 17 holds payments behind a
20-connection pool; 15 payments/s at peak.

### Scenario

```
t=0s  req-1  SET idem:lock:7:k-81f3 req1-4f9a NX PX 5000  -> OK, calls processor
t=1s  req-2  same SET (client retry, same key)            -> nil, waits
t=5s         lock key expires; processor still working on req-1
t=6s  req-2  same SET                                     -> OK, calls processor
t=8s  req-1  processor returns; response stored
t=9s  req-2  processor returns; second charge
```

### Options

- A) Raise the lock TTL from PX 5000 to PX 30000 so the lock outlives the slowest charge seen during this incident
- B) Claim the key in Postgres first: insert a 'started' row under a unique key, answer 409 on conflict, then fill in the result
- C) Forward the Idempotency-Key to the processor as its own dedupe key, so a second charge call with that key replays the first
- D) Replace Redis with pg_advisory_xact_lock on the key, in a transaction held open until the processor call has returned

### Answer

B

### Why

A Redis lock's mutual exclusion holds only inside its validity time: the TTL
is "the time the client has in order to perform the operation" before another
client may acquire it (redis.io, distributed locks). Any charge that outlives
the TTL lets the retry in, as the reproduction shows. A committed row under a
unique constraint has no expiry, so the retry's claim conflicts until the
first request records its outcome — the "request is outstanding" case the
IETF draft answers with 409.

### Tradeoffs

- A) breaks at a charge that runs past 30 s — the processor client waits up to 60 s, so the lock can still expire under a live charge and admit the retry.
- B) fits — accept: a Postgres write before every charge, and a sweeper that reconciles rows stuck in 'started' after a crash. The claim never expires, so a retry during a slow charge gets 409 instead of a second charge.
- C) wins when the processor honors idempotency keys, as Stripe's API does for 24 h — this processor's charge API has none.
- D) wins when charges finish well under a second — a transaction-level advisory lock is held until the transaction ends, so at 15 payments/s an 8 s incident holds 120 transactions open against a 20-connection pool.

### Verified-output

```
t=0s  req-1> SET idem:lock:7:k-81f3 req1-4f9a NX PX 5000
OK
t=1s  req-2> SET idem:lock:7:k-81f3 req2-b71c NX PX 5000

t=6s  req-2> PTTL idem:lock:7:k-81f3
-2
t=6s  req-2> SET idem:lock:7:k-81f3 req2-b71c NX PX 5000
OK
t=6s  req-2> GET idem:lock:7:k-81f3
req2-b71c
```
docker redis:8 (redis_version 8.10.2), redis-cli without a TTY (a nil reply prints as an empty line)

## backend-engineering-L3-01-idempotent-retries-q03

```yaml
id: backend-engineering-L3-01-idempotent-retries-q03
format: debug-snippet
difficulty: 3
tags: [check-then-act, unique-constraint, claim-first]
source: https://www.postgresql.org/docs/17/sql-insert.html
last-verified: 2026-09-27
status: verified
```

### Stem

Two requests with the same Idempotency-Key arrived 0.5 s apart; your handler
ran the SQL below for each, and the output shows two charges. What is the
defect?

Constraints: PostgreSQL 17, autocommit, default READ COMMITTED;
`pg_sleep(2)` stands in for the processor call.

### Code

```sql
SELECT count(*) = 0 AS fresh
  FROM idempotency_keys
 WHERE merchant_id = 7 AND key = 'k-81f3' \gset
\if :fresh
  \echo :req 'no stored response, calling processor'
  SELECT pg_sleep(2);                      -- processor charge call
  INSERT INTO charges (merchant_id, amount_cents, idem_key)
  VALUES (7, 4000, 'k-81f3');
  INSERT INTO idempotency_keys VALUES (7, 'k-81f3', 201);
\else
  \echo :req 'replaying stored response'
\endif
```

Output of req-2, then the charges table:

```
req-2 no stored response, calling processor
 pg_sleep 
----------
 
(1 row)

INSERT 0 1
psql:/handler.sql:9: ERROR:  duplicate key value violates unique constraint "idempotency_keys_pkey"
DETAIL:  Key (merchant_id, key)=(7, k-81f3) already exists.
 id | merchant_id | amount_cents | idem_key 
----+-------------+--------------+----------
  1 |           7 |         4000 | k-81f3
  2 |           7 |         4000 | k-81f3
(2 rows)
```

### Options

- A) The key row is written after the charge, so the unique constraint fires only once both requests have charged; claim it first
- B) READ COMMITTED lets req-2's lookup miss req-1's work in progress; running the handler at SERIALIZABLE would stop the charge
- C) The client retried before the first attempt could finish; exponential backoff with jitter would keep the two attempts apart
- D) The charges table has no unique index on idem_key; adding one would block the second charge the way the key table did

### Answer

A

### Why

The primary key did its job — req-2's key insert failed — but only after
req-2 had already called the processor. Uniqueness protects the row it guards,
not work done before that row is written. Claiming the key first
(`INSERT ... ON CONFLICT (merchant_id, key) DO NOTHING RETURNING`) makes the
constraint the gate: PostgreSQL returns only rows actually inserted, so a
request that gets no row back knows another request owns the key and must not
charge.

### Why not

- B) Isolation cannot undo an external side effect: whichever level detects the conflict, it does so at the insert or at commit, after the processor call has run.
- C) The first attempt can run for seconds (8 s in an incident); any retry that lands while it is in flight repeats the race, however it was spaced.
- D) Same mistake one table over: the charges row is also inserted after the processor call, so a unique index there fails req-2 only after the second charge.

### Verified-output

```
== req-1
req-1 no stored response, calling processor
 pg_sleep 
----------
 
(1 row)

INSERT 0 1
INSERT 0 1
== req-2
req-2 no stored response, calling processor
 pg_sleep 
----------
 
(1 row)

INSERT 0 1
psql:/handler.sql:9: ERROR:  duplicate key value violates unique constraint "idempotency_keys_pkey"
DETAIL:  Key (merchant_id, key)=(7, k-81f3) already exists.
 id | merchant_id | amount_cents | idem_key 
----+-------------+--------------+----------
  1 |           7 |         4000 | k-81f3
  2 |           7 |         4000 | k-81f3
(2 rows)
```
docker postgres:17 (PostgreSQL 17.11 on aarch64-unknown-linux-gnu), two psql sessions started 0.5 s apart

## backend-engineering-L3-01-idempotent-retries-q04

```yaml
id: backend-engineering-L3-01-idempotent-retries-q04
format: cloze-config
difficulty: 3
tags: [key-scope, multi-tenant, composite-key]
source: https://www.ietf.org/archive/id/draft-ietf-httpapi-idempotency-key-header-07.txt
last-verified: 2026-09-27
status: verified
```

### Stem

Two SDKs derive keys from their own order numbers, so one account's first
`order-1001` payment received another account's stored response. Fill in the
blank so the key table no longer mixes them up and a legitimate retry still
replays.

Constraints: accounts rotate API keys, and an SDK may retry a timed-out call
after a rotation; each API key belongs to exactly one merchant; keys are
client-chosen strings.

### Config

```sql
CREATE TABLE idempotency_keys (
  merchant_id     bigint      NOT NULL,
  api_key_id      bigint      NOT NULL,  -- API key the request authenticated with
  key             text        NOT NULL,
  request_hash    bytea       NOT NULL,
  response_status int,
  response_body   jsonb,
  created_at      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (____, key)
);
```

### Answer

`merchant_id`

### Why

The IETF draft's security considerations recommend a composite lookup key
that combines the client's key "with other client specific attributes known
only to the resource"; the scope must be the party that owns the operation,
which is the merchant. With `(merchant_id, key)`, merchants 7 and 12 each get
their own `order-1001`, and merchant 7's retry after rotating from API key
101 to 102 still conflicts and replays. `api_key_id` also separates
merchants but breaks at that rotation: the retry arrives under a new
`api_key_id`, counts as a new request and charges again (reproduced below).
`request_hash` is the payload fingerprint for detecting a reused key with a
different body (answered with 422); in the key, it would let a changed body
run as a new request.

### Verified-output

```
-- merchant 7, API key 101: first attempt
 merchant_id | api_key_id |    key     
-------------+------------+------------
           7 |        101 | order-1001
(1 row)

-- merchant 7 retries after rotating to API key 102
 merchant_id | api_key_id | key 
-------------+------------+-----
(0 rows)

-- merchant 12, API key 201: its own order-1001
 merchant_id | api_key_id |    key     
-------------+------------+------------
          12 |        201 | order-1001
(1 row)

-- same retry against PRIMARY KEY (api_key_id, key)
 merchant_id | api_key_id |    key     
-------------+------------+------------
           7 |        101 | order-1001
(1 row)

 merchant_id | api_key_id |    key     
-------------+------------+------------
           7 |        102 | order-1001
(1 row)
```
docker postgres:17 (PostgreSQL 17.11), `INSERT ... ON CONFLICT DO NOTHING RETURNING` against `PRIMARY KEY (merchant_id, key)`, then against a copy keyed `(api_key_id, key)`

## backend-engineering-L3-01-idempotent-retries-q05

```yaml
id: backend-engineering-L3-01-idempotent-retries-q05
format: predict-output
difficulty: 4
tags: [on-conflict, unique-wait, concurrent-claim]
source: https://www.postgresql.org/docs/17/index-unique-checks.html
last-verified: 2026-09-27
status: verified
also: [postgres-L3-07-locking-contention]
```

### Stem

Your handler claims a key with the INSERT below and treats a returned row as
"this request owns the key". Session 1 claims `k-9c2e` and is mid-charge when
session 2, a retry, runs the same INSERT 1 s later: what does session 2 print?

Constraints: PostgreSQL 17, READ COMMITTED; session 1 commits 3 s after its
INSERT.

### Code

```sql
-- session 1
BEGIN;
INSERT INTO idempotency_keys VALUES (7, 'k-9c2e', 0)
ON CONFLICT (merchant_id, key) DO NOTHING
RETURNING key;
SELECT pg_sleep(3);   -- processor call while the claim is uncommitted
COMMIT;

-- session 2, started 1 s after session 1
\timing on
INSERT INTO idempotency_keys VALUES (7, 'k-9c2e', 0)
ON CONFLICT (merchant_id, key) DO NOTHING
RETURNING key;
```

### Options

- A) At once: `(0 rows)` and `INSERT 0 0`, because the uncommitted claim already counts as a conflict for the retry
- B) At once: `k-9c2e` and `INSERT 0 1`, because the retry's snapshot cannot see the claim; session 1 then fails at commit
- C) At once: `ERROR: duplicate key value violates unique constraint`, since DO NOTHING covers only committed rows
- D) After waiting about 2 s for session 1 to commit: `(0 rows)` and `INSERT 0 0`, so the retry learns the key is taken

### Answer

D

### Why

When a conflicting row was inserted by a transaction that has not committed,
"the would-be inserter must wait to see if that transaction commits"
(PostgreSQL 17 docs, index uniqueness checks). Session 1 commits, the conflict
is real, DO NOTHING skips the row, and RETURNING yields only rows actually
inserted — so session 2 gets zero rows after the wait. Had session 1 rolled
back, session 2 would have inserted and owned the key (reproduced: `k-rb01`
returned 1 row after 2034 ms). The wait is what makes the claim safe without
an application lock.

### Why not

- A) Session 2 cannot know yet whether the claim will commit or roll back, so it does not decide at once; it blocks.
- B) Uniqueness is checked against the index, not the statement's snapshot, so an in-flight conflicting insert is seen and waited on.
- C) DO NOTHING also handles a conflict whose row committed while the statement waited; Read Committed documents exactly this case.

### Verified-output

```
Timing is on.
 key 
-----
(0 rows)

INSERT 0 0
Time: 2014.576 ms (00:02.015)
```
docker postgres:17 (PostgreSQL 17.11), session 2 output; session 1 printed `k-9c2e`, `INSERT 0 1`, `COMMIT`

## backend-engineering-L3-01-idempotent-retries-q06

```yaml
id: backend-engineering-L3-01-idempotent-retries-q06
format: order-steps
difficulty: 3
tags: [at-least-once, dedupe-table, queue-consumer]
source: https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/standard-queues-at-least-once-delivery.html
last-verified: 2026-09-27
status: verified
```

### Stem

Your ledger consumer reads transfer messages from an SQS standard queue and
must apply each transfer to the Postgres ledger once. Order its steps for one
message.

Constraints: the queue delivers at least once; the consumer can crash between
any two steps.

### Steps

- A) Receive the message from the queue
- B) Begin a transaction and run `INSERT INTO processed_messages (message_id) ... ON CONFLICT DO NOTHING RETURNING message_id`
- C) If that insert returned a row, apply the transfer to the ledger in the same transaction; if not, skip the transfer
- D) Commit the transaction
- E) Delete the message from the queue

### Answer

A, B, C, D, E

### Why

SQS may deliver a copy of a message again when a server holding it was
unavailable at receive or delete time, so the consumer itself must be idempotent (SQS
developer guide). The dedupe row and the ledger change commit together, so a
crash before commit leaves neither and the redelivery applies the transfer
once; a crash after commit but before the delete leaves the dedupe row, and
the redelivery's insert returns no row. Deleting before commit would lose the
transfer if the consumer died in between.

## backend-engineering-L3-01-idempotent-retries-q07

```yaml
id: backend-engineering-L3-01-idempotent-retries-q07
format: mcq
difficulty: 4
tags: [idempotency-store, dual-write, redis-eviction]
source: https://redis.io/docs/latest/develop/reference/eviction/
last-verified: 2026-09-27
status: verified
```

### Stem

You are adding Idempotency-Key support to `POST /v1/refunds`, whose handler
writes a refund row and a ledger row in one Postgres transaction and then
enqueues a receipt email. Where do you record the key and its response?

Constraints: PostgreSQL 17 is the system of record; the only Redis is the
shared product cache (`maxmemory-policy allkeys-lru`, at its memory limit);
keys must be honored for 24 h.

### Options

- A) A Postgres table row inserted in the same transaction as the refund and ledger rows, holding the response to replay
- B) The shared Redis, via `SET idem:<merchant>:<key> <response> NX EX 86400` right after the Postgres commit
- C) A DynamoDB table keyed by merchant and key, written by a PutItem conditioned on attribute_not_exists first
- D) Nowhere of your own: pass the key through to the processor's refund call, which dedupes on it for 24 hours

### Answer

A

### Why

The key record is only trustworthy if it commits or rolls back with the work
it vouches for; in the same Postgres transaction, no crash can leave a refund
without its key or a key without its refund. Any store outside that
transaction reopens the gap between "done" and "recorded". The shared cache
adds a second hole: under `allkeys-lru` Redis evicts any key when memory is
full, TTL or not (redis.io, key eviction), so a 24 h promise cannot rest on it.

### Tradeoffs

- A) fits — accept: one more row per refund in the hot transaction and a purge job for rows past 24 h. Key, refund and ledger commit or roll back together, so no crash leaves one without the others.
- B) breaks at cache memory pressure — allkeys-lru evicts any key, TTL or not, so an idempotency key can vanish before 24 h and the retry refunds again (reproduced below).
- C) wins when refunds and the ledger already live in DynamoDB — here it is a second store whose write cannot commit atomically with the Postgres refund transaction.
- D) wins when the processor call is the only side effect — here the retry would still insert a second refund row, a second ledger row and a second receipt email.

### Verified-output

```
> SET idem:7:k-81f3 '{"status":201,"charge":"ch_1"}' NX EX 86400
OK
errors: 0, replies: 40000
> EXISTS idem:7:k-81f3
0
> INFO stats (evicted_keys)
evicted_keys:31005
```
docker redis:8 (redis_version 8.10.2), `CONFIG SET maxmemory 4mb`, `maxmemory-policy allkeys-lru`, then 40,000 200-byte cache keys written via `redis-cli --pipe`

## backend-engineering-L3-01-idempotent-retries-q08

```yaml
id: backend-engineering-L3-01-idempotent-retries-q08
format: mcq
difficulty: 3
tags: [webhook-redelivery, dedupe-key, natural-key]
source: https://docs.stripe.com/webhooks
last-verified: 2026-09-27
status: verified
```

### Stem

Your billing service grants seat credits on Stripe `invoice.paid` webhooks,
and support found one invoice credited twice by two deliveries carrying
different event ids. How do you make the grant run once per invoice?

Constraints: grants live in PostgreSQL 17; the webhook route is public and
signature-verified; the fix ships this sprint.

### Options

- A) Record each processed event.id in a table with a unique key, and skip any delivery whose event id is already there
- B) Return 200 at once and push the event onto a durable queue, so slow handling never triggers a Stripe redelivery
- C) Drop the webhook: poll the invoices API every minute with a stored cursor and grant credits for newly paid invoices
- D) Put a unique constraint on credit_grants(invoice_id) and insert each grant with ON CONFLICT (invoice_id) DO NOTHING

### Answer

D

### Why

Stripe documents two kinds of duplicate: the same event delivered more than
once (dedupe on event id), and, in some cases, two separate Event objects for
one change, which it says to detect by the `data.object` id together with the
event type. For `invoice.paid` that business key is the invoice, and a unique
constraint on it turns the second grant into a no-op atomically, even when
both deliveries arrive at the same moment.

### Tradeoffs

- A) wins when the provider emits exactly one Event object per change — Stripe documents that some changes produce two separate Event objects, each with its own id, as in this incident.
- B) wins when duplicates come from redeliveries after handler timeouts — here the two deliveries were separate Event objects, which a fast 200 does not prevent.
- C) wins when the service cannot expose a public webhook route — here it already has one, and polling adds up to a minute of grant delay and a standing API call.
- D) fits — accept: at most one grant per invoice, so a legitimate second grant for the same invoice would need a different key. Both duplicate Event objects share the invoice id.

## backend-engineering-L3-01-idempotent-retries-q09

```yaml
id: backend-engineering-L3-01-idempotent-retries-q09
format: what-breaks
difficulty: 4
tags: [retry-amplification, backoff-jitter, safe-methods]
source: https://sre.google/sre-book/addressing-cascading-failures/
last-verified: 2026-09-27
status: verified
```

### Stem

During a 2-minute brownout of the inventory service, the order path below
turned each user action into dozens of attempts and kept inventory down after
it recovered. Which retry policy do you ship?

Constraints: you own the app, gateway and order service, not inventory;
inventory's `POST /reservations` takes no idempotency key this quarter; a
nightly import job also calls the order service.

### Scenario

```
mobile app  -> up to 3 retries, 200 ms fixed delay, on timeout or 5xx
gateway     -> up to 3 retries, 200 ms fixed delay, on timeout or 5xx
order svc   -> up to 3 retries, 200 ms fixed delay, on timeout or 5xx
               calls inventory: GET /stock, POST /reservations
```

### Options

- A) Keep all three retry layers as they are, and add random jitter to each 200 ms delay so retries stop arriving in lockstep
- B) Remove every retry; the app shows an error, and the people or jobs that hit it try again on their own schedule later
- C) Retry only in the order service, only GET /stock, at most 3 times with randomized exponential backoff and a retry budget
- D) Retry only in the order service, POST /reservations included, with randomized exponential backoff and a retry budget

### Answer

C

### Why

Attempts multiply across layers: with three layers of 4 attempts each, one
user action can reach the bottom 4 × 4 × 4 = 64 times (SRE book, "Addressing
Cascading Failures"), which is what kept inventory down. The book's remedies
are to retry at one layer, use randomized exponential backoff, and cap retries
with a per-process budget. RFC 9110 (section 9.2.2) allows automatic retry
for idempotent methods; POST is not one, so a keyless reservation retry can
apply twice.

### Tradeoffs

- A) breaks at the next brownout — attempts still multiply across layers to 64 per user action at inventory; jitter only spreads the same load over time.
- B) wins when every caller is a person who can tap again — here the nightly import would fail its whole run on one transient error.
- C) fits — accept: a failed POST /reservations surfaces as an error the user or job must resolve, and brownouts show errors sooner. One layer with a budget caps attempts at 4 per action.
- D) wins when inventory accepts an idempotency key on POST /reservations — without one, a retry after a timeout whose reservation did commit reserves the stock twice.

## backend-engineering-L3-01-idempotent-retries-q10

```yaml
id: backend-engineering-L3-01-idempotent-retries-q10
format: mcq
difficulty: 3
tags: [key-expiry, retention-window, offline-replay]
source: https://docs.stripe.com/api/idempotent_requests
last-verified: 2026-09-27
status: verified
```

### Stem

Your field-sales app queues card payments while offline and replays each with
its original Idempotency-Key when signal returns, up to 72 h later. Your
server prunes keys after 24 h; what retention do you set?

Constraints: 200,000 keyed payments/day; keys live in PostgreSQL 17 with a
nightly purge; no endpoint looks payments up by client reference.

### Options

- A) Keep the 24 h window unchanged; a replay that arrives after its key is pruned is processed as a brand-new payment
- B) Keep keys for 7 days, longer than the 72 h replay window with margin, and publish that window in the API docs
- C) Keep every key forever, so no replay can ever outlive its key, and stop running the nightly purge on that table
- D) Keep 24 h, reject replays of keys older than that with a 4xx, and have the app check first whether it already paid

### Answer

B

### Why

Stripe prunes keys once they are at least 24 hours old, and "a new request"
is generated if a key is reused after pruning; the IETF draft likewise leaves
expiry to the server and asks it to publish the policy. Deduplication only
covers retries that arrive while the key is alive, so retention must exceed
the longest gap the client can produce between first attempt and last replay
— 72 h here.

### Tradeoffs

- A) breaks at a payment whose first attempt reached the server before the signal dropped — its replay at hour 30 finds no key and charges again.
- B) fits — accept: about 1.4 million live key rows instead of 200,000, and a published window clients must stay inside. Every replay the app can produce lands inside its key's life.
- C) wins when volume is a few thousand keys a year — at 200,000 a day the table grows by 73 million rows a year with nothing ever purged.
- D) wins when payments can be looked up by a client reference — no such endpoint exists here, so the app cannot tell whether its first attempt charged.

## backend-engineering-L3-01-idempotent-retries-q11

```yaml
id: backend-engineering-L3-01-idempotent-retries-q11
format: debug-snippet
difficulty: 3
tags: [visibility-timeout, redelivery, at-least-once]
source: https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html
last-verified: 2026-09-27
status: verified
```

### Stem

Your transfer consumer applied some transfers twice, only in windows when the
ledger API's p99 rose to 45 s, and no consumer crashed or restarted. Which
reading of the queue config explains it?

Constraints: one transfer per message; 4 consumer instances; each deletes the
message after the ledger call returns.

### Code

```hcl
resource "aws_sqs_queue" "transfers" {
  name                       = "transfers"
  visibility_timeout_seconds = 30
  receive_wait_time_seconds  = 20
  message_retention_seconds  = 345600
  redrive_policy = jsonencode({
    deadLetterTargetArn = aws_sqs_queue.transfers_dlq.arn
    maxReceiveCount     = 5
  })
}
```

### Options

- A) `maxReceiveCount = 5` makes SQS hand out each message up to five times before sending it on to the dead-letter queue
- B) `visibility_timeout_seconds = 30` runs out mid-call, so the undeleted message reappears and another consumer applies it
- C) `receive_wait_time_seconds = 20` keeps a message open to every consumer polling in that 20 s window, so two receive it
- D) Deleting after the ledger call leaves a gap: a consumer crash between the call and the delete gets the message redelivered

### Answer

B

### Why

The visibility timeout starts when a message is received; if it is not
deleted before the timeout expires, it "becomes visible again in the queue
and can be retrieved by another consumer" (SQS developer guide). A 45 s
ledger call against a 30 s timeout hands the same transfer to a second
instance while the first is still working. Extend visibility with a
`ChangeMessageVisibility` heartbeat, and keep the dedupe table from q06,
because at-least-once delivery allows duplicates even within the timeout.

### Why not

- A) `maxReceiveCount` is how many receives a message may take before it moves to the dead-letter queue; it caps redeliveries of undeleted messages, it does not create them.
- C) Long polling only makes ReceiveMessage wait for a message to arrive and query all servers; it does not change who can see a message already received.
- D) A real redelivery path, but the evidence rules it out: nothing crashed, and the duplicates track the 45 s latency.

## backend-engineering-L3-01-idempotent-retries-q12

```yaml
id: backend-engineering-L3-01-idempotent-retries-q12
format: order-steps
difficulty: 3
tags: [rollout, required-header, auto-retry]
source: https://www.ietf.org/archive/id/draft-ietf-httpapi-idempotency-key-header-07.txt
last-verified: 2026-09-27
status: verified
```

### Stem

Your public `POST /v1/payments` takes no Idempotency-Key today, and you want
every call keyed so SDKs can retry safely. Order the rollout.

Constraints: 30 partner integrations upgrade SDKs on their own schedule; no
step may double-charge or break a partner that has not upgraded yet.

### Steps

- A) Create the idempotency table with its unique key on (merchant_id, key)
- B) Deploy the server change that honors the header when present and treats keyless calls as it does today
- C) Release SDK versions that send a key on every POST and retry timed-out POSTs automatically
- D) Track the share of keyless POSTs per partner until it falls below the cutoff you announced
- E) Reject keyless POSTs with 400 and a link to the idempotency documentation

### Answer

A, B, C, D, E

### Why

The server change needs its table, and the SDK's automatic retry is only safe
once the server honors keys; released earlier, a retried timeout would
double-charge. Requiring the header is the contract step: the IETF draft has
the server answer a missing key on a documented idempotent operation with 400
and a documentation link, which breaks any partner still on an old SDK, so it
waits until measurement shows they have moved.
