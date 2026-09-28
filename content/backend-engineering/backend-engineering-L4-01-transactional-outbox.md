---
lesson: backend-engineering-L4-01-transactional-outbox
title: Transactional outbox & dual writes
skill: backend-engineering
track: failure-handling
level: L4
status: verified
version-pin: "PostgreSQL 17.11, Node 22.22.3 with pg 8.23.0 (code items); concepts unpinned"
question-count: 12
updated: 2026-09-28
---

## backend-engineering-L4-01-transactional-outbox-q01

```yaml
id: backend-engineering-L4-01-transactional-outbox-q01
format: mcq
difficulty: 4
tags: [dual-write, outbox-pattern, event-loss]
source: https://debezium.io/documentation/reference/stable/transformations/outbox-event-router.html
last-verified: 2026-09-28
status: verified
also: [system-design-L3-04-event-driven]
```

### Stem

Your order handler commits the order row, then publishes `OrderCreated` to
Kafka; last week 14 orders were committed without an event because the pod
was OOM-killed between the two calls, and fulfilment never saw them. Which
change do you ship?

Constraints: PostgreSQL 17 is the only datastore; the event carries a
`risk_score` the handler computes and does not store on the order row; the
broker is Kafka; 2 devs, ships this sprint.

### Options

- A) Publish the event first and commit the order only after the broker acknowledges, so no committed order can be missing its event
- B) Insert an outbox row with the event in the order's transaction, and have a relay publish committed rows and mark them sent
- C) Point a change-data-capture connector at the `orders` table and derive `OrderCreated` from each decoded row insert
- D) Enlist Postgres and the broker in one XA transaction through a transaction manager, so both commit or neither does

### Answer

B

### Why

The event and the order must become durable in one atomic step, and the only
atomic step available is the database transaction. An outbox row committed
with the order survives any crash after the commit; the relay then publishes
from durable state, so the worst case is a repeat, not a loss (reproduced
below: the dual write lost the event, the outbox kept it). The handler's
computed `risk_score` goes into the outbox payload, which is why a connector
reading the `orders` table cannot replace it.

### Tradeoffs

- A) breaks at a commit failure after the broker ack — fulfilment receives `OrderCreated` for an order that was never stored, the mirror image of today's bug.
- B) fits — accept: one extra row per order in the hot transaction, a relay to run, and at-least-once delivery that consumers must dedupe. Nothing can be committed without its event.
- C) wins when the event is exactly the row — here `risk_score` lives only in the handler, so the decoded insert cannot carry it.
- D) wins when both resources speak XA (a JMS broker with a JTA manager) — Kafka has no XA participant, and there is no transaction manager to stand up by the end of the sprint.

### Verified-output

```
dual: order 42 committed
exit=137
 orders | outbox_pending
--------+----------------
      1 |              0

outbox: order 42 committed
exit=137
 orders | outbox_pending
--------+----------------
      1 |              1
```
docker postgres:17 (PostgreSQL 17.11), Node v22.22.3 with pg 8.23.0; the script sends itself SIGKILL right after COMMIT, before `publish()` runs

## backend-engineering-L4-01-transactional-outbox-q02

```yaml
id: backend-engineering-L4-01-transactional-outbox-q02
format: predict-output
difficulty: 4
tags: [at-least-once, relay-crash, consumer-dedupe]
source: https://debezium.io/documentation/reference/stable/connectors/postgresql.html
last-verified: 2026-09-28
status: verified
also: [system-design-L4-05-delivery-semantics]
```

### Stem

Your outbox relay runs the script below every second. Run 1 is killed right
after the broker acknowledges outbox row 1; what does run 2 print?

Constraints: PostgreSQL 17; one pending row; `console.log` stands in for the
broker call and its ack.

### Code

```js
await db.query('BEGIN')
const { rows } = await db.query(
  `SELECT id, event_type, payload FROM outbox WHERE published_at IS NULL
   ORDER BY id FOR UPDATE SKIP LOCKED LIMIT 10`)
for (const r of rows) {
  console.log(`publish outbox#${r.id} ${r.event_type} ${JSON.stringify(r.payload)}`)
  if (crash) process.kill(process.pid, 'SIGKILL')
  await db.query(`UPDATE outbox SET published_at = now() WHERE id = $1`, [r.id])
}
await db.query('COMMIT')
console.log(`marked ${rows.length} published`)
```

### Options

- A) `marked 0 published`, because run 1's row lock is still held until the server notices the dead client
- B) `marked 0 published`, because the SELECT sees the row as published from run 1's uncommitted UPDATE
- C) `publish outbox#1 OrderCreated {"id":42,"total_cents":1999}` then `marked 1 published`, a second delivery of the same event
- D) `ERROR: could not obtain lock on row`, because the row stays locked by run 1's aborted transaction

