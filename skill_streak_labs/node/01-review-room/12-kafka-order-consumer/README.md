# Replace the order poller with a Kafka consumer

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [pr/](pr/)

_Review Room · distributed · 14 min · 6 issues_

## Scenario
Black Friday overwhelmed the polling order processor (40 minutes behind, late confirmation emails). PR replaces the poller with a Kafka consumer to scale horizontally.

## Issues planted in `pr/`
1. **Commit before processing** — `run` awaits `commit(msg)` right after `fetch`, before `process` even starts; a crash, OOM or deploy mid-processing loses the order (at-most-once).
2. **The outbox is gone: dual write on the publish side** — `Publisher` "replaces the INSERT into `order_status_outbox`". Checkout and fulfilment now commit the DB transaction and then `await publish(...)` as a separate step. If the publish rejects, times out or the process dies between the two, the status change is committed and the event never exists: no downstream update, no email, nothing to replay. The outbox made "state change + event" atomic; keep it and relay from it (or use CDC) instead of publishing inline.
3. **Non-idempotent side effects** — `applyStatus` + `sendOrderUpdate` have no dedupe by (order id, status); any redelivery (rebalance, producer retry, replay after the fix to #1) sends duplicate emails.
4. **Poison message retried forever** — `process` loops with a fixed 1 s sleep and no attempt cap or DLQ; a malformed payload (`JSON.parse` failure is permanent) holds an in-flight slot forever, and after `concurrency` poison messages `run` waits in `acquire()` forever and the consumer stops fetching (then gets kicked from the group after `max.poll.interval.ms`).
5. **Ordering is lost three ways**
   - `publish` writes a `null` key, so one order's events land on different partitions and arrive out of order even with `concurrency = 1`. (Modern clients don't round-robin null keys either: they batch them onto one partition at a time with the sticky partitioner, KIP-480/KIP-794. Either way, no per-order ordering.)
   - Up to `concurrency` messages for the same order run interleaved across `await`s, so `paid` can finish before `created`.
   - `applyStatus` is an unconditional `UPDATE orders SET status = $2`. The last write wins, so a late `created` moves a shipped order backwards.
6. **Scaling ceiling, shutdown and observability**
   - The topic is fixed at 6 partitions, "one per current pod": pods beyond 6 sit idle, and adding partitions later remaps keys.
   - `run` returns on abort without awaiting in-flight `process` promises (fire-and-forget `this.process(msg).finally(...)`); `process` takes no `AbortSignal`, so retry sleeps keep the event loop alive past SIGTERM until the pod is SIGKILLed mid-handler.
   - A failed `fetch` logs and `continue`s with no backoff, so a broker outage becomes a hot loop: thousands of fetch attempts and `console.error` lines a second per pod. If a client ever rejects without real I/O, the loop runs on microtasks only and starves the event loop, so even the SIGTERM handler can't run.
   - No consumer-lag, retry or DLQ metric.

## How to test it here
Write `pr/review.test.ts`, copying the fakes (`FakeBroker`, `FakeMailer`, `FakeStore`) from `consumer.test.ts`; it exports nothing, and importing a test file would also run its tests. Force interleaving deterministically by making fake `applyStatus` await `setImmediate()` (or a per-status delay). Run `node --test "01-review-room/12-*/**/*.test.ts"`.
- `test('message committed only after processing succeeds')` — store throws once — assert `broker.committed` doesn't contain the offset until the retry succeeds.
- `test('duplicate delivery sends one email')` — publish the same event twice — `mailer.sent.length === 1`.
- `test('poison message goes to DLQ and the partition continues')` — bad JSON then a good event — good processed within 1 s, DLQ fake has the bad one.
- `test('poison messages do not stop the consumer')` — `concurrency` bad messages then one good — good processed within 1 s (fails: `run` hangs in `acquire`).
- `test('per-order ordering under concurrency')` — created/paid/shipped for one order, fake store delays `created` — final status `shipped`, emails in order.
- `test('publisher keys by order id')` — fake writer records key — `key.toString() === order_id`.
- `test('fetch errors back off')` — a reader whose `fetch` awaits `setImmediate()` and then rejects; abort after 100 ms — at most 20 fetches (the PR makes thousands).
- `test('run resolves only after in-flight work settles')` — abort while a handler is pending — assert handler finished (or was cancelled via signal) before `run` resolves.

## What a good fix looks like
- Commit after successful processing (track the highest contiguous completed offset per partition); idempotent handler (processed-events table / unique constraint on (order_id, status)).
- Keep the outbox: write the event in the same transaction as the status change and relay it to Kafka (relay process or Debezium CDC). The relay is the only publisher.
- Monotonic status: `UPDATE orders SET status = $2 WHERE id = $1 AND status_rank(status) < status_rank($2)` (or a version number), and skip the email when no row changed.
- Retry topic with capped exponential backoff + DLQ; classify permanent errors (parse/validation) and send straight to DLQ.
- Key = order id; process sequentially per key (per-partition or per-key queue) and parallelise across keys; partitions sized for peak.
- Pass the `AbortSignal` into `process`/`sleep`; on shutdown stop fetching, await in-flight promises (bounded by the grace period), commit, then exit. Lag and DLQ-rate metrics.
- Migration: run poller and consumer in parallel with dedupe, then cut over.

## Review comment drafts
- **blocker**: Offsets committed before handling; crash or deploy = lost orders.
- **blocker**: Dropping the outbox turns "commit + publish" into a dual write; a failed publish after commit loses the event for good.
- **blocker**: Redelivery will send duplicate confirmation emails; add dedupe.
- **major**: One malformed message retries forever, and `concurrency` of them stop the consumer; add DLQ.
- **major**: `null` key + in-process concurrency + unconditional `UPDATE` = out-of-order emails and statuses that move backwards.
- **major**: 6 partitions caps us at 6 consumers — size for peak.
- **minor**: `run` doesn't wait for in-flight work and `process` ignores the abort signal.
- **minor**: fetch errors retry in a hot loop; back off with jitter.

Verdict: block. As written it loses orders on every deploy and double-sends emails on every redelivery.

## Interview follow-ups
- Exactly-once in Kafka? Idempotent producer + transactions give exactly-once only for Kafka-to-Kafka (read-process-write); external side effects need idempotency.
- Why keep an outbox once you have Kafka? The DB commit and the Kafka write can't share a transaction; the outbox (or CDC on the table) makes the event exactly as durable as the state change.
- Node is single-threaded — why can ordering still break? Because every `await` yields; two messages for the same order interleave at I/O boundaries.
- How do you handle backpressure? Pause partitions, bound in-flight work.
- How many partitions? Peak throughput ÷ per-consumer throughput, with headroom; increasing later reshuffles keys.
- How do you monitor? Consumer lag per partition, processing latency, DLQ rate.
