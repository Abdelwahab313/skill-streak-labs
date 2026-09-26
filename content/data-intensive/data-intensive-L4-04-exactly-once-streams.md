---
lesson: data-intensive-L4-04-exactly-once-streams
title: Exactly-once in stream processing
skill: data-intensive
track: derived-data
level: L4
status: verified
version-pin: "DDIA 2nd ed. (O'Reilly, March 2026)"
question-count: 12
updated: 2026-09-26
---

## data-intensive-L4-04-exactly-once-streams-q01

```yaml
id: data-intensive-L4-04-exactly-once-streams-q01
format: mcq
difficulty: 4
tags: [exactly-once, checkpoints, state]
source: https://nightlies.apache.org/flink/flink-docs-release-2.3/docs/concepts/stateful-stream-processing/
last-verified: 2026-09-26
status: verified
```

### Stem

A Flink 2.3 job runs with exactly-once checkpointing and writes to a plain HTTP
webhook. After a crash, the receiver sees some calls twice. Is that a Flink bug?

### Options

- A) Yes, because exactly-once mode records every record that has been sent
  to an external system and skips it when the job replays after recovery
- B) No: exactly-once covers Flink's own state, restored with the source
  offsets; records replayed after the checkpoint call the webhook again
- C) Yes, because exactly-once mode buffers all external calls until the
  next checkpoint completes and then sends them once, which it failed to do
- D) No, because exactly-once mode applies only to jobs that read from
  Kafka, and a job whose output is a webhook always runs as at-least-once

### Answer

B

### Why

The docs: a job "can be resumed from a checkpoint while maintaining consistency
(exactly-once processing semantics) by restoring the state" and resetting sources to
the checkpointed offsets. Records after the checkpoint are processed again, so side
effects repeat unless the sink is transactional or idempotent. Exactly-once is about
effects on state, not the number of times code runs.

### Why not

- A) Flink keeps no log of external calls.
- C) Buffering until checkpoint is what a transactional sink does; a plain
  webhook call is not buffered.
- D) The state guarantee holds for any source that can be replayed.

## data-intensive-L4-04-exactly-once-streams-q02

```yaml
id: data-intensive-L4-04-exactly-once-streams-q02
format: order-steps
difficulty: 3
tags: [recovery, checkpoints, flink]
source: https://nightlies.apache.org/flink/flink-docs-release-2.3/docs/concepts/stateful-stream-processing/
last-verified: 2026-09-26
status: verified
```

### Stem

Order Flink's recovery after a task manager fails, for a job that reads Kafka.

### Steps

- A) Each operator receives the state stored in checkpoint k
- B) Flink selects the latest completed checkpoint k
- C) Processing resumes and records after the checkpoint are handled again
- D) Flink redeploys the entire dataflow
- E) Kafka sources are set to fetch from the offsets stored in checkpoint k

### Answer

B, D, A, E, C

### Why

The docs: "Upon a failure, Flink selects the latest completed checkpoint k. The system
then re-deploys the entire distributed dataflow, and gives each operator the state
that was snapshotted as part of checkpoint k. The sources are set to start reading the
stream from position Sk. For example in Apache Kafka, that means telling the consumer
to start fetching from offset Sk."

## data-intensive-L4-04-exactly-once-streams-q03

```yaml
id: data-intensive-L4-04-exactly-once-streams-q03
format: mcq
difficulty: 4
tags: [barriers, alignment, checkpoints]
source: https://nightlies.apache.org/flink/flink-docs-release-2.3/docs/concepts/stateful-stream-processing/
last-verified: 2026-09-26
status: verified
```

### Stem

A Flink join operator has two inputs. Barrier n arrives on input 1 while input 2 is
still sending records from before its barrier n. What does an aligned checkpoint make
the operator do, and why?

### Options

- A) Take its snapshot at once and keep processing both inputs, since the
  barrier on input 1 already marks where the snapshot of its state begins
- B) Drop the records that input 2 sends until its barrier n arrives, since
  those records will be replayed from the source after the next restore
- C) Forward barrier n downstream at once and wait for input 2 only before
  it takes the snapshot, so the next operator can start its own snapshot