### Answer

C

### Why

Run 1 never committed, so its UPDATE and its row lock vanish when the server
sees the connection drop; the row is still `published_at IS NULL` and run 2
publishes it again. Every outbox relay has this window between the broker
ack and the mark, so delivery is at least once, which is the guarantee
Debezium documents for its own connectors ("like Kafka, provides at least
once delivery"). The outbox `id` travels with the event so consumers can
drop the repeat.

### Why not

- A) An abandoned connection's locks are released when the backend terminates; the lock does not survive the client.
- B) An uncommitted UPDATE is invisible to other transactions, and it was rolled back anyway.
- D) SKIP LOCKED never raises a lock error; it skips, and here there is nothing left to skip.

### Verified-output

```
--- run 1 (crash after publish)
publish outbox#1 OrderCreated {"id":42,"total_cents":1999}
exit=137
--- run 2
publish outbox#1 OrderCreated {"id":42,"total_cents":1999}
marked 1 published
```
docker postgres:17 (PostgreSQL 17.11), Node v22.22.3 with pg 8.23.0

## backend-engineering-L4-01-transactional-outbox-q03

```yaml
id: backend-engineering-L4-01-transactional-outbox-q03
format: what-breaks
difficulty: 4
tags: [listen-notify, relay-design, notification-loss]
source: https://www.postgresql.org/docs/17/sql-notify.html
last-verified: 2026-09-28
status: verified
```

### Stem

A teammate wants to replace the 1-second outbox poller with `LISTEN`/`NOTIFY`
so events leave within 50 ms. Pick the relay design that survives the
scenario below.

Constraints: PostgreSQL 17; the relay is deployed 6 times a day with a 20 s
restart; event p99 latency target 500 ms; every committed event must be
delivered; handlers may not wait on the broker (its ack p99 is 300 ms
against a 100 ms request budget).

### Scenario

During a relay restart, 40 orders commit; the new relay process comes up and
starts listening 20 s later.

### Options

- A) Handlers `pg_notify` the full event payload in the order transaction; the relay listens and publishes each notification it receives
- B) Handlers `pg_notify` a wake-up in the transaction; the relay polls the outbox table on each notification and on a 1 s timer
- C) Replace the poller with a logical replication slot read by a Debezium connector, which publishes each committed outbox row
- D) Handlers publish to the broker right after commit; the outbox stays as a fallback the relay sweeps once a minute

### Answer

B

### Why

Notifications are delivered to sessions listening at that moment and nowhere
else: a `NOTIFY` fired while no session listens is gone (reproduced below,
"order 3"), and the docs also cap the default payload under 8000 bytes.
Using the notification only as a wake-up keeps the durable outbox as the
source of truth, so the 40 orders committed during the restart are found by
the first poll and by the timer; the notification only buys the 50 ms path
when the relay is up.

### Tradeoffs

- A) breaks at the 20 s restart — the 40 notifications are sent to no listener and cannot be replayed; a payload over 8000 bytes also fails with `payload string too long`.
- B) fits — accept: the poller stays, a `pg_notify` per order transaction, and one extra outbox query per notification. Restarts cost latency, never events.
- C) wins when a Kafka Connect cluster is already run for you — here it is a new component with a slot whose retained WAL must be watched.
- D) wins when handlers may wait for the broker ack — here the 300 ms ack p99 does not fit the 100 ms request budget.

### Verified-output

```
listener got: order_events order 2 (committed)
listener restarts (deploy)
listener got: order_events order 4 (after reconnect)
--- payload limit
ERROR:  payload string too long
```
docker postgres:17 (PostgreSQL 17.11), Node v22.22.3 with pg 8.23.0; `order 1` was notified inside a rolled-back transaction, `order 3` while no session was listening; the payload test sent `repeat('x', 8000)`

## backend-engineering-L4-01-transactional-outbox-q04

