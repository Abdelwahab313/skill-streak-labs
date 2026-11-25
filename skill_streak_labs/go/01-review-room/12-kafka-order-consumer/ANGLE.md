# Replace the order poller with a Kafka consumer: Go angle

Shared brief: [PROBLEM.md](PROBLEM.md)

## Files changed

- `pr/consumer.go`: the consumer-group processor (fetch, commit, worker pool, retry, handle).
- `pr/producer.go`: the publisher used by checkout and fulfilment, plus the topic config constants.
- `pr/consumer_test.go`: an in-memory broker and the author's end-to-end test.

## Run

Then write `pr/review_test.go` reusing the fakes and run, from `skill_streak_labs/go/`:

```
go test -race ./01-review-room/12-kafka-order-consumer/...
```

## Stack context

The shared brief says this in neutral terms; here is the wording for this stack.

- **Kafka:** a managed cluster with 3 brokers and replication factor 3. The client library is a consumer-group client with manual `Commit`. A consumer that doesn't fetch within `max.poll.interval.ms` (5 min) is kicked out of the group.
- **Store:** Postgres `orders` table; `ApplyStatus` is `UPDATE orders SET status = $2 WHERE id = $1`.
