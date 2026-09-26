---
lesson: data-intensive-L3-07-event-sourcing-cdc
title: Event sourcing & change data capture
skill: data-intensive
track: derived-data
level: L3
status: verified
version-pin: "DDIA 2nd ed. (O'Reilly, March 2026)"
question-count: 12
updated: 2026-09-26
---

## data-intensive-L3-07-event-sourcing-cdc-q01

```yaml
id: data-intensive-L3-07-event-sourcing-cdc-q01
format: mcq
difficulty: 3
tags: [event-sourcing, cdc, events]
source: https://martinfowler.com/eaaDev/EventSourcing.html
last-verified: 2026-09-26
status: verified
```

### Stem

Team A captures row changes from PostgreSQL's log with Debezium. Team B's app writes
events such as `ShipArrived(port=SFO)` and derives its tables from them. Both call it
"an event log." What is the real difference?

### Options

- A) Team A's log can be replayed to rebuild state and team B's cannot,
  because application events carry no before and after images of rows
- B) Team B's log is ordered and team A's is not, because a database's
  write-ahead log records changes in the order its pages were flushed
- C) Team B's events record what happened in domain terms and are the
  record itself; team A's log is a derived stream of row-level diffs
- D) Team A's log keeps every change for good and team B's is compacted,
  because event stores keep only the latest event for each entity key

### Answer

C

### Why

Fowler: event sourcing ensures "every change to the state of an application is
captured in an event object, and that these event objects are themselves stored in
the sequence they were applied," so the events are the source of truth. CDC reads
changes out of a database that remains the system of record; its events are
mutable-state diffs (`op`, `before`, `after`) rather than domain intent.

### Why not

- A) Event-sourced state is rebuilt by replaying events: Fowler's "Complete
  Rebuild."
- B) Both logs are ordered; the WAL is ordered by commit, not by page flushes.
- D) Event stores keep the full history; compaction is a CDC-topic option.

## data-intensive-L3-07-event-sourcing-cdc-q02

```yaml
id: data-intensive-L3-07-event-sourcing-cdc-q02
format: predict-output
difficulty: 2
tags: [temporal-query, replay, event-sourcing]
source: https://martinfowler.com/eaaDev/EventSourcing.html
last-verified: 2026-09-26
status: verified
```

### Stem

An account's state is derived by folding its events. The first call answers "what
was the balance after the third event?" What does this print?

### Code

```python
events = [("opened", 0), ("deposited", 100), ("withdrew", 30), ("deposited", 5)]

def balance(events):
    total = 0
    for kind, amount in events:
        if kind == "deposited": total += amount
        elif kind == "withdrew": total -= amount
    return total

print(balance(events[:3]), balance(events))
```

### Answer

`70 75`

### Why

Replaying a prefix of the log gives the state at that point: Fowler's "Temporal Query:
We can determine the application state at any point in time... by starting with a
blank state and rerunning the events up to a particular time or event." A table that
stores only the current balance cannot answer the first question.

### Verified-output

```text
70 75
```

docker python:3.12-slim (Python 3.12.14)

## data-intensive-L3-07-event-sourcing-cdc-q03

```yaml
id: data-intensive-L3-07-event-sourcing-cdc-q03
format: debug-snippet
difficulty: 3
tags: [replay, side-effects, gateways]
source: https://martinfowler.com/eaaDev/EventSourcing.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

After a projection bug is fixed, the team rebuilds read models by replaying 2 years
of `OrderShipped` events. Customers start receiving old "your order has shipped"
emails. Which change fixes it?

### Code

```python
def on_order_shipped(event, read_model, mailer):
    read_model.mark_shipped(event.order_id, event.at)
    mailer.send(event.customer, "Your order has shipped")

for event in event_store.read_all():          # rebuild
    on_order_shipped(event, read_model, mailer)