```yaml
id: backend-engineering-L4-01-transactional-outbox-q04
format: cloze-config
difficulty: 4
tags: [skip-locked, relay-replicas, row-locks]
source: https://www.postgresql.org/docs/17/sql-select.html
last-verified: 2026-09-28
status: verified
also: [postgres-L3-07-locking-contention]
```

### Stem

You are scaling the outbox relay from one process to three. Fill in the
locking clause so that three relays polling at once each take different
pending rows and none of them waits for another's transaction.

Constraints: PostgreSQL 17; each relay holds its transaction open until the
broker acknowledges its batch (up to 2 s).

### Config

```sql
SELECT id, event_type, payload
  FROM outbox
 WHERE published_at IS NULL
 ORDER BY id
   FOR UPDATE ____
 LIMIT 100;
```

### Answer

`SKIP LOCKED`

### Why

`FOR UPDATE` alone makes the second relay block on the rows the first one
locked; PostgreSQL's SELECT reference gives `SKIP LOCKED` as the option that
makes the statement skip "any selected rows that cannot be immediately
locked", so each relay walks past the other's batch and locks the next
unlocked rows. `NOWAIT` is the other option in that clause, but it raises an
error instead of skipping, so a relay would fail its poll whenever another
holds rows. In the run below a plain `FOR UPDATE` waited 1.5 s for the first
worker's commit and then received the same row it had held.

### Verified-output

```
== worker 2 (SKIP LOCKED)
 id | payload
----+---------
  2 | email 2
Time: 0.415 ms
== worker 3 (plain FOR UPDATE)
 id | payload
----+---------
  1 | email 1
Time: 1530.802 ms (00:01.531)
```
docker postgres:17 (PostgreSQL 17.11); worker 1 held row 1 under `FOR UPDATE` for 2 s and committed without changing it; workers 2 and 3 started 0.5 s later, each with `LIMIT 1`

## backend-engineering-L4-01-transactional-outbox-q05

```yaml
id: backend-engineering-L4-01-transactional-outbox-q05
format: mcq
difficulty: 4
tags: [event-ordering, relay-replicas, partitioning]
source: https://debezium.io/documentation/reference/stable/transformations/outbox-event-router.html
last-verified: 2026-09-28
status: verified
```

### Stem

Since you scaled the poller to three replicas with `SKIP LOCKED`, fulfilment
sometimes receives `OrderCancelled` before `OrderCreated` for the same order.
How do you restore per-order ordering?

Constraints: PostgreSQL 17; 5,000 events/s at peak and one relay process
publishes at most 2,000/s; events for one order share the outbox
`aggregate_id`; consumers are three other teams' services.

### Options

- A) Run one relay at a time behind a leader election and keep the other two replicas as warm standbys for failover
- B) Keep three relays, but have each one publish its batch only after the batch with the lower minimum id has been acknowledged
- C) Keep three relays and have every consumer buffer events and reorder them by outbox id before handling them
- D) Give each relay a fixed share of aggregates, so replica n polls only rows where `hashtext(aggregate_id) % 3 = n`

### Answer

D

### Why

`SKIP LOCKED` hands rows 5 and 6 of one order to different relays, and
whichever acknowledges first wins. Ordering only needs to hold within an
aggregate, so partitioning the pollers by `aggregate_id` puts every event of
one order through one relay in id order, while the three relays together
still cover 5,000/s. It is the same split Debezium's outbox router relies on:
`aggregateid` becomes the message key, which it documents as "important for
maintaining correct order in Kafka partitions".

### Tradeoffs

- A) wins when one relay's throughput covers the peak — here 5,000/s needs 2.5 relays' worth, so a single publisher falls behind.
- B) breaks at the first slow ack — every relay waits on the one ahead, so throughput collapses to one relay's.
- C) wins when you own every consumer and can ship reorder buffers to all of them — here three other teams would each carry the logic.
- D) fits — accept: a relay outage delays its third of the aggregates until failover, and a relay count change reshuffles the partitions. Each order's events flow through one relay, in order.

## backend-engineering-L4-01-transactional-outbox-q06

```yaml
id: backend-engineering-L4-01-transactional-outbox-q06
format: predict-output
difficulty: 4
tags: [logical-decoding, rollback, replication-slot]
source: https://www.postgresql.org/docs/17/logicaldecoding-explanation.html
last-verified: 2026-09-28
status: verified
also: [postgres-L4-02-logical-replication]
```

