---
lesson: data-intensive-BR-03-derived-data-what-breaks
title: "Derived-data pipelines: what breaks"
skill: data-intensive
track: derived-data
level: BR
status: verified
version-pin: "DDIA 2nd ed. (O'Reilly, March 2026)"
question-count: 10
updated: 2026-09-26
---

## data-intensive-BR-03-derived-data-what-breaks-q01

```yaml
id: data-intensive-BR-03-derived-data-what-breaks-q01
format: what-breaks
difficulty: 4
tags: [cdc, partitioning, ordering]
source: https://debezium.io/documentation/reference/stable/transformations/outbox-event-router.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A Debezium topic of `orders` changes is keyed by order id. To co-locate a customer's
data, a stream job re-publishes each change keyed by `customer_id` into 32 partitions
and a pool of consumers upserts the search index. The re-keying also runs with 8
parallel producer threads that pick records off a shared queue. What breaks?

### Scenario

```text
orders topic (key = order_id)  ->  8 producer threads, shared queue  ->  orders-by-customer (key = customer_id)
order 77: status paid (t1), status shipped (t2)
```

### Options

- A) Nothing: keying by `customer_id` still puts all of order 77's changes in
  one partition, and a partition is always read in the order it was written
- B) Two changes to one order can be produced out of order by different
  threads, land in one partition reversed, and leave the index at `paid`
- C) The index receives each change twice, because re-keying a record makes
  Kafka treat it as a new record and deliver both the old and new versions
- D) The consumers fail with a partition assignment error, because a topic
  that is re-keyed must keep the same partition count as the source topic

### Answer

B

### Why

A key only preserves order if everything upstream of the partition also preserves it.
The Debezium outbox docs stress the key for "maintaining correct order in Kafka
partitions"; order within a partition reflects the order records were produced, so
parallel producers without per-key ordering reintroduce races. Last-writer-wins at
the index then keeps whichever change arrived last. Each change event carries its
source position (the LSN in Debezium's `source` block), so the writer can keep the
highest position per document and ignore anything older.

### Why not

- A) The partition preserves production order, which is already wrong.
- C) Re-keyed records are new records, but each is produced once.
- D) A derived topic can have any partition count.

### Probe

You cannot make the producers single-threaded. What field from the change event can
the index writer use to reject an older change that arrives late?

## data-intensive-BR-03-derived-data-what-breaks-q02

```yaml
id: data-intensive-BR-03-derived-data-what-breaks-q02
format: what-breaks
difficulty: 4
tags: [retention, rebuilds, incremental-snapshots]
source: https://debezium.io/documentation/reference/stable/connectors/postgresql.html
last-verified: 2026-09-26
status: verified
```

### Stem

A search index is fed from a Debezium topic with 7-day retention. A mapping bug has
corrupted documents written over the last 30 days. The team plans to reset the
consumer to offset 0 and rebuild. What breaks?

### Scenario

```text
topic retention.ms = 604800000 (7 days), cleanup.policy = delete
bad documents: written over the last 30 days
```

### Options

- A) The rebuild works, because Kafka keeps any record that a consumer
  group has not yet read, whatever the topic's retention is set to
- B) The rebuild duplicates every document, because re-reading offset 0
  makes Debezium emit each change again with a new event id
- C) The rebuild is blocked, because Kafka forbids resetting a consumer
  group to an offset that lies before the group's committed offset
- D) Only 7 days of changes remain, so older rows never come back; an
  incremental snapshot of the table must re-emit them

### Answer

D

### Why

With time-based retention, "old log data is discarded after a fixed period of time";
the log is no longer a complete source of truth. Debezium can re-read the table
itself: "You specify the tables to capture by sending an execute-snapshot message to
the signaling table," with type `incremental`, which interleaves snapshot chunks with
streaming changes. A compacted topic keyed by row keeps the latest value of every row
indefinitely, so a rebuild can start at offset 0; the cost is storage for every live
key and giving up the full change history.

### Why not

- A) Retention deletes by age regardless of consumers.
- B) Reading old offsets does not make the source connector emit anything.
- C) Offsets can be reset to any retained position.

### Probe

What would you change about the topic so the next rebuild needs no snapshot, and what
does that cost?

## data-intensive-BR-03-derived-data-what-breaks-q03

```yaml
id: data-intensive-BR-03-derived-data-what-breaks-q03
format: debug-snippet
difficulty: 4
tags: [idempotent-sinks, document-ids, replay]
source: https://www.elastic.co/guide/en/elasticsearch/reference/current/docs-index_.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A Flink job with exactly-once checkpoints writes each order to Elasticsearch. After
every restart, some orders appear twice in search results. Which change fixes it?

### Code

```python
def sink(order):
    requests.post(f"{ES}/orders/_doc/", json=order)     # no id in the URL
```

