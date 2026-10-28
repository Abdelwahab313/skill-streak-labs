# Message Queues and Delivery Guarantees

Full notes: [NOTES.md](NOTES.md)

_Field Note · Fundamentals, Streaming · ~12 min_

## What it covers
Why "put it on a queue" starts the conversation: at-least-once vs at-most-once, what ordering a queue does and doesn't give, and where dead letters go.

## Core ideas to own
- At-most-once: ack before processing (may lose). At-least-once: ack after processing (may duplicate). Exactly-once delivery doesn't exist end to end; exactly-once *effect* = at-least-once + idempotent consumer.
- Work queues (SQS, RabbitMQ) vs logs (Kafka): logs keep messages, consumers track offsets, replay is possible.
- Ordering only within a partition / FIFO group; parallel consumers break global order. In a classic Kafka consumer group, useful consumers ≤ partitions; Kafka 4.2 share groups (KIP-932) allow more, without per-partition order.
- Visibility timeout / lease: if processing outlasts it, another consumer gets the same message.
- Poison messages need max retries then a DLQ with alerting and a redrive path.
- Backpressure: queue depth and consumer lag are the key metrics.
- Publishing after a DB commit can be lost (dual write); use a transactional outbox.

## Classic traps interviewers probe
- "Kafka gives exactly-once" without qualifying (transactions only within Kafka).
- Retrying a poison message forever and blocking the partition.
- Auto-commit offsets before processing finishes.
- Dual write: DB commit then publish, crash in between.

## How to test your understanding here
1. Self-quiz:
   1. How do you get exactly-once effects with an at-least-once queue?
   2. What happens if processing time exceeds the visibility timeout?
   3. How do you keep per-customer ordering with many consumers?
   4. What goes in a DLQ entry and who looks at it?
   5. What's the dual-write problem?
   <details><summary>Answers</summary>

   1. Idempotency: dedupe table keyed by message id, or idempotent writes (upsert, conditional update).
   2. Message reappears and is processed twice concurrently.
   3. Partition / group key = customer id.
   4. Original payload, error, attempt count, timestamps; alert on-call, redrive after fix.
   5. Writing to DB and broker separately; a crash between them leaves them inconsistent. Fix: outbox.
   </details>
2. Hands-on: `node lab/redelivery.ts` (runs now; measured 10 duplicates after a SIGKILL before commit, 0 with a dedupe table), then docker Redpanda or Kafka + a Node consumer (`@confluentinc/kafka-javascript`, KafkaJS-compatible API; `kafkajs` is unmaintained), with auto-commit off and an explicit commit of `offset + 1` after processing. Kill the consumer with `kill -9` mid-batch after processing but before commit. Expected: messages processed twice on restart. Add a `processed_messages(id PRIMARY KEY)` table in Postgres and `INSERT ... ON CONFLICT DO NOTHING` in the same txn as the side effect: duplicates now no-op.

## Links to practice items
- Emit order.created when checkout completes, Replace the order poller with a Kafka consumer (code review)
- Job Queue That Survives Crashes (build it)
- Inside Kafka, Cross-Service Payment Flows: Sagas and Outbox