### Stem

Before adopting a CDC relay, you want to see what a logical slot hands out
when an order transaction rolls back after inserting its outbox row. What
does the final SELECT return?

Constraints: PostgreSQL 17, `wal_level = logical`, `test_decoding` plugin;
the slot was created before both transactions.

### Code

```sql
BEGIN;
INSERT INTO orders (id, total_cents) VALUES (43, 500);
INSERT INTO outbox (aggregate_type, aggregate_id, event_type, payload)
  VALUES ('order', '43', 'OrderCreated', '{"id":43}');
COMMIT;
BEGIN;
INSERT INTO orders (id, total_cents) VALUES (44, 900);
INSERT INTO outbox (aggregate_type, aggregate_id, event_type, payload)
  VALUES ('order', '44', 'OrderCreated', '{"id":44}');
ROLLBACK;
SELECT data FROM pg_logical_slot_get_changes('outbox_slot', NULL, NULL,
  'include-xids', '0', 'skip-empty-xacts', '1');
```

### Options

- A) 4 rows: `BEGIN`, the two inserts for order 43, `COMMIT`; nothing from the rolled-back transaction
- B) 8 rows: both transactions in full, the second one ending in a `ROLLBACK` line the relay must honor
- C) 5 rows: the committed transaction plus the outbox insert for order 44, whose sequence value was consumed
- D) 2 rows: only the two outbox inserts, because the slot was created on the outbox table alone

### Answer

A

### Why

A slot streams "changes that can be replayed to a client in the order they
were made", and a change that never committed was never made: the decoding
output holds only committed transactions, each framed by `BEGIN` and
`COMMIT`. This is why a CDC relay needs no rollback handling for the outbox,
unlike a handler that publishes before commit. The consumed sequence value
for order 44 is a gap in ids, not a change.

### Why not

- B) Aborted transactions are not emitted at all; there is no `ROLLBACK` frame for a relay to interpret.
- C) Sequence consumption is not a row change; the rolled-back insert left no committed row to decode.
- D) A slot covers a database, not a table; the `orders` insert is decoded alongside the outbox row.

### Verified-output

```
 BEGIN
 table public.orders: INSERT: id[bigint]:43 total_cents[integer]:500
 table public.outbox: INSERT: id[bigint]:2 aggregate_type[text]:'order' aggregate_id[text]:'43' event_type[text]:'OrderCreated' payload[jsonb]:'{"id": 43}' created_at[timestamp with time zone]:'2026-09-28 09:33:23.498507+00' published_at[timestamp with time zone]:null
 COMMIT
(4 rows)
```
docker postgres:17 (PostgreSQL 17.11) started with `-c wal_level=logical`; slot created with `pg_create_logical_replication_slot('outbox_slot', 'test_decoding')`

## backend-engineering-L4-01-transactional-outbox-q07

```yaml
id: backend-engineering-L4-01-transactional-outbox-q07
format: what-breaks
difficulty: 4
tags: [outbox-cleanup, cdc-relay, table-growth]
source: https://debezium.io/documentation/reference/stable/transformations/outbox-event-router.html
last-verified: 2026-09-28
status: verified
also: [postgres-BR-03-zero-downtime-migrations]
```

### Stem

Your outbox is relayed by Debezium's outbox event router, nothing ever reads
the table again, and it grew to 400 GB; a separate one-off job is clearing
that backlog. Pick the ongoing policy that keeps the outbox from growing.

Constraints: PostgreSQL 17; 1 million outbox rows a day, inserted by order
transactions that must never queue behind a lock; the outbox is a regular
(unpartitioned) table named in the connector's publication, and no table
swap is scheduled this quarter; Kafka keeps the events for 30 days and is
the replay source; no maintenance window.

### Scenario

The policy runs every day while order transactions insert outbox rows.

### Options

- A) `TRUNCATE outbox` from a nightly job at 03:00, when the insert rate is lowest
- B) Batched `DELETE ... WHERE created_at < now() - interval '7 days'` every 5 minutes, 10,000 rows per batch
- C) Delete each outbox row in the same transaction that inserted it, right after the INSERT
- D) Partition the outbox by day and `DROP` the partition that is 30 days old every night

### Answer

C

### Why

