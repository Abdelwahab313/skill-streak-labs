# Inside Kafka

Full notes: [NOTES.md](NOTES.md)

_Field Note · Streaming, Distributed Systems · ~45 min_

## What it covers
Almost every Kafka guarantee comes from one primitive: a partition is a log, replicated to a few brokers, with one leader. This topic builds from there up to the failure modes you meet in production.

## Core ideas to own
- Ordering exists only within a partition.
  - The key picks the partition (hash of key mod partitions).
  - Adding partitions remaps keys and breaks per-key ordering across the change.
- Durability:
  - Use replication factor 3, `acks=all`, `min.insync.replicas=2`, `unclean.leader.election.enable=false`.
  - The ISR (in-sync replicas) can shrink. If it falls below min ISR, producers get errors instead of silent data loss.
- Producer idempotence (PID + sequence per partition) removes duplicates from producer retries. It's on by default in modern clients.
- Transactions write atomically to several partitions plus consumer offsets (consume-transform-produce). Readers use `isolation.level=read_committed`.
- Consumer groups: a partition belongs to one consumer in the group, so parallelism ≤ partition count.
  - Classic-protocol rebalances pause work. Cooperative-sticky assignment and static membership reduce the churn; the broker-driven consumer protocol (KIP-848, `group.protocol=consumer`, GA in Kafka 4.0) removes the group-wide pause.
  - Share groups (KIP-932, production-ready in Kafka 4.2) give queue semantics: more consumers than partitions, per-record acks, no ordering.
- Offset commits decide the semantics:
  - Commit after processing: at-least-once.
  - Commit before: at-most-once.
  - Auto-commit on a timer with async processing can lose messages.
- Retention is by time or size. Compacted topics keep the latest value per key, and tombstones delete a key.
- Production failure modes:
  - Consumer lag.
  - `max.poll.interval.ms` exceeded, leading to rebalance loops.
  - A poison message blocking a partition (needs a retry/DLQ topic).
  - Hot partitions from skewed keys.
  - Disks filling up.
  - Under-replicated partitions.

## Classic traps interviewers probe
- "Kafka is exactly-once", even with side effects in an external DB. It isn't, without idempotent writes.
- Expecting global ordering across partitions.
- More consumers than partitions in a classic consumer group; the extras sit idle (a share group is the tool when you need that).
- Long processing inside the poll loop triggers rebalance storms.

## How to test your understanding here
1. Self-quiz
   1. What do `acks=all` + `min.insync.replicas=2` + RF=3 guarantee?
   2. Why can increasing partitions break ordering?
   3. How do you get effectively-once processing into Postgres from Kafka?
   4. What causes a rebalance loop and how do you fix it?
   5. How do you handle a message that always fails?
   <details><summary>Answers</summary>

   1. An acked write is on at least 2 replicas. If fewer than 2 are in sync, writes fail rather than risking loss.
   2. Keys hash to different partitions after the change, so old and new events for a key sit in different logs.
   3. Store offsets in Postgres in the same transaction as the side effect, or dedup by event ID with a unique constraint.
   4. Processing a batch takes longer than `max.poll.interval.ms`. Fix with smaller batches (Java's `max.poll.records`; in franz-go, `PollRecords(ctx, n)`), faster processing, or handing work off while pausing partitions. franz-go has no poll-interval check, so there the trigger is a rebalance blocked by `BlockRebalanceOnPoll` past `RebalanceTimeout`.
   5. Retry a bounded number of times, then publish to a DLQ topic with error metadata and commit past it. Alert on DLQ growth.
   </details>
2. Hands-on: run single-node `apache/kafka` (KRaft) in Docker and use `franz-go` or `kcat`.
   - (a) Produce 1000 keyed messages, consume, and print partition and offset. Expect per-key order to hold.
   - (b) Consumer with auto-commit at 100 ms, slow processing, and `kill -9`. Expect lost messages.
   - (c) Manual commit after processing plus `kill -9`. Expect duplicates and no loss.
   - (d) franz-go has no poll-interval check, so use `BlockRebalanceOnPoll()` + `RebalanceTimeout(10s)`, sleep 15 s per batch, and start a second consumer. Expect the slow member to be kicked and a rebalance loop in the logs.

## Links to practice items
- Review Room: Replace the order poller with a Kafka consumer; Emit order.created when checkout completes
- Incident Drills: Vanishing Clicks
- Field Notes: Message Queues and Delivery Guarantees (08); Batches and Streams (32)
