# Inside Kafka

_Field Note · Streaming, Distributed Systems · ~45 min_

## Mental model

Kafka is a set of append-only logs. A topic is split into partitions; each partition is one ordered log, replicated to a few brokers, with exactly one leader that takes writes. Every guarantee reduces to that: ordering exists only inside a partition, durability is "how many replicas had the record before the leader said OK", and a consumer's progress is just an integer offset per partition that the consumer group stores back in Kafka. Producers decide placement (key → partition), consumers decide when progress counts (offset commit), brokers decide when a write is safe (in-sync replica set).

```
producer --key hash--> partition 0:  [0][1][2][3][4][5]  leader: broker1
                                         ^ HW (all ISR have it)
                       partition 1:  [0][1][2][3]        leader: broker2
                       partition 2:  [0][1][2][3][4]     leader: broker3

consumer group "billing":  c1 <- p0, p1     c2 <- p2
committed offsets stored in __consumer_offsets
```

## Mechanics

**Write path.** The producer batches records per partition (`batch.size` default 16384 bytes, `linger.ms` default 5 in Kafka 4.4). Leader appends to its log segment, followers fetch. With `acks=all` (the default in 4.4) the leader acks once every replica in the ISR has the record. `min.insync.replicas` (topic default **1** in 4.4) is the floor: if the ISR shrinks below it, `acks=all` writes fail with `NotEnoughReplicas` instead of silently being durable on one machine. Production setting: replication factor 3, `min.insync.replicas=2`. (Defaults verified on kafka.apache.org/44 producer and topic config pages, 2026-10-27.)

**Idempotent producer.** `enable.idempotence=true` is the 4.4 default; with `retries` default `2147483647`, `delivery.timeout.ms` default 120000 and `max.in.flight.requests.per.connection` default 5. The broker deduplicates by (producer id, partition, sequence number), so a retried batch is not appended twice and order is kept per partition. This removes duplicates caused by *producer retries*, not duplicates caused by your app calling `send` twice.

**Transactions / exactly-once.** A transactional producer writes to several partitions plus the consumer offsets atomically; consumers with `isolation.level=read_committed` skip aborted data. This gives exactly-once for Kafka-to-Kafka pipelines (read-process-write). Side effects outside Kafka (an email, a DB write) still need idempotency keys.

**Read path and groups.** Consumers in a group split partitions; one partition belongs to at most one consumer in the group. Consumer defaults in 4.4: `max.poll.records` 500, `max.poll.interval.ms` 300000 (5 min), `session.timeout.ms` 45000, `heartbeat.interval.ms` 3000, `enable.auto.commit` true, `auto.commit.interval.ms` 5000 (verified kafka.apache.org/44 consumer configs, 2026-10-27). If processing one poll's batch takes longer than `max.poll.interval.ms`, the consumer is considered failed and the group rebalances — the classic "slow consumer causes rebalance storm".

**Two group protocols.** The *classic* protocol (still the client default, `group.protocol=classic`) is client-driven: on any membership change every member stops, rejoins, and the elected leader computes the assignment. Cooperative-sticky assignment and static membership (`group.instance.id`) soften the pause. The *consumer* protocol (KIP-848, `group.protocol=consumer`, GA since Kafka 4.0) moves assignment to the broker's group coordinator and reconciles each member incrementally through heartbeats, so there is no group-wide stop-the-world rebalance. Under it, the client-side `session.timeout.ms` and `heartbeat.interval.ms` are not supported; the broker's `group.consumer.session.timeout.ms` and `group.consumer.heartbeat.interval.ms` control them, and client-side assignors are replaced by `group.remote.assignor`. It is the current answer to "rebalances pause my whole group".

**Share groups (KIP-932, production-ready in Kafka 4.2).** A share group consumes a topic queue-style: records from one partition can be handed to many consumers, each record is acknowledged individually and redelivered on failure, and there is no per-partition ordering. Use it when you need more parallel workers than partitions and don't need order; a classic consumer group still caps parallelism at the partition count.

**Delivery semantics come from commit placement.** Commit after processing → at-least-once (crash = reprocess). Commit before processing → at-most-once (crash = loss). Java client auto-commit commits offsets of records returned by the *previous* `poll()`, so with synchronous processing in the poll loop it behaves as at-least-once; it turns into loss when you hand records to another goroutine/thread and poll again before they finish.

**Storage.** Partition = directory of segments (`segment.bytes` default 1 GiB). Retention by time (`retention.ms` default 7 days) or size deletes whole segments; `cleanup.policy=compact` keeps the latest value per key instead. Sequential I/O plus OS page cache plus zero-copy sendfile is why throughput is high.

**Leadership.** KRaft controllers (Raft quorum) replaced ZooKeeper; Kafka 4.x runs KRaft only. `unclean.leader.election.enable` default false: an out-of-sync replica is never elected, trading availability for no data loss.

## Trade-offs

| Choice | Ordering | Throughput | Durability | Cost |
|---|---|---|---|---|
| More partitions | Per-partition only | Higher parallelism | Same | More files, longer rebalances, more open handles |
| Key by entity id | Per-entity order | Hot keys skew load | Same | Hot partition |
| `acks=1` | Same | Lower latency | Loses acked writes on leader crash | — |
| `acks=all` + `min.insync.replicas=2` | Same | Slightly higher latency | Survives 1 broker loss | Writes fail if 2 replicas down |
| Compacted topic | Latest per key | Same | Old values gone | Tombstones to delete keys |
| Transactions (EOS) | Same | Lower | Atomic across partitions | Complexity, `read_committed` lag |

