# Message Queues and Delivery Guarantees

_Field Note · Fundamentals, Streaming · ~12 min_

## Mental model

A queue decouples *when* work is requested from *when* it is done, and *who* asks from *who* does it. That buys burst absorption, independent scaling, and isolation from slow consumers. The price is a new set of questions: what happens if a consumer crashes mid-message (delivery semantics), in what order messages arrive (ordering scope), and where a message that can never succeed ends up (dead letters). Almost every real system is **at-least-once**, so consumers must be idempotent; "exactly-once" in practice means at-least-once delivery plus idempotent effects.

```
producer --publish--> [ broker: queue / partitioned log ] --deliver--> consumer
                                                                         | process (side effect)
                                                                         | ack / commit offset
crash between side effect and ack  => redelivery => duplicate effect (at-least-once)
ack before side effect, then crash => message lost             (at-most-once)

work queue (SQS/RabbitMQ):  msg -> one consumer, deleted on ack, visibility timeout on crash
log (Kafka):                partition = ordered append-only log; consumers track offsets; replayable
     P0: m1 m2 m3 m4 ...  -> consumer A (group G)
     P1: m1 m2 ...        -> consumer B (group G)    order only within a partition
```

## Mechanics

**Two broker families.**
- *Message queues* (SQS, RabbitMQ): each message goes to one consumer; it's removed on ack. On a missing ack it becomes visible again after a visibility timeout (SQS) or is redelivered when the channel closes (RabbitMQ). Good for task distribution; per-message ack; limited replay.
- *Logs* (Kafka, Redpanda, Kinesis, Pulsar): an append-only partitioned log retained for a period. Consumers in a group split partitions and commit offsets. Replay is possible by resetting offsets. Ordering holds per partition, and throughput scales with the partition count.

**Delivery semantics.**
- *At-most-once:* commit or ack before processing. A crash loses the message.
- *At-least-once:* process, then ack/commit. A crash between the two causes redelivery. This is the default to design for.
- *Effectively-once:* at-least-once plus idempotent processing: a dedupe table keyed by message id, written in the same DB transaction as the side effect, or naturally idempotent writes (upserts, set semantics). Kafka's transactions give exactly-once within Kafka (read-process-write between topics), not for external side effects like sending an email.

**Ordering.** A single FIFO queue with one consumer is ordered but doesn't scale. With multiple consumers, ordering is lost unless you partition by key (all events for `order_id` go to the same partition or SQS FIFO message group). Retries break ordering: if m1 fails and goes to a retry queue while m2 succeeds, the effective order is m2, m1. Use version numbers in events so consumers can drop stale ones.

**Backpressure and lag.** Monitor queue depth and age of the oldest message (SQS `ApproximateAgeOfOldestMessage`, Kafka consumer lag per partition). Age is the user-facing metric; depth alone hides slow processing. In a classic Kafka consumer group the maximum useful number of consumers equals the partition count; extra consumers sit idle. Share groups (KIP-932, "queues for Kafka", production-ready since Kafka 4.2) lift that limit: many consumers read the same partition, each record is acked individually and redelivered on timeout, at the cost of per-partition ordering. Use them for work-queue style processing on a log.

**Retries and dead letters.** Retry transient failures with exponential backoff (SQS: redrive policy with `maxReceiveCount`; Kafka: retry topics with delays). After N attempts, move the message to a dead-letter queue with the error, attempt count, and original payload. Poison messages (always fail) must not block a partition forever. DLQs need an owner, an alert, and a replay tool, otherwise they're a silent data-loss bucket.

**Publishing reliably (the dual-write problem).** "Save to DB, then publish" can commit the DB write and crash before publishing (event lost), or publish and then fail the commit (phantom event). The fix is the *transactional outbox*: write the event row in the same DB transaction, and a relay (poller or CDC such as Debezium) publishes it. That makes publishing at-least-once, so consumers dedupe.

