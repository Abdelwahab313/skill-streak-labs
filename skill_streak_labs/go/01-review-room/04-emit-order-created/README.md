# Emit order.created when checkout completes

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [pr/](pr/)

_Review Room · distributed · 12 min · 5 issues_

## Scenario
Shipping, email and analytics poll the orders table. The PR publishes `order.created` right after the order is saved so consumers can react instead of polling.

## Issues planted in `pr/`
1. **Dual write that drops events** — the order commits, then `Publish` runs as a separate step, and a publish error is only logged. Every way that second step fails loses the event for good, and the customer has paid for an order shipping never hears about:
   - the broker rejects or times out (every Tuesday's rolling restart);
   - the pod is evicted or crashes between `Commit` and `Publish` (30 s grace, 2,500 orders/s at peak);
   - the client hangs up after the commit: `Publish` gets the request's `ctx`, which is now cancelled, so it fails immediately.
   Retrying inside the handler can't close the gap; the event has to be recorded in the same transaction as the order.
2. **Synchronous publish on the checkout path, no timeout** — `Publish` returns after the broker ack. During leader elections produce latency is several seconds, while checkout has 200 ms left of its 800 ms budget. Checkout p99 blows up every Tuesday, and handlers pile up waiting on Kafka. Moving it to a bare goroutine doesn't fix it: the event is still lost on eviction or error.
3. **No event identity** — today the code never retries, so it is at-most-once. Any fix that stops losing events (outbox relay, retries) is at-least-once, so consumers will see duplicates, and shipping *creates shipments* and email *sends mail*. The payload has no `event_id` to dedupe on. The Kafka producer's idempotence only dedupes the client's own internal retries within one producer session, not a relay that re-sends after a crash.
4. **No partition key** — `key` is `nil`, so one order's events can land on any of the 24 partitions. Ordering in Kafka is per partition only. Once `order.updated` and `order.cancelled` join, shipping can process `cancelled` before `created` and ship a cancelled order. Key every event by order id.
5. **The payload is the internal struct** — `json.Marshal(o)` sends `customer_email` and `shipping_address` (PII) to analytics, which is not allowed to receive PII, plus `fraud_score` (internal model output) and `card_last4` to every consumer. Kafka retention keeps that PII in the log, where an erasure request can't delete it. Struct tags have quietly become a public contract, so any refactor breaks three teams, and there is no `version` or `occurred_at`.

## How to test it here
Write `pr/review_test.go` in package `checkout`, reusing `MemDB` and `MemPublisher`, and run `go test -race ./01-review-room/04-emit-order-created/...` from `skill_streak_labs/go/`. Use an order with an email, an address and a fraud score.
- `TestCheckout_PublishFails_EventStillDelivered` — publisher fails the first call, then succeeds — after `Checkout` (plus one relay pass once the fix exists), the publisher has delivered the order. Fails on the PR: the event is logged and gone.
- `TestCheckout_ClientDisconnectAfterCommit_EventStillDelivered` — wrap `MemDB` so `Commit` cancels the request context; publisher returns `ctx.Err()` when the context is done — the event is still delivered. Fails on the PR.
- `TestCheckout_SlowBroker_CheckoutUnaffected` — publisher blocks on a channel; run `Checkout` in a goroutine — it returns within 200 ms. Fails on the PR.
- `TestEvent_KeyedByOrderID` — `Messages[0].Key == "ord_1"`. Fails on the PR (`nil`).
- `TestEvent_ContractHasIDsAndNoPII` — payload contains none of the email, the address or `fraud_score`, and has `event_id`, `version` and `occurred_at`. Fails on the PR.
- `TestCheckout_Rollback_NoEvent` — **regression guard**, passes today: `ReserveStock` fails — no message published. Keep it so the outbox change doesn't start emitting events for rolled-back orders.
- After the fix: `TestRelay_RedeliveryHasSameEventID` — the relay "crashes" after publishing but before marking the row sent; run it again — both deliveries carry the same `event_id`.

## What a good fix looks like
- Design in 3 lines: insert the order and an `outbox` row (event id, aggregate id, type, versioned payload) in the same transaction; a relay publishes unsent rows keyed by order id and marks them sent; consumers dedupe on `event_id`.
- Checkout no longer talks to Kafka at all, so broker restarts cost outbox lag, not checkout latency. Alert on outbox lag; partition or purge sent rows.
- A versioned contract per event type with only what consumers need: ids, items, totals, `occurred_at`. Analytics gets no PII; shipping reads the address from the orders API or a restricted topic.
- One relay per partition key range (or `ORDER BY id` per order) so the relay itself doesn't reorder an order's events.

## Review comment drafts
- **blocker**: commit-then-publish with the error logged is a dual write. A broker hiccup, an eviction, or the client hanging up after commit (the publish reuses the request `ctx`) loses the event, and shipping never ships a paid order. Use a transactional outbox.
- **blocker**: the payload is our DB struct: customer email and address go to analytics, which must not receive PII, and `fraud_score` goes everywhere. Define a versioned contract per consumer need.
- **major**: publish is synchronous on the checkout path with no timeout; Tuesday leader elections add seconds against a 200 ms remaining budget. The outbox takes Kafka off the request path.
- **major**: no key, so order events spread across partitions; `cancelled` can overtake `created` once those events exist. Key by order id.
- **major**: add a stable `event_id`. Fixing delivery makes it at-least-once, and shipping/email must dedupe.

Verdict: request changes; the dual write and the PII leak are both blockers.

## Interview follow-ups
- Outbox vs CDC (Debezium)? The outbox is explicit and schema-controlled; CDC on the outbox table gives you the relay for free, CDC on the orders table couples consumers to your schema.
- Exactly-once? Not end to end. At-least-once delivery plus idempotent consumers keyed on `event_id` (a processed-ids table updated in the same transaction as the side effect).
- What does Kafka's idempotent producer give you? No duplicates from the producer's own retries within a session. It doesn't help with a relay that re-sends after a crash.
- How do you keep the outbox from growing? Delete or partition sent rows; index unsent rows only.
- What if a consumer needs history? Replay from the retained topic, or bootstrap from a snapshot and then consume.
