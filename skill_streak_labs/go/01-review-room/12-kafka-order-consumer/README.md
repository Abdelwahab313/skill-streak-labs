# Replace the order poller with a Kafka consumer

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [pr/](pr/)

_Review Room · distributed · 14 min · 6 issues_

## Scenario
Black Friday overwhelmed the polling order processor (40 minutes behind, late confirmation emails). PR replaces the poller with a Kafka consumer to scale horizontally.

## Issues planted in `pr/`
1. **Commit before processing** — `Run` calls `p.reader.Commit(ctx, msg)` right after `Fetch`, before the worker goroutine even starts `process`. A crash, OOM kill or the SIGKILL at the end of a deploy's 30 s grace loses every in-flight event: at-most-once, while the author assumes at-least-once.
2. **The outbox is gone: dual write on the publish side** — `Publisher` "replaces the INSERT into `order_status_outbox`". Checkout and fulfilment now commit the DB transaction and then call `Publish` as a separate step. If the publish fails, times out or the pod dies between the two, the status change is committed and the event never exists: no status update downstream, no email, nothing to replay. The outbox existed to make "state change + event" atomic; keep it and relay from it (or use CDC) instead of publishing inline.
3. **Non-idempotent side effects** — `handle` runs `ApplyStatus` then `SendOrderUpdate` with no dedupe by (order id, status). Any redelivery (rebalance, producer retry, replay after the fix to #1) sends duplicate emails.
4. **Poison message retried forever** — `process` loops with a fixed `p.backoff` (1 s) and no attempt cap or DLQ. A malformed payload (`json.Unmarshal` failure is permanent) holds a worker slot forever. After `concurrency` of them, `Run` blocks on `p.workers <- struct{}{}`, stops fetching, and is kicked out of the group after `max.poll.interval.ms`.
5. **Ordering is lost three ways**
   - `Publish` writes a `nil` key, so one order's events land on different partitions. (Modern clients don't round-robin null keys either: they batch them onto one partition at a time with the sticky partitioner, KIP-480/KIP-794. Either way, no per-order ordering.)
   - Goroutine-per-message inside one consumer runs `created`/`paid`/`shipped` for the same order in parallel.
   - `ApplyStatus` is an unconditional `UPDATE orders SET status = $2`. Whichever event lands last wins, so a late `created` moves a shipped order backwards and the customer gets "shipped" before "payment received".
6. **Scaling ceiling, shutdown and observability**
   - `OrderEventsPartitions = 6`, "one per current processor pod": pods beyond 6 sit idle, and adding partitions later remaps keys.
   - `Run` returns on cancel without waiting for in-flight goroutines, and `process` uses `context.Background()`, so handlers and retry sleeps ignore shutdown until SIGKILL.
   - A failed `Fetch` logs and `continue`s with no backoff, so a broker outage becomes a hot loop: millions of fetch attempts a second and a log flood that pins a core per pod.
   - No consumer-lag, retry or DLQ metric.

## How to test it here
Write `pr/review_test.go` in package `orders`, reusing `fakeBroker`, `fakeMailer` and `fakeStore` from `consumer_test.go`. Set `p.backoff = time.Millisecond` so retries are fast. Run from `skill_streak_labs/go/`:

```
go test -race ./01-review-room/12-kafka-order-consumer/...
```

- `TestCommitOnlyAfterProcessingSucceeds` — a store that always fails — after a few attempts, `broker.committed` must be empty. Today it contains offset 0.
- `TestDuplicateDeliverySendsOneEmail` — publish the same event twice — `mailer.count() == 1`. Today: 2.
- `TestPoisonMessagesDoNotStopConsumer` — `concurrency` (2) malformed messages, then one good event — the good one is emailed within 1 s. Today `Run` is stuck on the semaphore.
- `TestPerOrderOrderingUnderConcurrency` — `created`/`paid`/`shipped` for one order, concurrency 4, a store that sleeps 50 ms on `created` — final status `shipped`. Today: `created` (applied as paid, shipped, created).
- `TestPublisherKeysByOrderID` — `string(broker.msgs[0].Key) == "o42"`. Today: empty.
- `TestRun_FetchErrorsBackOff` — a reader whose `Fetch` always returns an error (`log.SetOutput(io.Discard)` for the run); `Run` with a 100 ms context — at most 20 fetches. Today: millions.
- `TestRunReturnsOnlyAfterInFlightWorkSettles` — a mailer that takes 100 ms; cancel while it runs — the mailer must have finished before `Run` returns. Today `Run` returns immediately.

The dual write (#2) lives in checkout and fulfilment, outside this diff; raise it as a design comment rather than a unit test.

## What a good fix looks like
- Commit after successful processing. With concurrency, track the highest contiguous completed offset per partition and commit that.
- Keep the outbox: write the event in the same transaction as the status change and relay it to Kafka (poller-to-Kafka relay or Debezium CDC). The relay is the only publisher.
- Idempotent handler: a `processed_events` table with a unique constraint on (order_id, status) checked in the same transaction as the update, or an email-send ledger keyed the same way.
- Monotonic status: `UPDATE orders SET status = $2 WHERE id = $1 AND status_rank(status) < status_rank($2)` (or a version number), and skip the email when no row changed.
- Retry topic with capped exponential backoff + DLQ; send permanent errors (parse, validation) straight to the DLQ.
- Key = order id. Process sequentially per key (per-partition or per-key queues) and in parallel across keys. Size partitions for peak with headroom (e.g. 1,200/s ÷ per-consumer rate), since adding partitions later remaps keys.
- Pass a cancellable context into `process` and its sleeps; on shutdown stop fetching, wait for in-flight work within the grace period, commit, exit. Export lag per partition, retry and DLQ rates.
- Migration: run poller and consumer in parallel with dedupe, then cut over.

## Review comment drafts
- **blocker**: offsets are committed before handling; a crash or a deploy SIGKILL loses orders.
- **blocker**: dropping the outbox turns "commit + publish" into a dual write; a failed publish after commit loses the event for good.
- **blocker**: redelivery sends duplicate confirmation emails; add dedupe on (order_id, status).
- **major**: one malformed message retries forever, and `concurrency` of them stop the consumer; add a DLQ.
- **major**: nil key + goroutine-per-message + unconditional `UPDATE` = out-of-order emails and statuses that move backwards.
- **major**: 6 partitions caps us at 6 consumers; size for peak.
- **minor**: `Run` doesn't wait for in-flight work and `process` ignores cancellation.
- **minor**: fetch errors retry in a hot loop; back off with jitter.

Verdict: block. As written it loses orders on every deploy and double-sends emails on every redelivery.

## Interview follow-ups
- Exactly-once in Kafka? Idempotent producer + transactions give exactly-once only for Kafka-to-Kafka (read-process-write). External side effects like email need idempotency keys.
- Why keep an outbox once you have Kafka? Because the DB commit and the Kafka write can't share a transaction; the outbox (or CDC on the table) makes the event exactly as durable as the state change.
- How do you handle backpressure? Pause partitions, bound in-flight work.
- How many partitions? Peak throughput ÷ per-consumer throughput, with headroom; increasing later reshuffles keys.
- How do you monitor? Consumer lag per partition, processing latency, retry and DLQ rate.