**Kafka specifics worth knowing.** Producer `acks=all` plus `enable.idempotence=true` avoids duplicates from producer retries; both are the Java producer's defaults since Kafka 3.0. Durability depends on `min.insync.replicas`: the broker default is 1, so set 2 with replication factor 3, or an `acks=all` write can still live on a single broker. Long processing beyond `max.poll.interval.ms` (default 5 minutes) gets the consumer evicted from the group and its partitions redelivered elsewhere. Rebalances themselves changed in Kafka 4.0: the new consumer group protocol (KIP-848, GA in 4.0, opt in on the client with `group.protocol=consumer`) is coordinated by the broker and incremental, so a joining or leaving consumer no longer stops the whole group; `session.timeout.ms` and `heartbeat.interval.ms` then come from the broker, not the client.

## Trade-offs

| Choice | Pros | Cons | Choose when |
|---|---|---|---|
| Work queue (SQS/RabbitMQ) | Simple, per-message ack, autoscaling consumers | No replay, weak ordering (FIFO limits) | Background jobs, task fan-out |
| Log (Kafka) | Replay, high throughput, many consumer groups, per-key order | Ops weight, partition planning, offset management | Event streams, CDC, analytics, multiple subscribers |
| At-most-once | No duplicates | Loss | Metrics, telemetry where loss is fine |
| At-least-once + idempotent consumer | No loss, correct effects | Dedupe storage, design effort | Almost everything |
| Kafka transactions (EOS) | Exactly-once Kafka→Kafka | Doesn't cover external effects; latency | Stream processing pipelines |

## Failure modes in production

- **Symptom:** customers get two confirmation emails. **Cause:** the consumer crashed after sending and before committing the offset (at-least-once redelivery). **Fix:** a dedupe table on message id checked in the same transaction as recording "email sent"; an idempotency key toward the email provider.
- **Symptom:** an order shows "shipped" then reverts to "paid". **Cause:** out-of-order processing across partitions or retries. **Fix:** partition by `order_id`; carry a monotonically increasing version and ignore older versions.
- **Symptom:** one partition's lag grows forever while others are at zero. **Cause:** a poison message retried in place, or a hot key. **Fix:** bounded retries, then the DLQ; split hot keys (or accept them on a dedicated partition).
- **Symptom:** events missing for orders that exist in the DB. **Cause:** dual write; the process died between commit and publish. **Fix:** transactional outbox with a relay.
- **Symptom:** a consumer group rebalances constantly and throughput drops to near zero. **Cause:** processing a batch takes longer than `max.poll.interval.ms`, so the broker evicts the consumer. **Fix:** smaller batches, async processing with pause/resume, or raise the interval.
- **Symptom:** the DLQ holds 2 million messages, discovered months later. **Cause:** no alert or owner. **Fix:** alert on DLQ depth > 0, with a runbook and a replay tool.

## Worked interview answer

*Prompt: "We'll put order processing on a queue. What do you need to think about?"*

"Putting it on a queue is the start of the conversation. First, delivery semantics: I'd assume at-least-once, because any broker plus a consumer crash between doing the work and acking gives redelivery. So the consumer must be idempotent. I'd keep a processed-messages table keyed by message or event id and insert into it in the same DB transaction as the side effect, so a duplicate is a no-op.

Second, ordering. If events for one order must apply in order, I partition by order id, so Kafka gives per-partition order or SQS FIFO uses the order id as the message group. I'd also carry a version so a consumer can ignore stale events after retries.

Third, failure handling: exponential backoff for transient errors, a bounded attempt count, then a dead-letter queue with the error and payload. The DLQ gets an alert and a replay tool, otherwise it's silent data loss.

Fourth, publishing reliably. 'Save the order then publish' is a dual write that loses events on a crash, so I'd use a transactional outbox: write the event row in the same transaction and have a relay or CDC publish it.

Finally, operations: alert on the age of the oldest message, not just depth; size the partition count for the max consumer parallelism I'll need; and watch for rebalance storms when processing is slow."

## Hands-on lab

**Part A — runnable now, zero dependencies:** [`lab/redelivery.ts`](lab/redelivery.ts) forks a real consumer process that applies each batch of 10 messages, waits 300 ms, then commits its offset (files stand in for the log, the offset store and the effects table). The parent `SIGKILL`s it inside the third batch's commit window and starts a new consumer.