```

### Options

- A) Route external calls through a gateway that knows when the processor is
  replaying and suppresses the send, without changing the domain code
- B) Sort the events by customer before replaying them, so that each person
  gets one email for all of their past orders instead of one per order
- C) Delete the old events after the rebuild finishes, so that no later
  replay can ever send those emails to the same customers a second time
- D) Replay the events in parallel with many workers, so that the rebuild
  finishes before the mail provider can deliver any of the queued emails

### Answer

A

### Why

Fowler: if replayed events "cause update messages to be sent to external systems,
then things will go wrong because those external systems don't know the difference
between real processing and replays... you'll need to wrap any external systems
with a Gateway," which checks "whether it's in replay mode before passing the
external call off to the outside world."

### Why not

- B) Fewer emails is still wrong; nothing should be sent on replay.
- C) Deleting events destroys the record that makes rebuilds possible.
- D) Speed does not stop the provider from delivering what was sent.

## data-intensive-L3-07-event-sourcing-cdc-q04

```yaml
id: data-intensive-L3-07-event-sourcing-cdc-q04
format: mcq
difficulty: 4
tags: [external-queries, determinism, replay]
source: https://martinfowler.com/eaaDev/EventSourcing.html
last-verified: 2026-09-26
status: verified
```

### Stem

An event handler converts each invoice to euros by calling a live exchange-rate API.
The team replays December's events on December 20. The rebuilt totals differ from the
originals. What would make the replay reproduce them?

### Options

- A) Replay the events in the same order as the originals, because the
  handler's result depends only on the order in which it sees the events
- B) Run the replay on the same server as the original processing, so that
  the exchange-rate API returns the same cached answers as it did before
- C) Replay faster, so that less time passes between the events and their
  replay, and the rates move less between the two runs of the handler
- D) Store the rate used in the event, or query rates as of the event's
  date, so that the handler gets the same input on every replay

### Answer

D

### Why

Fowler: "If I ask for an exchange rate on December 5th and replay that event on
December 20th, I will need the exchange rate on Dec 5 not the later one." Either the
external system answers for a past date, or the answer is recorded when first
obtained, so the handler is a deterministic function of the log.

### Why not

- A) Order is preserved already; the input from outside is what changed.
- B) Caches are not a record; the API answers with today's rate.
- C) Any delay still changes the rate; only recording it removes the dependency.

## data-intensive-L3-07-event-sourcing-cdc-q05

```yaml
id: data-intensive-L3-07-event-sourcing-cdc-q05
format: mcq
difficulty: 3
tags: [event-design, reversal, deltas]
source: https://martinfowler.com/eaaDev/EventSourcing.html
last-verified: 2026-09-26
status: verified
```

### Stem

A wrong event must be reversed without replaying the whole log. Which event shape
makes that possible on its own?

### Options

- A) An absolute event such as "set Martin's balance to $110", because it
  records the final value, and the final value is all a reversal needs
- B) A difference such as "add $10 to Martin's account", because the
  inverse ("subtract $10") follows from the event alone
- C) Either shape equally well, because the event store keeps a snapshot
  before each event, which a reversal simply restores to the account
- D) Neither shape, because events are immutable, so a reversal can only be
  done by deleting the wrong event from the log and replaying the rest

### Answer

B

### Why

Fowler: "Reversal is the most straightforward when the event is cast in the form of a
difference. An example of this would be 'add $10 to Martin's account' as opposed to
'set Martin's account to $110'. In the former case I can reverse by just subtracting
$10, but in the latter case I don't have enough information to recreate the past
value."

### Why not

- A) The final value does not say what the value was before.
- C) Event stores do not snapshot before every event.
- D) A compensating event is appended; the wrong event is not deleted.

## data-intensive-L3-07-event-sourcing-cdc-q06

```yaml
id: data-intensive-L3-07-event-sourcing-cdc-q06
format: read-the-output
difficulty: 4
tags: [replica-identity, logical-decoding, before-images]
source: https://debezium.io/documentation/reference/stable/connectors/postgresql.html
last-verified: 2026-09-26
status: verified
```

### Stem

A CDC consumer must remove a deleted customer's email from a mailing-list service.
This is PostgreSQL 17's logical decoding output for the table, which has the default
replica identity. What does the consumer have to work with?

### Output

```text
 table public.customers: UPDATE: id[integer]:7 email[text]:'a@x.io' tier[text]:'silver'
 table public.customers: DELETE: id[integer]:7
```

### Options

- A) The full old row on both events, since PostgreSQL always logs the old
  row version for any table that has logical decoding switched on for it
- B) The email on the delete only, because PostgreSQL logs every column
  that has a unique index, and the email column has one here as well
- C) Only the primary key on the delete and no old values on the update, so
  a consumer that needs the old email must keep its own copy of the row
- D) Nothing usable, because test_decoding output hides old values that
  Debezium's own `pgoutput` plugin would show in its `before` field

### Answer

C

### Why

With the default replica identity, the delete carries only the key and the update
carries no old values. The Debezium docs: whether the `before` field "is available
is dependent on the REPLICA IDENTITY setting for each table." After `ALTER TABLE
customers REPLICA IDENTITY FULL`, the same run showed `old-key:` with every column
on updates and all columns on deletes.

### Why not

- A) Old row versions are logged only with `REPLICA IDENTITY FULL`.
- B) Replica identity DEFAULT uses the primary key; the output shows only `id`.
- D) The limit is what the WAL contains, which every output plugin shares.

### Verified-output

```text
 table public.customers: UPDATE: old-key: id[integer]:8 email[text]:'b@x.io' tier[text]:'gold' new-tuple: id[integer]:8 email[text]:'b@x.io' tier[text]:'silver'
 table public.customers: DELETE: id[integer]:8 email[text]:'b@x.io' tier[text]:'silver'
