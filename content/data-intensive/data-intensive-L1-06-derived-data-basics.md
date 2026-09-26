---
lesson: data-intensive-L1-06-derived-data-basics
title: Systems of record, batch & streams
skill: data-intensive
track: derived-data
level: L1
status: verified
version-pin: "DDIA 2nd ed. (O'Reilly, March 2026)"
question-count: 12
updated: 2026-09-26
---

## data-intensive-L1-06-derived-data-basics-q01

```yaml
id: data-intensive-L1-06-derived-data-basics-q01
format: mcq
difficulty: 1
tags: [system-of-record, derived-data, materialized-views]
source: https://martin.kleppmann.com/2015/03/04/turning-the-database-inside-out.html
last-verified: 2026-09-26
status: verified
```

### Stem

An orders database feeds a search index and a cache. What makes the search
index "derived data" rather than a system of record?

### Options

- A) It holds fewer fields than the database does, and any store that keeps a
  subset of another store's columns counts as derived from that store
- B) It is computed from the orders data by a transformation, so if it is
  lost or wrong it can be rebuilt by processing that source data again
- C) It is updated asynchronously, and any store that lags behind the primary
  database is by definition derived from the primary database
- D) It serves only reads, and any store that the application does not write
  to directly is derived data, whatever its contents may be

### Answer

B

### Why

Derived data is the output of a transformation over some other data, like an
index, cache or materialized view, so it can be recreated from its source.
Kleppmann's "inside-out" design makes this explicit: views are "precomputed"
from the log and can be rebuilt by replaying it. The system of record is the
version you cannot rebuild from anything else.

### Why not

- A) A store holding all columns can still be derived; being a subset is
  neither necessary nor sufficient.
- C) Lag is common for derived data but not the definition; a synchronous
  index is still derived.
- D) A read-only replica of the database is a copy of the record, and some
  derived stores accept direct writes.

## data-intensive-L1-06-derived-data-basics-q02

```yaml
id: data-intensive-L1-06-derived-data-basics-q02
format: what-breaks
difficulty: 2
tags: [mapreduce, fault-tolerance, re-execution]
source: https://static.googleusercontent.com/media/research.google.com/en//archive/mapreduce-osdi04.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

In the original Google MapReduce, worker W finished map tasks M1–M3 and reduce
task R1, then went down. What does the master re-run?

### Scenario

Map output is written to W's local disk; reduce output is written to the
global file system.

### Options

- A) Nothing already finished: completed tasks are final, and only the tasks
  that were still running on W are handed to other workers
- B) Everything W ever ran, since the master cannot trust any output written
  by a worker that later failed, whichever disk it was stored on
- C) Only R1, since reduce output is the job's final result, and the map
  output can be read back from W's disk once the machine returns
- D) M1–M3, whose output sat on W's now-unreachable disk; R1 is kept because
  its output already lives in the global file system

### Answer

D

### Why

The paper: "Completed map tasks are re-executed on a failure because their
output is stored on the local disk(s) of the failed machine and is therefore
inaccessible. Completed reduce tasks do not need to be re-executed since their
output is stored in a global file system." Recovery is just re-running tasks
over immutable input.

### Why not

- A) Finished map output is useless if nobody can read it; in-progress tasks
  are re-run too, but they are not the only ones.
- B) Output in the replicated global file system survives the worker, so
  there is nothing to distrust.
- C) The master does not wait for a failed machine to return; it
  reschedules the map tasks elsewhere.

## data-intensive-L1-06-derived-data-basics-q03

```yaml
id: data-intensive-L1-06-derived-data-basics-q03
format: mcq
difficulty: 2
tags: [batch-processing, determinism, immutable-input]
source: https://static.googleusercontent.com/media/research.google.com/en//archive/mapreduce-osdi04.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

Why does re-running failed tasks give a MapReduce job the same output as a run
with no failures at all?

### Options

- A) The inputs are not modified and the map and reduce functions are
  deterministic, so a re-run task reproduces the exact same output
- B) Each task writes its output inside a distributed transaction, so a
  failed task's partial writes are rolled back before the task re-runs
- C) The master keeps a checkpoint of every task's memory state and resumes
  a failed task from the point where it stopped, not from its start