The connector reads the WAL, not the table, so a row only has to exist in
the transaction's WAL record to be published; Debezium documents that the
router "automatically filters out DELETE operations on an outbox table",
so the delete in the same transaction is invisible to consumers and the
table never holds a row past its own commit. The 30-day replay need is met
by Kafka's retention, not the table. TRUNCATE takes `ACCESS EXCLUSIVE`,
which waits for every in-flight order transaction and makes new inserts
queue behind it, and PostgreSQL cannot turn a regular table into a
partitioned one, so daily partitions mean a new table and a connector
switch.

### Tradeoffs

- A) breaks at the lock queue — TRUNCATE needs `ACCESS EXCLUSIVE`, so it waits for every in-flight order transaction, and every new order insert queues behind it until it runs.
- B) wins when the table is a replay source and must keep a week of rows — here Kafka is the replay source, so 7 million rows a week sit in the table for nothing and every batch adds dead tuples for vacuum.
- C) fits — accept: an extra DELETE in every order transaction and no way to inspect an event after commit except in Kafka. No committed row outlives its own transaction.
- D) wins when the outbox is already partitioned and rows are needed for a fixed window — here it is a regular table, which PostgreSQL cannot convert in place, so it needs a new table and a connector switch nobody has scheduled.

## backend-engineering-L4-01-transactional-outbox-q08

```yaml
id: backend-engineering-L4-01-transactional-outbox-q08
format: debug-snippet
difficulty: 4
tags: [at-most-once, relay-bug, mark-before-publish]
source: https://debezium.io/documentation/reference/stable/connectors/postgresql.html
last-verified: 2026-09-28
status: verified
```

### Stem

After a 5-minute broker incident, 312 outbox rows are marked published but
their events never reached any consumer. The relay's loop and its log are
below; what is the defect?

Constraints: PostgreSQL 17; the relay auto-commits each statement; the
broker client times out after 5 s.

### Code