- D) Stop taking records from input 1 until barrier n arrives on input 2, so
  that snapshot n contains no record that belongs to snapshot n+1

### Answer

D

### Why

The docs: "As soon as the operator receives snapshot barrier n from an incoming stream,
it cannot process any further records from that stream until it has received the
barrier n from the other inputs as well. Otherwise, it would mix records that belong
to snapshot n and with records that belong to snapshot n+1." The buffered records are
processed after the snapshot.

### Why not

- A) That mixes records from after the barrier into snapshot n.
- B) Input 2's records before its barrier belong to snapshot n and must be kept.
- C) The barrier is emitted after alignment, together with the snapshot.

## data-intensive-L4-04-exactly-once-streams-q04

```yaml
id: data-intensive-L4-04-exactly-once-streams-q04
format: what-breaks
difficulty: 4
tags: [at-least-once, alignment, duplicates]
source: https://nightlies.apache.org/flink/flink-docs-release-2.3/docs/concepts/stateful-stream-processing/
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

To shave latency, a Flink 2.3 job that counts events per key in a two-input operator
switches its checkpointing mode to at-least-once. Later a task fails and restores.
What breaks in the counts?

### Scenario

```java
env.enableCheckpointing(10_000, CheckpointingMode.AT_LEAST_ONCE);
```

### Options

- A) Some counts come out too high: without alignment, records after barrier
  n are in snapshot n and are replayed again after the restore
- B) Some counts come out too low, because without alignment the records
  that arrived between the two barriers are dropped from the snapshot
- C) Nothing changes, because the mode only affects external sinks, while
  the operator's own state stays exactly-once in both modes the same way
- D) The job fails to restore, because snapshots taken without alignment
  cannot be restored into an operator that has more than one input

### Answer

A

### Why

The docs: when alignment is skipped, "the operator also processes elements that belong
to checkpoint n+1 before the state snapshot for checkpoint n was taken. On a restore,
these records will occur as duplicates, because they are both included in the state
snapshot of checkpoint n, and will be replayed as part of the data after checkpoint
n." Pipelines with only one-input operators such as `map()` are unaffected.

### Why not

- B) Nothing is dropped; records are counted twice.
- C) The mode changes how operator state is snapshotted.
- D) At-least-once snapshots restore normally.

## data-intensive-L4-04-exactly-once-streams-q05

```yaml
id: data-intensive-L4-04-exactly-once-streams-q05
format: mcq
difficulty: 5
tags: [unaligned-checkpoints, backpressure, flink]
source: https://nightlies.apache.org/flink/flink-docs-release-2.3/docs/concepts/stateful-stream-processing/
last-verified: 2026-09-26
status: verified
```

### Stem

Under heavy backpressure, a Flink 2.3 job's aligned checkpoints take 20 minutes
because barriers wait behind full buffers. What do unaligned checkpoints change?

### Options

- A) They drop the buffered in-flight records and rely on the sources to
  replay them, which keeps checkpoints small and the guarantee exactly-once
- B) They skip barriers entirely and snapshot each operator on a timer, so
  that no operator ever has to wait for the barrier from its other inputs
- C) Barriers overtake in-flight records, which are stored as part of the
  operator state, so checkpoints finish fast while staying exactly-once
- D) They switch the job to at-least-once while the backpressure lasts, and
  they switch back to exactly-once as soon as the buffers have drained

### Answer

C

### Why

The docs: "checkpoints can overtake all in-flight data as long as the in-flight data
becomes part of the operator state. Note that this approach is actually closer to the
Chandy-Lamport algorithm." The configuration page: they "greatly reduce checkpointing
times under backpressure. This only works for exactly-once checkpoints and with one
concurrent checkpoint." The cost is larger checkpoints that include buffered data.

### Why not

- A) In-flight data is saved, not dropped; replay would not restore it.
- B) Barriers are still injected at the sources.
- D) Unaligned checkpoints are an exactly-once mode.

## data-intensive-L4-04-exactly-once-streams-q06

```yaml
id: data-intensive-L4-04-exactly-once-streams-q06
format: predict-output
difficulty: 4
tags: [kafka-transactions, isolation-level, aborted-transactions]
source: https://kafka.apache.org/43/configuration/consumer-configs/
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A Flink-style sink committed one Kafka 4.3 transaction per checkpoint; the job failed
during checkpoint 8, so that transaction was aborted. Two consumers read the topic.
What does this print?