```

docker postgres:17 (PostgreSQL 17.11), `wal_level=logical`, `test_decoding`, after `REPLICA IDENTITY FULL`

## data-intensive-L3-07-event-sourcing-cdc-q07

```yaml
id: data-intensive-L3-07-event-sourcing-cdc-q07
format: cloze-config
difficulty: 3
tags: [replica-identity, postgresql, cdc]
source: https://debezium.io/documentation/reference/stable/connectors/postgresql.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill in the setting that makes PostgreSQL 17 log every column of the old row for
updates and deletes on `customers`, so CDC events carry a full `before` image.

### Config

```sql
ALTER TABLE customers REPLICA IDENTITY ____;
```

### Answer

`FULL`

### Why

`FULL` writes the whole old row to the WAL for each update and delete, which the run
confirmed with `old-key:` listing all columns. The cost is more WAL per change. The
Debezium docs also note that with the default identity, unchanged TOAST columns are
missing from update events and replaced by `__debezium_unavailable_value`.

### Verified-output

```text
 table public.customers: DELETE: id[integer]:8 email[text]:'b@x.io' tier[text]:'silver'
```

docker postgres:17 (PostgreSQL 17.11), `test_decoding`

## data-intensive-L3-07-event-sourcing-cdc-q08

```yaml
id: data-intensive-L3-07-event-sourcing-cdc-q08
format: what-breaks
difficulty: 3
tags: [tombstones, log-compaction, debezium]
source: https://debezium.io/documentation/reference/stable/connectors/postgresql.html
last-verified: 2026-09-26
status: verified
```

### Stem

A Debezium PostgreSQL connector feeds a compacted topic that new services read from
the start to build a customer cache. To cut message volume, someone sets
`tombstones.on.delete=false`. What breaks over time?

### Scenario

```properties
tombstones.on.delete=false
# topic cleanup.policy=compact
```

### Options

- A) Deleted customers never leave the topic: each key keeps its delete event
  as its latest value, as only a null value removes a key
- B) Delete events are dropped by compaction right away, so new services
  reading from the start never learn that those customers were deleted
- C) The connector stops at the first delete, since a compacted topic
  requires a tombstone after every delete event before it accepts writes
- D) Nothing changes, because compaction treats a delete event with `op: d`
  exactly as a tombstone and removes all earlier records for that key

### Answer

A

### Why

The docs: "for Kafka to remove all messages that have that same key, the message
value must be null," so the connector "follows a delete event with a special
tombstone event." Without it, the delete event is a normal value that compaction
keeps forever, so the topic keeps one record for every customer ever deleted.

### Why not

- B) Compaction keeps each key's latest non-null value, which is the delete event.
- C) Topics accept any value; the setting only controls the extra message.
- D) Kafka looks at the value being null, not at Debezium's `op` field.

## data-intensive-L3-07-event-sourcing-cdc-q09