```bash
node lab/redelivery.ts
```

Measured output (Node v22.22.3, 2026-10-27):

```
dedupe=false: 100 messages -> 110 effect rows, 10 duplicates
dedupe=true: 100 messages -> 100 effect rows, 0 duplicates
```

The killed batch was applied but never committed, so the restarted consumer re-reads it: at-least-once delivery means exactly that. Writing the effect and a `processed(msg_id)` marker together (one DB transaction in the real version) turns the redelivery into a no-op.

**Part B — real Kafka/Redpanda + Postgres (needs Docker; not run here).**

```bash
docker run -d --name rp -p 9092:9092 redpandadata/redpanda:latest \
  redpanda start --overprovisioned --smp 1 --kafka-addr 0.0.0.0:9092 --advertise-kafka-addr localhost:9092
docker exec rp rpk topic create orders -p 3
docker run -d --name qpg -e POSTGRES_PASSWORD=x -p 5437:5432 postgres:18
psql postgres://postgres:x@localhost:5437/postgres -c \
 "CREATE TABLE processed(msg_id text primary key); CREATE TABLE effects(id serial, msg_id text);"
```

Consumer in Node: `@confluentinc/kafka-javascript` (Confluent's librdkafka-based client, with a KafkaJS-compatible API under `.KafkaJS`) plus `pg`; not installed here. `kafkajs` itself has had no release since February 2023 and is unmaintained. Turn auto-commit off when you create the consumer, not in `run()`: `kafka.consumer({ kafkaJS: { groupId: 'orders', autoCommit: false, fromBeginning: true } })`. Commit with `consumer.commitOffsets([{ topic, partition, offset: (BigInt(message.offset) + 1n).toString() }])`: Kafka stores the *next* offset to read, so committing `message.offset` itself replays the last message after every restart. In this compatibility mode `eachBatch` always gets one message, so count messages yourself.
1. In `eachMessage`, insert each record into `effects`; after every 10th message `await sleep(2000)`, then commit.
2. Produce 100 records (`rpk topic produce orders`), start the consumer, and `kill -9` it during the sleep.
3. Restart it. Expected: `SELECT msg_id, count(*) FROM effects GROUP BY 1 HAVING count(*)>1` shows duplicates.
4. Change processing to one transaction: `INSERT INTO processed(msg_id) VALUES ($1) ON CONFLICT DO NOTHING`; only if a row was inserted, insert into `effects`; commit; then commit the offset. Repeat the kill. Expected: zero duplicate rows.

## Node.js angle

- Process a batch with bounded concurrency (a small semaphore or `p-limit`), not `Promise.all` over 10,000 messages that all open DB connections at once.
- Where the heartbeat runs depends on the client: kafkajs heartbeats on the event loop, so a long synchronous handler misses heartbeats; librdkafka-based clients such as `@confluentinc/kafka-javascript` heartbeat on a background thread but still evict a consumer that exceeds `max.poll.interval.ms`. Either way a handler that blocks too long triggers a rebalance and its messages are redelivered to someone else: duplicates.
- Job queues on Redis are at-least-once too. In BullMQ a worker holds a job lock (`lockDuration` 30 s, renewed in the background); if the process dies or the event loop stalls long enough that the lock expires, the job is marked stalled and re-run (up to `maxStalledCount`, default 1, then failed). Handlers must be idempotent (dedupe table, or an idempotency key on side effects), and you should alert on the `stalled` event.
- On SIGTERM: stop fetching, finish in-flight messages, commit offsets / ack, then exit. `process.exit()` in the middle is the common source of "processed but not committed" duplicates.

## Further reading

- Kleppmann, *DDIA*, chapter 11 "Stream Processing" (logs vs queues, exactly-once).
- Apache Kafka docs, "Message Delivery Semantics": https://kafka.apache.org/documentation/#semantics
- AWS SQS Developer Guide, visibility timeout and dead-letter queues.
- Chris Richardson, microservices.io pattern "Transactional outbox".
- Jay Kreps, "The Log: What every software engineer should know about real-time data's unifying abstraction" (2013).