### Code

```python
p.begin_transaction(); p.produce("totals", b"checkpoint-7 output"); p.commit_transaction()
p.begin_transaction(); p.produce("totals", b"checkpoint-8 output"); p.flush()
p.abort_transaction()                    # job failed before checkpoint 8 completed
for level in ("read_uncommitted", "read_committed"):
    ...  # new consumer group, auto.offset.reset=earliest, isolation.level=level
    print(level, seen)
```

### Options

- A) Both print only `checkpoint-7 output`, because the broker deletes the
  records of an aborted transaction from the log as soon as it is aborted
- B) `read_uncommitted` prints both outputs, including the aborted one;
  only `read_committed` prints just `checkpoint-7 output`
- C) Both print both outputs, because isolation levels only apply to
  consumers that are also part of a transaction with their own producer
- D) `read_committed` prints nothing at all, because a partition that has
  an aborted transaction is blocked until the next transaction commits

### Answer

B

### Why

The consumer docs: with `read_uncommitted` ("the default"), `poll()` "will return all
messages, even transactional messages which have been aborted"; with `read_committed`,
only committed ones. Aborted records stay in the log, marked aborted. A downstream
consumer left on the default sees output from a failed checkpoint, which breaks the
end-to-end guarantee.

### Why not

- A) Aborted records remain in the log; readers filter them.
- C) Isolation applies to any consumer reading transactional data.
- D) Aborted transactions do not block; committed data after them is returned.

### Verified-output

```text
read_uncommitted ['checkpoint-7 output', 'checkpoint-8 output']
read_committed ['checkpoint-7 output']
```

docker apache/kafka:4.3.0 (KRaft, one broker); python:3.12-slim with confluent-kafka 2.15.1

## data-intensive-L4-04-exactly-once-streams-q07

```yaml
id: data-intensive-L4-04-exactly-once-streams-q07
format: cloze-config
difficulty: 3
tags: [kafka-consumer, isolation-level, configuration]
source: https://kafka.apache.org/43/configuration/consumer-configs/
last-verified: 2026-09-26
status: verified
```

### Stem

Fill in the value that makes a Kafka 4.3 consumer of a Flink `EXACTLY_ONCE` sink's
topic skip records from aborted transactions.

### Config

```properties
isolation.level=____
```

### Answer

`read_committed`

### Why

The Flink Kafka connector docs: with `EXACTLY_ONCE`, "if the consumer reads only
committed data (see Kafka consumer config isolation.level), no duplicates will be seen
in case of a Flink restart." The consumer default is `read_uncommitted`, so every
downstream consumer must opt in.

## data-intensive-L4-04-exactly-once-streams-q08

```yaml
id: data-intensive-L4-04-exactly-once-streams-q08
format: what-breaks
difficulty: 4
tags: [latency, checkpoint-interval, transactional-sinks]
source: https://nightlies.apache.org/flink/flink-docs-release-2.3/docs/connectors/datastream/kafka/
last-verified: 2026-09-26
status: verified
```

### Stem

A fraud-alert job moves its KafkaSink from `AT_LEAST_ONCE` to `EXACTLY_ONCE` with
checkpoints every 5 minutes. Downstream consumers use `read_committed`. What changes
for the people waiting on alerts?

### Scenario

```java
env.enableCheckpointing(300_000);   // 5 minutes
KafkaSink.builder()
    .setDeliveryGuarantee(DeliveryGuarantee.EXACTLY_ONCE)
    .setTransactionalIdPrefix("fraud-alerts")
    ...
```

### Options

- A) Nothing: the sink still writes each alert to Kafka at once, and the
  consumers read it as soon as the broker has appended it to the log
- B) Alerts are sent twice as often, because every alert is written once in
  the transaction and a second time when the checkpoint commits it
