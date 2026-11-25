# Inside Kafka: Node.js angle

Shared notes: [NOTES.md](NOTES.md)

## Node.js angle
- Client choice: KafkaJS is pure JS but unmaintained (last release 2.2.4, February 2023); Confluent's `@confluentinc/kafka-javascript` (v1.x) wraps librdkafka and offers a KafkaJS-compatible API, so it is the usual pick for new services. `@platformatic/kafka` (v2) is an actively released pure-TypeScript client.
- Offsets are strings (64-bit values don't fit a JS number safely); commit `String(Number(offset) + 1)` only when you know offsets stay below 2^53, otherwise use `BigInt`.
- Auto-commit (default every 5000 ms, plus on rebalance and disconnect, per the Confluent client docs) commits whatever `eachMessage` has *returned* for. If the handler fires off work without awaiting it (`void process(msg)`), you get the loss case from lab (b).
- Per-partition order holds only if `eachMessage` awaits the work; raising `partitionsConsumedConcurrently` parallelizes across partitions, never within one.
- A long synchronous CPU loop in a handler blocks the event loop, which can stall heartbeats/polls and trigger a rebalance; move CPU work to `worker_threads`.

## Hands-on lab
```bash
docker run -d --name kafka -p 9092:9092 apache/kafka:4.4.0   # single-node KRaft; same version as the defaults quoted above
docker exec kafka /opt/kafka/bin/kafka-topics.sh --bootstrap-server localhost:9092 \
  --create --topic lab --partitions 3 --replication-factor 1
```

Node with Confluent's `@confluentinc/kafka-javascript` (librdkafka-based, KafkaJS-compatible API). Install it in a scratch dir (`npm i @confluentinc/kafka-javascript`), not in this project. Import it KafkaJS-style with `const { Kafka } = require('@confluentinc/kafka-javascript').KafkaJS;` (or the equivalent ESM import). The config keys and commit semantics below are from the client's INTRODUCTION.md and MIGRATION.md (v1.11).

(a) Ordering: produce 1000 records with keys `k0..k9` and value = sequence. Consume with `eachMessage` and assert that for each key the values are strictly increasing. Print `(partition, offset)`; each key always maps to one partition.

(b) Loss: consumer with `kafka.consumer({ kafkaJS: { groupId: 'lab', autoCommit: true, autoCommitInterval: 100 } })` (in this client both are consumer-level settings, not `run()` options; the librdkafka keys `enable.auto.commit` / `auto.commit.interval.ms` outside the `kafkaJS` block are the equivalent). In `eachMessage`, push the record onto an in-memory array and return immediately; a separate async loop processes the array at 200 ms per record. `kill -9` after 3 s. Restart and count processed ids vs produced: expect gaps (offsets were auto-committed for records that were only buffered, never processed).

(c) Duplicates, no loss: `kafkaJS: { groupId: 'lab', autoCommit: false }`, process inside `eachMessage` (await the work), then `consumer.commitOffsets([{ topic, partition, offset: String(Number(message.offset) + 1) }])` — the committed offset is the *next* offset to read. `kill -9` mid-run. Expect every id seen at least once and some twice.

(d) Rebalance: create the consumer with `kafka.consumer({ kafkaJS: { groupId: 'lab', rebalanceTimeout: 10000 } })`; in this client `rebalanceTimeout` also sets the max poll interval (default 300000), so `eachMessage`/`eachBatch` must finish inside it. `await setTimeout(15000)` inside `eachBatch` with two consumers in the group. Expect librdkafka's `Application maximum poll interval (10000ms) exceeded` warning, the slow member leaving the group, and partitions revoked and reassigned in the logs; auto-commit also fires on rebalance, so watch what got committed.

Inspect: `kafka-consumer-groups.sh --bootstrap-server localhost:9092 --describe --group lab` shows LAG per partition.

## Notes on the shared text

- Shared text says "another worker thread or task"; in Node, a worker thread or a detached async task.

## Further reading

- Confluent JavaScript client, INTRODUCTION.md: https://github.com/confluentinc/confluent-kafka-javascript/blob/master/INTRODUCTION.md

## How to test your understanding here

   4. Processing a batch takes longer than `max.poll.interval.ms`. Fix with smaller batches (Java's `max.poll.records`; in `@confluentinc/kafka-javascript`, `js.consumer.max.batch.size`, default 32), faster processing, or handing work off while pausing partitions (`consumer.pause()` / `resume()`). In this client `rebalanceTimeout` also sets the max poll interval.

2. Hands-on: run single-node `apache/kafka` (KRaft) in Docker and use `@confluentinc/kafka-javascript` (in a scratch dir) or `kcat`. See NOTES.md for the Node code.
   - (a) Produce 1000 keyed messages, consume, and print partition and offset. Expect per-key order to hold.
   - (b) Consumer with auto-commit at 100 ms, slow processing, and `kill -9`. Expect lost messages.
   - (c) Manual commit after processing plus `kill -9`. Expect duplicates and no loss.
   - (d) Set `max.poll.interval.ms=10000` and sleep 15 s per batch. Expect a rebalance in the logs.