```js
const { rows } = await db.query(
  `UPDATE outbox SET published_at = now()
    WHERE published_at IS NULL RETURNING id, event_type`)
for (const r of rows) {
  try { await publish(r); console.log(`published #${r.id}`) }
  catch (e) { console.log(`publish #${r.id} failed: ${e.message}`) }
}
```

```
publish #4 failed: broker: request timed out after 5000 ms
next poll sees pending=0
```

### Options

- A) The rows are marked published before the broker accepts them, so a failed publish leaves nothing for the next poll to retry
- B) The `catch` swallows the error; rethrowing it would roll the UPDATE back and leave the rows pending for the next poll
- C) `RETURNING` reads the rows before the UPDATE commits, so the loop publishes stale copies that the broker rejects
- D) The broker timeout is shorter than its ack latency during the incident; raising it to 30 s would have let the publishes land

### Answer

A

### Why

The UPDATE commits on its own (auto-commit) before the loop starts, so from
the database's view the events are done whatever the broker says; a timeout
then loses the event for good. That is at-most-once, the opposite of what an
outbox is for: the mark must follow the ack, so a failure leaves the row
pending and the next poll retries it, and a crash between ack and mark
produces a duplicate rather than a gap (the at-least-once behavior in q02).

### Why not

- B) There is no transaction to roll back; the UPDATE was auto-committed before `publish` ran, so rethrowing changes only the log.
- C) `RETURNING` returns the updated rows of the same statement; nothing is stale, and the broker never saw them at all.
- D) A longer timeout narrows the window but leaves the order of operations wrong; any failure after the mark still loses the event.

### Verified-output

```
publish #4 failed: broker: request timed out after 5000 ms
next poll sees pending=0
```
docker postgres:17 (PostgreSQL 17.11), Node v22.22.3 with pg 8.23.0; `publish()` throws to stand in for the broker timeout

## backend-engineering-L4-01-transactional-outbox-q09

```yaml
id: backend-engineering-L4-01-transactional-outbox-q09
format: debug-snippet
difficulty: 4
tags: [pool-exhaustion, external-call, transaction-scope]
source: https://node-postgres.com/apis/pool
last-verified: 2026-09-28
status: verified
```

### Stem

Whenever the SMS provider slows to 3 s, your checkout starts failing with
the log below although Postgres is idle. The handler and log are shown;
which fix addresses the cause?

Constraints: PostgreSQL 17 behind a pool of 4 connections per pod with
`connectionTimeoutMillis: 1000`; 6 concurrent checkouts per pod in the test;
every order must get its SMS.

### Code

```js
const c = await pool.connect()
try {
  await c.query('BEGIN')
  await c.query(`INSERT INTO orders (id, total_cents) VALUES ($1, 100)`, [id])
  await sendSms(order)          // provider p99 3 s during the brownout
  await c.query('COMMIT')
} finally { c.release() }
```

```
req-5: timeout exceeded when trying to connect after 1000 ms
req-6: timeout exceeded when trying to connect after 1001 ms
req-1: ok after 3029 ms
```

### Options

- A) Raise the pool to 32 connections per pod so that 6 concurrent checkouts can each hold one for the 3 s call
- B) Move `sendSms` before `BEGIN`, so the provider call finishes before any connection is checked out
- C) Raise `connectionTimeoutMillis` to 5000 so requests 5 and 6 wait for a connection instead of failing
- D) Insert a `send_sms` outbox row in the transaction and let a worker call the provider with the order id as its idempotency key

### Answer

D

### Why

Each checkout holds a pooled connection for the whole provider call, so 4
connections serve 4 checkouts per 3 s and the fifth waits until the pool's
`connectionTimeoutMillis` ("number of milliseconds to wait before timing out
when connecting a new client") expires. Taking the provider out of the
transaction frees the connection in milliseconds, and the outbox row keeps
the SMS intent durable so a crash after commit does not lose it; the worker
retries with a key so a retry after a timeout sends one SMS.

### Why not

- A) Provider latency now sets the pool size; at 50 checkouts/s and 3 s per call the pool would need 150 connections, and the database's `max_connections` becomes the next wall.
- B) Sends an SMS for an order that may fail to commit, and the request still waits 3 s on the provider.
- C) Requests queue behind the provider instead of failing fast; the pool still moves at 4 checkouts per 3 s.

### Verified-output

```
req-5: timeout exceeded when trying to connect after 1000 ms
req-6: timeout exceeded when trying to connect after 1001 ms
req-1: ok after 3029 ms
req-3: ok after 3054 ms
req-2: ok after 3054 ms
req-4: ok after 3055 ms
```
docker postgres:17 (PostgreSQL 17.11), Node v22.22.3 with pg 8.23.0 `Pool({ max: 4, connectionTimeoutMillis: 1000 })`; `sendSms` is a 3 s timer

## backend-engineering-L4-01-transactional-outbox-q10

```yaml
id: backend-engineering-L4-01-transactional-outbox-q10
format: order-steps
difficulty: 4
tags: [rollout, cdc-relay, slot-creation]
source: https://www.postgresql.org/docs/17/logicaldecoding-explanation.html
last-verified: 2026-09-28
status: verified
```

### Stem

Your handlers publish `OrderCreated` directly after commit today; you are
moving them to an outbox relayed by a logical replication slot. Order the
rollout so no event is lost or handled twice.

Constraints: PostgreSQL 17 with `wal_level = replica` today; the relay is
a Debezium connector; handlers deploy as a rolling restart; every consumer
already skips event ids it has recorded.

### Steps

- A) Set `wal_level = logical` on the primary and restart it
- B) Create the outbox table, the publication and the slot, and start the connector against the empty table
- C) Deploy the handler change that inserts the outbox row in the order transaction instead of publishing after commit
- D) After a day of steady connector lag and consumer counts, delete the direct-publish client code and its broker config

### Answer

A, B, C, D

### Why

A slot delivers changes from the moment it exists: the exported snapshot
"will show exactly the state of the database after which all changes will be
included in the change stream", so an outbox row inserted before the slot is
created is never decoded (reproduced below: row 8 inserted before the slot,
row 9 after; only row 9 came out). Hence the slot and connector come before
the handler change, and the slot itself can only be created once the
primary writes logical WAL, which is the restart in step A. The rolling
handler deploy needs no bridge: each request is handled by one pod, old or
new, and publishes once either way; the direct-publish code can go only
after no pod runs it.

### Verified-output

```
 BEGIN
 table public.outbox: INSERT: id[bigint]:6 aggregate_type[text]:'order' aggregate_id[text]:'9' event_type[text
 COMMIT
(3 rows)
```
docker postgres:17 (PostgreSQL 17.11); `aggregate_id` 8 was inserted before `pg_create_logical_replication_slot`, 9 after it; `pg_logical_slot_get_changes` returned only 9

## backend-engineering-L4-01-transactional-outbox-q11

```yaml
id: backend-engineering-L4-01-transactional-outbox-q11
format: what-breaks
difficulty: 4
tags: [event-payload, replica-lag, state-carried-events]
source: https://www.postgresql.org/docs/17/hot-standby.html
last-verified: 2026-09-28
status: verified
```

### Stem

The fraud consumer receives `OrderCreated` with only an `order_id`, calls
`GET /orders/{id}` on the order service, and gets 404 for about 3% of
events. Pick the event design.

Constraints: PostgreSQL 17; the order service's GET reads a hot standby with
replication delay p99 2 s; events arrive at the consumer about 50 ms after
commit; the fraud decision must be made within 500 ms of the order; the
order service's primary runs at 80% CPU.

### Scenario

An order commits at t=0, its event reaches the fraud consumer at t=50 ms,
and the standby applies the row at t=1.8 s.

### Options

- A) Keep the thin event and have the consumer retry the GET with backoff until the order appears
- B) Put the fields fraud needs (amount, customer, address, `risk_score`) in the outbox payload at commit time
- C) Keep the thin event and route the consumer's GET to the primary instead of the standby
- D) Add the commit LSN to the event and have the consumer wait until the standby reports replaying past it

### Answer

B

### Why

The standby is eventually consistent by design: the docs note "a measurable
delay between primary and standby", so a read there can miss a row that a
50 ms-old event describes. Writing the fields into the outbox row inside the
committing transaction gives the consumer a snapshot that is consistent with
the event by construction, with no read of any replica, which is the only
option that meets 500 ms when the standby can lag 2 s and the primary has no
headroom.

### Tradeoffs

- A) breaks at the 500 ms budget — with delay p99 at 2 s, the 3% of events that hit the lag wait past the deadline.
- B) fits — accept: larger outbox rows and a payload schema that fraud and the order service now share. The consumer never reads a replica.
- C) wins when the primary has headroom for the consumer's reads — here it runs at 80% CPU, and every event would add a primary read.
- D) wins when consumers can query the standby's replay position and tolerate the wait — here waiting for a 2 s lag breaks the 500 ms budget.

## backend-engineering-L4-01-transactional-outbox-q12

```yaml
id: backend-engineering-L4-01-transactional-outbox-q12
format: mcq
difficulty: 5
tags: [poison-row, head-of-line-blocking, dead-letter]
source: https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html
last-verified: 2026-09-28
status: verified
also: [system-design-L3-04-event-driven]
```

### Stem

One outbox row has a payload the broker rejects with 400 on every attempt,
and because the relay publishes in id order, 40,000 events behind it have
been waiting for an hour. What does the relay do with a row like this?

Constraints: PostgreSQL 17; per-aggregate ordering is a contract with
consumers; the relay may retry a row at most 5 times; an engineer must be
able to fix and re-send the row.

### Options

- A) Delete the row after the fifth failed attempt and log its payload so the engineer can recreate it by hand
- B) Keep retrying the row with exponential backoff, since deleting or skipping it would break the ordering contract
- C) After the fifth attempt, move the row to a dead-letter table and hold that aggregate's later rows while other aggregates continue
- D) After the fifth attempt, move the row to a dead-letter table and continue with the next row in id order for every aggregate

### Answer

C

### Why

A queue's dead-letter mechanism moves a message aside after `maxReceiveCount`
receives so the rest of the queue flows, and the same shape applies to an
outbox table: the poison row leaves the hot path but stays durable for
repair. The ordering contract is per aggregate, so only that aggregate's
later rows have to wait; the other 39,000 events belong to other orders and
can go. Skipping within the aggregate would publish `OrderShipped` before the
parked `OrderCreated`.

### Tradeoffs

- A) breaks at the repair — a deleted row can only be re-sent from a log, and any later rows for that aggregate have already gone out ahead of it.
- B) wins when the rejection is transient (a broker 503 during a failover) — a 400 does not change on retry, so 40,000 events for unrelated orders wait behind it for as long as it is retried.
- C) fits — accept: an attempts column, a dead-letter table, a per-aggregate hold, and an engineer's re-send tool. Everything unrelated to the poison aggregate keeps flowing.
- D) wins when ordering is not part of the contract — here the aggregate's later events would overtake the parked one.