- C) Throughput drops to one alert per checkpoint, because each Kafka
  transaction may hold at most one record per partition it writes to
- D) Alerts become visible only when the checkpoint commits the transaction,
  so they arrive in bursts up to about 5 minutes late

### Answer

D

### Why

The connector docs: in `EXACTLY_ONCE` mode the sink "will write all messages in a Kafka
transaction that will be committed to Kafka on a checkpoint... However, this delays
record visibility effectively until a checkpoint is written, so adjust the checkpoint
duration accordingly." Transactional exactly-once trades latency for correctness.

### Why not

- A) `read_committed` consumers cannot read records of an open transaction.
- B) Each record is written once; the commit only marks the transaction.
- C) A transaction can hold many records.

## data-intensive-L4-04-exactly-once-streams-q09

```yaml
id: data-intensive-L4-04-exactly-once-streams-q09
format: debug-snippet
difficulty: 4
tags: [transaction-timeout, kafka-broker, flink-sink]
source: https://kafka.apache.org/43/configuration/broker-configs/
last-verified: 2026-09-26
status: verified
```

### Stem

A transactional producer set to a 1-hour transaction timeout fails at startup against
a Kafka 4.3 broker with default settings. Which change fixes it?

### Code

```text
transaction.timeout.ms=3600000
-> Failed to acquire transactional PID from broker TxnCoordinator/1: Broker:
   Transaction timeout is larger than the maximum value allowed by the broker's
   max.transaction.timeout.ms
```

### Options

- A) Raise the broker's `transaction.max.timeout.ms` (default 15 min) or lower
  the producer timeout, still above max checkpoint plus restart time
- B) Remove the transactional id from the producer, since a producer without
  one skips the timeout check and still writes its records in a transaction
- C) Lower the producer timeout to the smallest allowed value, since shorter
  transactions are always safer for exactly-once delivery than longer ones
- D) Restart the broker, since this error comes from a transaction coordinator
  that is still loading and goes away once its transaction log has loaded

### Answer

A

### Why

The broker docs: `transaction.max.timeout.ms` is "The maximum allowed timeout for
transactions. If a client's requested transaction time exceed this, then the broker
will return an error in InitProducerIdRequest," default "900000 (15 minutes)." Flink's
docs ask for a producer `transaction.timeout.ms` greater than "maximum checkpoint
duration + maximum restart duration."

### Why not

- B) Without a transactional id there are no transactions, so no exactly-once.
- C) Too short a timeout lets Kafka abort pre-committed data during a restart.
- D) "Coordinator load in progress" is a separate, retried warning; this error is
  a fatal configuration mismatch.

### Verified-output

```text
KafkaException Failed to acquire transactional PID from broker TxnCoordinator/1: Broker: Transaction timeout is larger than the maximum value allowed by the broker's max.transaction.timeout.ms
```

docker apache/kafka:4.3.0 (default broker config); python:3.12-slim with confluent-kafka 2.15.1

## data-intensive-L4-04-exactly-once-streams-q10