## Failure modes in production

1. **Consumer lag climbs and group rebalances every few minutes** → batch processing exceeds `max.poll.interval.ms` → lower `max.poll.records`, bound processing time, or move slow work off the poll loop with explicit offset management.
2. **Messages lost after a deploy** → offsets committed before async processing finished → commit only processed offsets; track per-partition watermark.
3. **Duplicates downstream after rebalance** → at-least-once is the norm → idempotent consumer (dedup table, upsert by event id).
4. **One partition 10x hotter** → skewed key (one big tenant) → composite key, key salting with ordering trade-off, or dedicated topic.
5. **Acked writes vanished after broker failure** → `acks=1` or `min.insync.replicas=1` with RF 3 → `acks=all` + `min.insync.replicas=2`; keep unclean election off.
6. **Disk fills** → retention too long or compaction stalled behind one huge segment → per-topic retention, monitor log size, alert on under-replicated partitions.

## Worked interview answer

"How do you get exactly-once processing with Kafka?"

"First I'd separate the three places duplicates come from. Producer retries: solved by the idempotent producer, which is on by default in current Kafka — the broker dedups by producer id and sequence per partition. Consumer reprocessing after a crash or rebalance: inherent to at-least-once; if both input and output are Kafka topics I use transactions — consume, produce results and commit the input offsets in one transaction, with downstream consumers on `read_committed`. Side effects outside Kafka, like charging a card or writing to Postgres: Kafka can't make those exactly-once, so I make them idempotent — store the event id with a unique constraint in the same DB transaction as the effect, or pass it as an idempotency key to the external API. So the honest answer is: Kafka gives exactly-once *inside* Kafka; end-to-end it's at-least-once delivery plus idempotent effects. Durability-wise I'd still run RF 3, `acks=all`, `min.insync.replicas=2`, and no unclean leader election."

## Hands-on lab

```bash
docker run -d --name kafka -p 9092:9092 apache/kafka:4.4.0   # single-node KRaft; same version as the defaults quoted above
docker exec kafka /opt/kafka/bin/kafka-topics.sh --bootstrap-server localhost:9092 \
  --create --topic lab --partitions 3 --replication-factor 1
```

Go with `github.com/twmb/franz-go/pkg/kgo` (v1.22), in a scratch module (`go mod init kafkalab`) since the labs module is stdlib only:

(a) Ordering: produce 1000 records with keys `k0..k9` and value = sequence. Consume and assert that for each key the values are strictly increasing. Print `(partition, offset)`; each key always maps to one partition.

(b) Loss: client with `kgo.AutoCommitInterval(100*time.Millisecond)`. Push records into a channel processed by a slow goroutine (200 ms each), `kill -9` after 3 s. Restart and count processed ids vs produced: expect gaps (records were committed by the background autocommit but never processed).

(c) Duplicates, no loss: `kgo.DisableAutoCommit()`, process synchronously, `CommitRecords` after each batch, `kill -9` mid-batch. Expect every id seen at least once and some twice.

(d) Rebalance. franz-go has no `max.poll.interval.ms`: by default it manages the group independently of your processing and keeps heartbeating, so a slow batch alone never causes a rebalance. To reproduce the classic storm you need both a blocked rebalance and a membership change:
- Consumer c1: `kgo.BlockRebalanceOnPoll()`, `kgo.RebalanceTimeout(10*time.Second)` (Kafka's `rebalance.timeout.ms`), `kgo.OnPartitionsRevoked` / `kgo.OnPartitionsLost` callbacks that log. Loop: `PollRecords(ctx, 100)`, sleep 15 s, `CommitRecords`, `AllowRebalance()`.
- Once c1 owns all 3 partitions, start c2 in the same group. The join starts a rebalance that c1 blocks for 15 s, longer than the 10 s rebalance timeout, so the coordinator removes c1 and gives c2 everything.
- Expect: c2 logs its assignment about 10 s after joining; c1's next commit fails with a group error (illegal generation / unknown member) and `OnPartitionsLost` fires; c1 then rejoins, which triggers another rebalance. Every slow batch repeats the cycle.
- Fix it two ways and compare: drop `BlockRebalanceOnPoll` (no storm, but commits after a rebalance can land on partitions you no longer own, so duplicates rise), or keep it and bound work per poll so each batch finishes well inside the rebalance timeout.

Inspect: `kafka-consumer-groups.sh --bootstrap-server localhost:9092 --describe --group lab` shows LAG per partition.

## Further reading

- Apache Kafka documentation — Design section and Configuration (consumer, producer, topic): https://kafka.apache.org/documentation/
- KIP-98 "Exactly Once Delivery and Transactional Messaging".
- KIP-500 "Replace ZooKeeper with a Self-Managed Metadata Quorum".
- Jay Kreps, "The Log: What every software engineer should know about real-time data's unifying abstraction", 2013.
- franz-go docs: https://pkg.go.dev/github.com/twmb/franz-go/pkg/kgo (`BlockRebalanceOnPoll`, `RebalanceTimeout`, and `ServerSideBalancer` for KIP-848 groups, recommended on Kafka 4.3+)
