# Inside Kafka: Go angle

Shared notes: [NOTES.md](NOTES.md)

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

## Notes on the shared text

- Shared text says "another worker thread or task"; in Go, a goroutine.

## Further reading

- franz-go docs: https://pkg.go.dev/github.com/twmb/franz-go/pkg/kgo (`BlockRebalanceOnPoll`, `RebalanceTimeout`, and `ServerSideBalancer` for KIP-848 groups, recommended on Kafka 4.3+)

## How to test your understanding here

   4. Processing a batch takes longer than `max.poll.interval.ms`. Fix with smaller batches (Java's `max.poll.records`; in franz-go, `PollRecords(ctx, n)`), faster processing, or handing work off while pausing partitions. franz-go has no poll-interval check, so there the trigger is a rebalance blocked by `BlockRebalanceOnPoll` past `RebalanceTimeout`.

2. Hands-on: run single-node `apache/kafka` (KRaft) in Docker and use `franz-go` or `kcat`.
   - (a) Produce 1000 keyed messages, consume, and print partition and offset. Expect per-key order to hold.
   - (b) Consumer with auto-commit at 100 ms, slow processing, and `kill -9`. Expect lost messages.
   - (c) Manual commit after processing plus `kill -9`. Expect duplicates and no loss.
   - (d) franz-go has no poll-interval check, so use `BlockRebalanceOnPoll()` + `RebalanceTimeout(10s)`, sleep 15 s per batch, and start a second consumer. Expect the slow member to be kicked and a rebalance loop in the logs.