### Options

- A) Index with the order id as the document id (`PUT /orders/_doc/{order_id}`)
  so a replayed write overwrites the same document
- B) Increase the checkpoint interval, so that fewer records lie between the
  last checkpoint and a failure, and fewer are replayed after a restart
- C) Refresh the index after every write, so that each document is visible
  before the next one is sent and Elasticsearch can detect duplicates
- D) Use `POST /orders/_create/` so that Elasticsearch rejects a document it
  has already seen, based on the content of the document body

### Answer

A

### Why

The ES docs: "To automatically generate a document ID, use the POST /<target>/_doc/
request format." Each replayed record after restore gets a fresh id and becomes a new
document. Flink restores state and rewinds sources to the checkpoint, so records after
it are written again; a deterministic id turns the sink into an idempotent upsert. To stop an older replayed
version overwriting a newer one, send a version with each write (such as the source
LSN) and let the store reject lower versions, which Elasticsearch supports with
external versioning.

### Why not

- B) A longer interval replays more records, not fewer.
- C) Refreshing affects visibility, not identity.
- D) `_create` needs an id to compare; without one there is nothing to reject.

### Probe

Two different versions of order 77 are replayed out of order after a restore. How do
you stop the older version from overwriting the newer one?

## data-intensive-BR-03-derived-data-what-breaks-q04

```yaml
id: data-intensive-BR-03-derived-data-what-breaks-q04
format: what-breaks
difficulty: 5
tags: [deletion, tombstones, retention]
source: https://kafka.apache.org/43/design/design/
last-verified: 2026-09-26
status: verified
```

### Stem

A user asks to be erased. Their row is deleted in PostgreSQL; Debezium emits a delete
and a tombstone to the compacted `users` topic. The same pipeline also writes an
`activity` topic, keyed by event id with 1-year time retention, that embeds the
user's email. What breaks?

### Scenario

```text
users     (cleanup.policy=compact): delete + tombstone for user 42
activity  (cleanup.policy=delete, retention 365 days): 8,000 events with user 42's email
```

### Options

- A) Nothing: the tombstone for user 42 removes every record in the cluster
  that mentions user 42, in every topic, once compaction has run
- B) The `users` topic keeps user 42 forever, because a tombstone deletes
  only the records that were written after it with the same key
- C) The `users` topic forgets user 42 after compaction, but `activity` keeps
  the email for up to a year, since its records have other keys
- D) The `activity` topic drops user 42's events at once, because Kafka links
  records in different topics that were produced by the same connector

### Answer

C

### Why

The design doc: "A message with a key and a null payload will be treated as a delete
from the log... This delete marker will cause any prior message with that key to be
removed." That works per key, per compacted topic. Copies of personal data under
other keys, in time-retained topics, in derived indexes and in backups each need
their own deletion path. For immutable logs, a common answer is to encrypt personal
fields with a per-user key kept elsewhere and delete the key, which makes every copy
unreadable at once.

### Why not

- A) Tombstones act on one key in one topic.
- B) The tombstone removes prior records with its key.
- D) Kafka does not link records across topics.

### Probe

The activity log must stay immutable for audit. How can you make the email unreadable
without rewriting a year of events?

## data-intensive-BR-03-derived-data-what-breaks-q05

```yaml
id: data-intensive-BR-03-derived-data-what-breaks-q05
format: what-breaks
difficulty: 4
tags: [materialized-views, locking, postgresql]
source: https://www.postgresql.org/docs/17/sql-refreshmaterializedview.html
last-verified: 2026-09-26
status: verified
```

### Stem

A dashboard reads a PostgreSQL 17 materialized view of daily revenue, refreshed every
5 minutes with a plain `REFRESH MATERIALIZED VIEW`. The refresh now takes 90 seconds.
What breaks, and what does switching to `CONCURRENTLY` require?

### Scenario

```sql
REFRESH MATERIALIZED VIEW daily_rev;               -- every 5 minutes
REFRESH MATERIALIZED VIEW CONCURRENTLY daily_rev;  -- proposed
```

### Options

- A) Dashboard reads block during each refresh; `CONCURRENTLY` avoids that but
  needs a unique index on the view and costs more when many rows change
- B) The dashboard serves wrong totals during the refresh, because readers
  see a half-replaced view; `CONCURRENTLY` needs no other change to fix it
- C) Nothing breaks, because a refresh builds the new contents in a temporary
  table and swaps it in at the end, so readers never wait on it at all
- D) The refresh fails once it exceeds 60 seconds, because materialized views
  have a fixed refresh timeout; `CONCURRENTLY` removes that timeout limit

### Answer

A

### Why