- D) Tasks are run on three workers at once and the majority output is kept,
  so a single failed worker does not change what the job produces

### Answer

A

### Why

The paper: "When the user-supplied map and reduce operators are deterministic
functions of their input values, our distributed implementation produces the
same output as would have been produced by a non-faulting sequential execution
of the entire program." Immutable input plus deterministic code is what makes
"just run it again" a correct recovery strategy for batch jobs.

### Why not

- B) MapReduce does not use distributed transactions; it relies on atomic
  renames of task output.
- C) There is no memory checkpointing; failed tasks restart from scratch.
- D) Backup copies are launched only for stragglers near the end of a job,
  and the first to finish wins; there is no majority vote.

## data-intensive-L1-06-derived-data-basics-q04

```yaml
id: data-intensive-L1-06-derived-data-basics-q04
format: what-breaks
difficulty: 2
tags: [determinism, re-execution, sampling]
source: https://static.googleusercontent.com/media/research.google.com/en//archive/mapreduce-osdi04.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

A map function keeps each input record with probability 1% using an unseeded
random number generator. Some map tasks get re-run after worker failures. What
breaks?

### Scenario

Downstream, a report joins the sampled output with a second job that sampled
the same input using the same code.

### Options

- A) The job fails, because the framework checks that a re-run task produces
  byte-identical output and aborts the job whenever it does not
- B) Nothing: a random 1% sample stays a valid random 1% sample, whichever
  rows a re-run of the task happens to pick up this time
- C) A re-run task samples different rows than the lost attempt did, so the
  output no longer matches what a single failure-free run would give
- D) The re-run task's rows are added to those of the failed attempt, so the
  final output carries roughly a 2% sample for those input splits

### Answer

C

### Why

The equivalence to a sequential run holds only for deterministic operators;
the paper gives "weaker but still reasonable semantics" for nondeterministic
ones. Each re-run draws new random numbers, so the output depends on which
tasks happened to fail, and two jobs meant to agree no longer do. Seeding from
the record makes the function deterministic again.

### Why not

- A) The framework does not compare outputs across attempts; the divergence
  is silent.
- B) Each sample may be statistically fine alone; what breaks is
  reproducibility and agreement between runs.
- D) Output from the failed attempt is discarded; only one attempt's output
  is committed.

## data-intensive-L1-06-derived-data-basics-q05

```yaml
id: data-intensive-L1-06-derived-data-basics-q05
format: mcq
difficulty: 1
tags: [kafka, consumer-offset, log-based-broker]
source: https://kafka.apache.org/43/design/design/
last-verified: 2026-09-26
status: verified
```

### Stem

In Apache Kafka 4.3, what state does the broker need to track how far a
consumer has read within one partition?

### Options

- A) A per-message acknowledgement flag, which is set once the consumer has
  confirmed that it processed that particular message in full
- B) A copy of each message on a per-consumer queue, from which a message is
  removed once that consumer's acknowledgement for it arrives
- C) A lease on each message it hands out, which expires and returns the
  message to the queue if the consumer does not confirm in time
- D) A single integer: the offset of the next message to consume, which the
  consumer can also rewind to re-read older messages

### Answer

D

### Why

Kafka's design docs: "the position of a consumer in each partition is just a
single integer, the offset of the next message to consume." Because the log
is ordered and messages are not deleted on consumption, progress is one number,
and rewinding it re-reads history.

### Why not

- A) Per-message acknowledgement state is how traditional brokers work, and it
  is what Kafka avoids.
- B) Per-consumer queues that delete on acknowledgement describe AMQP-style
  brokers.
- C) Visibility-timeout leases are an SQS-style mechanism, not how a Kafka
  partition tracks progress.

## data-intensive-L1-06-derived-data-basics-q06

```yaml
id: data-intensive-L1-06-derived-data-basics-q06
format: what-breaks
difficulty: 2
tags: [replay, retention, rebuild-views]
source: https://kafka.apache.org/43/design/design/
last-verified: 2026-09-26
status: verified
```

### Stem

A team replaces Kafka (7-day retention) with a broker that deletes each message
once it is acknowledged. A week later, a consumer bug is found that wrote wrong
values into a derived cache for two days. What breaks?

### Scenario

The cache is derived purely from the message stream; the bug is fixed and
deployed.

### Options

- A) The fixed consumer re-reads the messages, but only those from the
  last day are still there, so one day of the cache stays wrong
- B) The fix cannot be replayed over the affected messages: they were deleted
  when acknowledged, so the cache has to be rebuilt some other way
- C) Nothing: the new broker keeps acknowledged messages in a dead-letter
  queue, from which the fixed consumer can re-read those two days
- D) The fixed consumer re-reads the two days but applies them out of order,
  since delete-on-ack brokers do not keep a message's position

### Answer

B

### Why

Kafka keeps messages for a retention period instead of "attempting to delete
messages as soon as they are consumed," and "a consumer can deliberately rewind
back to an old offset and re-consume data." That replay is how a fixed consumer
rebuilds a derived view. A delete-on-ack broker trades it away.

### Why not

- A) Assumes partial retention; a delete-on-ack broker keeps nothing once
  messages are acknowledged.
- C) Dead-letter queues hold messages that failed processing, not ones that
  were acknowledged successfully.
- D) There is nothing left to re-read, in any order.

## data-intensive-L1-06-derived-data-basics-q07

```yaml
id: data-intensive-L1-06-derived-data-basics-q07
format: mcq
difficulty: 2
tags: [log-compaction, kafka, state-rebuild]
source: https://kafka.apache.org/43/design/design/
last-verified: 2026-09-26
status: verified
```

### Stem

A Kafka 4.3 topic carries every change to a `customers` table, keyed by
customer id, with log compaction on. What does compaction let a brand-new
consumer do?

### Options

- A) Read every change ever made to each customer, since compaction merges
  them into one message that holds the customer's full history
- B) Skip straight to the latest offset, since compaction moves the newest
  message for each key to the end of the partition as it runs
- C) Rebuild the current state of every customer by reading from the start,
  since at least the latest value for each key is kept
- D) Receive changes in key order, since compaction sorts each partition by
  key so that a consumer can load the table as a sorted run

### Answer

C

### Why

Kafka "will always retain at least the last known value for each message key
within the log of data for a single topic partition." Old values for a key are
removed, so the topic stays bounded by the number of keys while still holding a
full snapshot of current state, which is the basis for building derived views
from CDC topics.

### Why not

- A) Compaction discards older values; it does not merge history.
- B) "Compaction will never re-order messages, just remove some."
- D) Order is preserved and offsets never change; nothing is sorted by key.

## data-intensive-L1-06-derived-data-basics-q08

```yaml
id: data-intensive-L1-06-derived-data-basics-q08
format: predict-output
difficulty: 2
tags: [log-compaction, tombstones, kafka]
source: https://kafka.apache.org/43/design/design/
last-verified: 2026-09-26
status: verified
```

### Stem

A compacted Kafka 4.3 partition held these records. After compaction runs and
`delete.retention.ms` has elapsed for the tombstone, which records remain, in
order?

### Code

```text
offset  key  value
0       k1   a
1       k2   b
2       k1   c
3       k2   null    (tombstone)
4       k3   d
```

### Answer

`k1=c` (offset 2), then `k3=d` (offset 4)

### Why

Compaction keeps the latest value per key, so `k1=a` goes. The null value at
offset 3 is a delete marker for `k2`; it removes `k2=b` and is itself dropped
once `delete.retention.ms` (24 hours by default) has passed. Survivors keep
their original offsets and order.

## data-intensive-L1-06-derived-data-basics-q09

```yaml
id: data-intensive-L1-06-derived-data-basics-q09
format: what-breaks
difficulty: 2
tags: [event-time, processing-time, windows]
source: https://nightlies.apache.org/flink/flink-docs-stable/docs/concepts/time/
last-verified: 2026-09-26
status: verified
```

### Stem

A dashboard counts checkouts per minute using processing time. The stream job
is down for 10 minutes, then restarts and works through the backlog in about
30 seconds. What does the chart show?

### Scenario

Checkouts happened at a steady rate throughout. Each event carries the time it
occurred on the device.

### Options

- A) Ten empty minutes followed by one huge spike, although checkouts ran at
  a steady rate during the whole outage
- B) The correct steady rate, since the job reads each event's own timestamp
  when it assigns the event to a one-minute window
- C) A steady rate with a ten-minute gap, since the backlog is dropped when
  a job restarts while it counts by processing time
- D) The correct steady rate, but shifted ten minutes later, since every
  window is offset by the length of the outage

### Answer

A

### Why

Flink's docs: "Processing time refers to the system time of the machine that
is executing the respective operation." Backlogged events are all processed
within the same minute after the restart, so they all land in that window.
Using event time ("the time that each individual event occurred on its
producing device") would put them back where they happened.

### Why not

- B) That describes event-time windowing, not processing time.
- C) The backlog is not dropped; it is counted, just in the wrong window.
- D) Processing-time windows are not shifted per event; everything processed
  in one minute lands in that minute.

## data-intensive-L1-06-derived-data-basics-q10

```yaml
id: data-intensive-L1-06-derived-data-basics-q10
format: fill-blank
difficulty: 2
tags: [watermarks, event-time, late-events]
source: https://nightlies.apache.org/flink/flink-docs-stable/docs/concepts/time/
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the definition of a watermark from the Apache Flink 2.3 docs.