```yaml
id: data-intensive-L3-07-event-sourcing-cdc-q09
format: what-breaks
difficulty: 4
tags: [heartbeats, wal-retention, debezium]
source: https://debezium.io/documentation/reference/stable/connectors/postgresql.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A Debezium connector captures only the rarely changed `plans` table in a busy
PostgreSQL database with heavy writes to other tables. The connector is healthy and
up to date, yet disk on the primary keeps filling with WAL. What is going on?

### Scenario

```text
captured table: public.plans (a few changes per day)
other tables: thousands of writes per second
heartbeat.interval.ms = 0 (default)
```

### Options

- A) The connector is lagging on `plans`, and the WAL for that table cannot
  be removed until its change events are written to Kafka
- B) Logical decoding writes a second copy of each change for the captured
  table, and those copies stay on disk until the next checkpoint runs
- C) The primary keeps WAL for any table in a publication, so adding more
  tables to the publication is the only way to have the WAL released
- D) The connector reads past other tables' WAL but rarely emits, so it
  never confirms a newer LSN; `heartbeat.interval.ms` fixes it

### Answer

D

### Why

The docs: with few relevant updates "the connector reads from the database
transaction log as usual but rarely emits change records to Kafka. This means that no
offset updates are committed to Kafka and the connector does not have an opportunity
to send the latest retrieved LSN to the database. The database retains WAL files that
contain events that have already been processed." Heartbeats give it that chance.

### Why not

- A) The scenario says the connector is up to date on its table.
- B) Decoding reads the existing WAL; it does not write copies.
- C) Retention follows the slot's confirmed LSN, not the publication.

## data-intensive-L3-07-event-sourcing-cdc-q10

```yaml
id: data-intensive-L3-07-event-sourcing-cdc-q10
format: mcq
difficulty: 3
tags: [outbox, message-keys, ordering]
source: https://debezium.io/documentation/reference/stable/transformations/outbox-event-router.html
last-verified: 2026-09-26
status: verified
```

### Stem

An outbox table feeds Kafka through Debezium's outbox event router with default
settings. `OrderCreated` and `OrderCancelled` for order 1 must be consumed in that
order. Which outbox column makes this hold?

### Options

- A) `aggregatetype`, because it chooses the topic, and events are ordered
  across the whole topic by the time they were written to the outbox table
- B) `aggregateid`, because the router uses it as the message key, so both
  events for order 1 land in one partition, which is ordered
- C) `id`, because the router uses the event id as the message key, which
  lets consumers put the events back in order by comparing the ids
- D) `type`, because the router puts all events with the same type on one
  partition, where they are kept in the order they were created in

### Answer

B

### Why

The docs: `aggregateid` "Contains the event key... The SMT uses this value as the key
in the emitted outbox message. This is important for maintaining correct order in
Kafka partitions." `aggregatetype` picks the topic, by default
`outbox.event.${routedByValue}`.

### Why not

- A) Kafka orders records within a partition, not across a topic.
- C) The `id` goes into a header for deduplication; it is a random UUID.
- D) Grouping by type would split one order's events across partitions.

## data-intensive-L3-07-event-sourcing-cdc-q11

```yaml
id: data-intensive-L3-07-event-sourcing-cdc-q11
format: debug-snippet
difficulty: 4
tags: [optimistic-concurrency, event-store, invariants]
source: https://docs.kurrent.io/clients/python/v1.0/appending-events.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

Two withdrawals of 80 from an account holding 100 arrive at once. Each loads the
events, validates, and appends. The balance ends at -60. Which change fixes it?

### Code

```python
store = {"acct-9": [("deposited", 100)]}

def balance(evts):
    return sum(a if k == "deposited" else -a for k, a in evts)

def withdraw(stream, amount):
    evts = list(store[stream])                  # load
    if balance(evts) < amount:                  # validate
        raise ValueError("insufficient funds")
    return lambda: store[stream].append(("withdrew", amount))   # append later

commit_a = withdraw("acct-9", 80)               # two requests, same moment
commit_b = withdraw("acct-9", 80)
commit_a(); commit_b()
print(balance(store["acct-9"]))
```

### Options

- A) Validate again after appending, and append a compensating deposit
  whenever the balance that results from the append is below zero
- B) Store the balance in each event, so that each request reads the
  running total from the latest event instead of adding up the stream
- C) Append with the stream version seen at load time, so the store rejects
  the second append and that request reloads and revalidates
- D) Give each request its own stream, so that the two withdrawals never
  write to the same stream and cannot interfere with each other

### Answer

C

### Why

The check and the append must refer to the same stream version. KurrentDB's
`append_to_stream` takes a `current_version`: "If the stream isn't in that state, a
WrongCurrentVersionError exception will be raised," which "can be used to implement
optimistic concurrency." The second request reloads, sees 20, and is refused.

### Why not

- A) The invariant is already broken and visible when the fix-up runs.
- B) Both requests still read the same latest event concurrently.
- D) Splitting the stream hides the conflict instead of detecting it.

### Verified-output

```text
-60
```

docker python:3.12-slim (Python 3.12.14)

## data-intensive-L3-07-event-sourcing-cdc-q12

```yaml
id: data-intensive-L3-07-event-sourcing-cdc-q12
format: order-steps
difficulty: 3
tags: [command-handling, event-sourcing, projections]
source: https://docs.kurrent.io/clients/python/v1.0/appending-events.html
last-verified: 2026-09-26
status: verified
```

### Stem

Order the handling of a `CancelOrder` command in an event-sourced service with
optimistic concurrency.

### Steps

- A) Append `OrderCancelled`, passing the version seen at load time
- B) Read the order's stream and note its current version
- C) Projections consume the new event and update the read models
- D) Fold the events into the order's current state
- E) Check the command against the state (for example, not already shipped)

### Answer

B, D, E, A, C

### Why

The command is validated against state folded from the stream; the event is the
recorded fact once the append with the expected version succeeds. KurrentDB: "When
retrieving a stream... note the current version number. When you save it back, you
can determine if somebody else has modified the record in the meantime." Read models
are derived afterwards, so they may lag the event log.