The docs: without `CONCURRENTLY`, a refresh "could block other connections which are
trying to read from the materialized view," and the option "is only allowed if there
is at least one UNIQUE index on the materialized view." In a test, the concurrent
refresh first failed with `cannot refresh materialized view "public.daily_rev"
concurrently` and succeeded after `CREATE UNIQUE INDEX ON daily_rev (ts)`. The docs add
that the plain form "will tend to use fewer resources and complete more quickly." Any full refresh recomputes all history; an incremental view
instead applies each change as it happens, for example from a change stream or
triggers, so work tracks the write rate, not the table size.

### Why not

- B) Readers wait; they never see a half-replaced view.
- C) The plain refresh locks out readers.
- D) There is no built-in refresh timeout.

### Probe

Refresh now runs every minute and still recomputes all of history. How would you make
the derived view incremental?

### Verified-output

```text
ERROR:  cannot refresh materialized view "public.daily_rev" concurrently
HINT:  Create a unique index with no WHERE clause on one or more columns of the materialized view.
REFRESH MATERIALIZED VIEW
```

docker postgres:17 (PostgreSQL 17.11), before and after `CREATE UNIQUE INDEX`

## data-intensive-BR-03-derived-data-what-breaks-q06

```yaml
id: data-intensive-BR-03-derived-data-what-breaks-q06
format: what-breaks
difficulty: 4
tags: [read-your-writes, derived-views, replication-lag]
source: https://debezium.io/documentation/reference/stable/connectors/postgresql.html
last-verified: 2026-09-26
status: verified
```

### Stem

A profile page writes to PostgreSQL and then redirects to a search-backed profile view
fed by Debezium. After editing their bio, users often see the old one. Support calls
it data loss. What is happening?

### Scenario

```text
POST /profile  -> UPDATE users SET bio = ... ; COMMIT      (t = 0 ms)
GET  /profile  -> search index query                         (t = 40 ms)
index updated by CDC consumer                                (t = ~900 ms)
```

### Options

- A) The update was lost, because Debezium only captures a row change once
  the row has been updated a second time by a later transaction
- B) The search index rejects updates that arrive within a second of the
  previous one, to protect itself from write storms on a single document
- C) PostgreSQL returned from `COMMIT` before the row was durable, so the
  CDC consumer did not see the change until the next WAL flush happened
- D) The derived view lags the database; the read beat the change through the
  pipeline, a read-your-writes violation, not a loss

### Answer

D

### Why

A derived view is updated asynchronously. The Debezium docs: "By comparing the value
for payload.source.ts_ms with the value for payload.ts_ms, you can determine the lag
between the source database update and Debezium," and consumers add their own lag.
The write is safe in the system of record; the read was sent to a copy that had not
caught up. Two fixes: read the editing user's own profile from the database for a
short window after a write, or return the write's position and have the page wait
until the index has applied it.

### Why not

- A) Every committed change is captured.
- B) Search indexes accept rapid updates to one document.
- C) `COMMIT` returns after the WAL is flushed by default.

### Probe

Name two ways to give the editing user their own write back without making every
reader wait for the pipeline.

## data-intensive-BR-03-derived-data-what-breaks-q07

```yaml
id: data-intensive-BR-03-derived-data-what-breaks-q07
format: order-steps
difficulty: 4
tags: [reprocessing, blue-green, derived-views]
source: https://martinfowler.com/eaaDev/EventSourcing.html
last-verified: 2026-09-26
status: verified
```

### Stem

A derived search index needs new tokenization for all documents, and the source log is
fully retained. Order a rebuild that never serves a half-built index.

### Steps

- A) Point the read alias at the new index
- B) Start a second consumer from the beginning of the log, writing a new index
- C) Wait until the new consumer's lag is near zero
- D) Compare sample queries between the old and new indexes
- E) Stop the old consumer and delete the old index

### Answer

B, C, D, A, E

### Why

Fowler's "Complete Rebuild: We can discard the application state completely and
rebuild it by re-running the events from the event log on an empty application."
Running it beside the old view keeps reads served, and switching an alias makes the
cutover atomic and reversible until the old index is gone. The new consumer reads the
same log as the old one, so writes that arrive during the rebuild are simply further
along in the log and are applied before its lag reaches zero.

### Probe

The rebuild takes two days, and writes keep arriving. Why does the new index still
end up complete when you switch?

## data-intensive-BR-03-derived-data-what-breaks-q08

```yaml
id: data-intensive-BR-03-derived-data-what-breaks-q08
format: mcq
difficulty: 4
tags: [idempotent-sinks, transactional-sinks, latency]
source: https://nightlies.apache.org/flink/flink-docs-release-2.3/docs/connectors/datastream/kafka/
last-verified: 2026-09-26
status: verified
```

### Stem