```yaml
id: data-intensive-L4-04-exactly-once-streams-q10
format: what-breaks
difficulty: 5
tags: [transaction-timeout, data-loss, two-phase-commit]
source: https://nightlies.apache.org/flink/flink-docs-release-2.3/docs/connectors/datastream/kafka/
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A Flink 2.3 `EXACTLY_ONCE` KafkaSink runs with `transaction.timeout.ms=60000`.
Checkpoint 42 completes (its transaction is pre-committed), then the job manager
crashes, and the restart takes 4 minutes. What breaks?

### Scenario

```text
checkpoint 42: complete, sink transaction pre-committed (not yet committed)
job restart:   ~240 s
producer transaction.timeout.ms: 60000
```

### Options

- A) The restored job commits the transaction twice, so consumers reading
  with `read_committed` see every record of checkpoint 42 two times
- B) The job cannot restore, because the transaction id prefix of a failed
  job is locked by the broker until an operator releases it by hand
- C) Kafka times out and aborts the pre-committed transaction before the
  restored job can commit it, so checkpoint 42's output is lost
- D) Nothing: the restored job replays checkpoint 42's records from the
  source and writes them in a new transaction, so nothing is missing

### Answer

C

### Why

The connector docs recommend `transaction.timeout.ms` above "maximum checkpoint
duration + maximum restart duration or data loss may happen when Kafka expires an
uncommitted transaction." Checkpoint 42 is complete, so recovery resumes after it and
will not replay its records; the only copy of that output was the pre-committed
transaction, which Kafka has aborted.

### Why not

- A) Committing an aborted transaction fails; nothing is duplicated.
- B) Transactional ids are fenced and reused on restart, not locked.
- D) Sources restart from checkpoint 42's offsets, after those records.

## data-intensive-L4-04-exactly-once-streams-q11

```yaml
id: data-intensive-L4-04-exactly-once-streams-q11
format: mcq
difficulty: 4
tags: [two-phase-commit, commit-phase, flink]
source: https://flink.apache.org/2018/02/28/an-overview-of-end-to-end-exactly-once-processing-in-apache-flink-with-apache-kafka-too/
last-verified: 2026-09-26
status: verified
```

### Stem

In Flink's two-phase commit sink, the checkpoint completed (every operator
pre-committed), but the sink's commit call then fails on a network error. What does
the protocol require?

### Options

- A) The job restarts and tries the commit again, and the external system
  must let a pre-committed transaction eventually commit
- B) The sink aborts the transaction and the job rolls back to the previous
  checkpoint, since a failed commit means the checkpoint did not succeed
- C) The sink writes the records again without a transaction, which trades
  exactly-once for at-least-once for that one checkpoint's worth of data
- D) The job keeps running and drops that checkpoint's output, which is the
  price of exactly-once when an outside system is briefly unreachable

### Answer

A

### Why

The Flink post: "After a successful pre-commit, the commit must be guaranteed to
eventually succeed – both our operators and our external system need to make this
guarantee. If a commit fails (for example, due to an intermittent network issue), the
entire Flink application fails, restarts according to the user's restart strategy,
and there is another commit attempt... if the commit does not eventually succeed,
data loss occurs."

### Why not

- B) The checkpoint already succeeded; rolling back would lose committed progress.
- C) Writing outside the transaction would duplicate data.
- D) Dropping output is the data loss the protocol exists to prevent.

## data-intensive-L4-04-exactly-once-streams-q12

```yaml
id: data-intensive-L4-04-exactly-once-streams-q12
format: predict-output
difficulty: 4
tags: [at-least-once-sinks, replay, duplicates]
source: https://nightlies.apache.org/flink/flink-docs-release-2.3/docs/concepts/stateful-stream-processing/
last-verified: 2026-09-26
status: verified
```

### Stem

This models a job whose state (a running count) is checkpointed after e2, and whose
sink appends without transactions. It crashes before e5 and restores. What does it
print?

### Code

```python
events = ["e1", "e2", "e3", "e4", "e5"]
sink = []                                  # plain appends, no transactions
checkpoint = {"offset": 2, "count": 2}     # checkpoint taken after e1, e2

def run(offset, count, crash_at=None):
    for i in range(offset, len(events)):
        if i == crash_at: return
        count += 1
        sink.append(f"{events[i]}:{count}")

run(0, 0, crash_at=4)                      # emits e1..e4, crashes before e5
run(checkpoint["offset"], checkpoint["count"])   # restore and replay from e3
print(sink)
```

### Answer

`['e1:1', 'e2:2', 'e3:3', 'e4:4', 'e3:3', 'e4:4', 'e5:5']`

### Why

The count is right after recovery (e5 is 5), because state and offsets roll back
together; that is the exactly-once state guarantee. The sink, outside the checkpoint,
received e3 and e4 twice. The duplicates are identical, so a sink that upserts by
`(event, count)` or keys each write by event id would absorb them: idempotent writes
are the other road to end-to-end exactly-once.

### Verified-output

```text
['e1:1', 'e2:2', 'e3:3', 'e4:4', 'e3:3', 'e4:4', 'e5:5']
```

docker python:3.12-slim (Python 3.12.14)