### Code

```text
Watermark(t) declares that event time has reached time t in that stream:
there should be no more elements with a timestamp t' ____ t
```

### Answer

`<=` (accepted: `≤`, "less than or equal to")

### Why

A watermark is the stream's promise that earlier event times are done, which is
what lets an event-time window close and emit a result. An element that arrives
anyway, with a timestamp at or before the watermark, is "late" and needs an
explicit policy such as allowed lateness.

## data-intensive-L1-06-derived-data-basics-q11

```yaml
id: data-intensive-L1-06-derived-data-basics-q11
format: order-steps
difficulty: 2
tags: [cdc, debezium, snapshot]
source: https://debezium.io/documentation/reference/stable/connectors/postgresql.html
last-verified: 2026-09-26
status: verified
```

### Stem

A Debezium PostgreSQL connector feeds a search index from a table that already
holds data. Order what happens.

### Steps

- A) The index consumer applies each change event to the search index
- B) The connector streams changes from the WAL position it read when the
  snapshot began
- C) The connector connects to the database for the first time
- D) The connector takes a consistent snapshot of the existing rows, emitting
  `r` (read) events

### Answer

C, D, B, A

### Why

Debezium's docs: on first connection it opens the snapshot transaction,
"reads the current position in the server's transaction log," and emits a
READ event for each existing row; afterwards it "continues streaming from the
position that it read in Step 2. This ensures that the connector does not miss
any updates." The position is fixed before the scan, so nothing falls between
the two phases.

