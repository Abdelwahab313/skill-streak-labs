# Message Queues and Delivery Guarantees: Node.js angle

Shared notes: [NOTES.md](NOTES.md)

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

## How to test your understanding here

2. Hands-on: `node lab/redelivery.ts` (runs now; measured 10 duplicates after a SIGKILL before commit, 0 with a dedupe table), then docker Redpanda or Kafka + a Node consumer (`@confluentinc/kafka-javascript`, KafkaJS-compatible API; `kafkajs` is unmaintained), with auto-commit off and an explicit commit of `offset + 1` after processing. Kill the consumer with `kill -9` mid-batch after processing but before commit. Expected: messages processed twice on restart. Add a `processed_messages(id PRIMARY KEY)` table in Postgres and `INSERT ... ON CONFLICT DO NOTHING` in the same txn as the side effect: duplicates now no-op.