A fraud-alert stream must reach analysts within 2 seconds, and alerts are keyed by
transaction id. You chose an idempotent upsert sink over Flink's transactional
`EXACTLY_ONCE` Kafka sink with 1-minute checkpoints. Which argument best defends it?

### Options

- A) Idempotent sinks never receive replayed records, because Flink skips
  records it has already sent when the sink is marked as idempotent
- B) A transactional sink shows output only at each checkpoint, a minute
  late; keyed upserts show alerts at once, replays overwrite
- C) Transactional sinks lose records on every restart, because Kafka aborts
  open transactions whenever a producer's connection to it is closed
- D) Idempotent sinks are the only kind that Flink allows with checkpoints
  shorter than one minute, which the 2-second target requires

### Answer

B

### Why

The connector docs: `EXACTLY_ONCE` "delays record visibility effectively until a
checkpoint is written." With a natural key, a replayed alert rewrites the same
record, so the end result is the same as exactly-once while latency stays low. A push
notification is a side effect with no key to overwrite; it needs its own dedup, such as
recording sent transaction ids before sending.

### Why not

- A) Records after the checkpoint are replayed to every sink.
- C) Open transactions are aborted, but committed checkpoints are not lost.
- D) Checkpoint intervals are independent of sink type.

### Probe

Analysts also get a push notification per alert. Does the idempotent upsert protect
that too? What would?

## data-intensive-BR-03-derived-data-what-breaks-q09

```yaml
id: data-intensive-BR-03-derived-data-what-breaks-q09
format: what-breaks
difficulty: 5
tags: [replay, upserts, regressions]
source: https://nightlies.apache.org/flink/flink-docs-release-2.3/docs/concepts/stateful-stream-processing/
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

To fix a bug, a Flink job keeping per-account balances in an upsert-keyed table is
restored from a savepoint taken 6 hours ago. Dashboards read the table directly. What
do users see during the first minutes after the restore?

### Scenario

```text
savepoint: 6 h old (offsets + state)
sink: UPSERT account_balance(account_id, balance)
job catches up at ~20x real time
```

### Options

- A) Nothing unusual, because upserts are idempotent, so rewriting the same
  keys can only ever leave each row at its most recent value
- B) The table is emptied first, because a restore truncates every sink the
  job writes to before it replays the records from the savepoint
- C) The job refuses to restore, because upsert sinks cannot accept writes for
  keys whose stored values are newer than the savepoint's own state
- D) Balances jump back to 6-hour-old values and then move forward again as
  the replay catches up, so readers see time travel

### Answer

D

### Why

Recovery gives each operator its saved state and sets sources "to start reading the
stream from position Sk." The replay re-emits old intermediate balances, and an upsert
overwrites the newer row with them until catch-up. Idempotence guarantees the end
state, not monotonic intermediate states. Replaying into a new table and switching
readers when it has caught up keeps the dashboard on current values.

### Why not

- A) Idempotence repeats writes safely; it does not stop older writes landing late.
- B) Flink does not truncate external sinks.
- C) The sink has no notion of which value is newer unless you add one.

### Probe

How would you let readers keep seeing current balances during a long replay?

## data-intensive-BR-03-derived-data-what-breaks-q10

```yaml
id: data-intensive-BR-03-derived-data-what-breaks-q10
format: mcq
difficulty: 4
tags: [cdc, dual-writes, ordering]
source: https://debezium.io/documentation/reference/stable/connectors/postgresql.html
last-verified: 2026-09-26
status: verified
```

### Stem

A service updates PostgreSQL and then, in application code, updates a cache and a
search index. You propose feeding both from Debezium instead. Which argument best
defends it against "our code already does it"?

### Options

- A) Debezium writes to the cache and index inside the database transaction,
  so all three stores commit or roll back together as one unit
- B) Debezium is faster than application code, because it reads changes from
  memory before PostgreSQL has written them to the write-ahead log
- C) Every consumer applies the same committed changes in the database's
  order, so concurrent writers cannot split the cache from the index
- D) Debezium removes the need for a cache, because consumers can read the
  change stream directly instead of querying a separate store

### Answer

C

### Why

With two independent writes per request, two concurrent requests can reach the cache
and the index in different orders, and a crash between writes leaves them apart. CDC
derives both from the committed log; each event's `source` field lets consumers
"compare this event with other events, with regard to the origin of the events, the
order in which the events occurred, and whether events were part of the same
transaction." Reads that tolerate a second of staleness (listings, search) use the
derived stores; reads that decide something (balances, the user's own edit) go to
the database.

### Why not

- A) Consumers apply changes after commit, asynchronously.
- B) Logical decoding reads committed WAL, not memory.
- D) The derived stores still serve reads; CDC only feeds them.

### Probe

The cache now lags by a second. Which reads can accept that, and what do you do for
the ones that cannot?