## data-intensive-L1-06-derived-data-basics-q12

```yaml
id: data-intensive-L1-06-derived-data-basics-q12
format: mcq
difficulty: 2
tags: [log-ordering, derived-views, consistency]
source: https://martin.kleppmann.com/2015/03/04/turning-the-database-inside-out.html
last-verified: 2026-09-26
status: verified
```

### Stem

In the "database inside-out" design, a cache and a search index are both built
by consuming one ordered log of writes. What property keeps them consistent
with each other?

### Options

- A) Each view locks the rows it is about to change in the source database, so
  no two views can ever apply the same write at the same moment
- B) Both views are updated inside one distributed transaction per write, so
  either every view applies that write or none of them does
- C) Each view pulls a fresh copy of the source table at regular intervals,
  so any drift between them is corrected at the next refresh
- D) The log fixes one order for all writes, so every view derived from it
  applies the same changes in the same order and converges

### Answer

D

### Why

Kleppmann: "the log defines the order in which writes are applied, so all the
views that are based on the same log apply the changes in the same order."
Views may lag by different amounts, but they cannot disagree about the result,
unlike an application that writes to each store separately.

### Why not

- A) The views do not coordinate through locks; ordering comes from the log.
- B) No distributed transaction is involved; that is the approach this
  design replaces.
- C) Periodic full reloads are a batch fallback, not what keeps log-derived
  views consistent.
