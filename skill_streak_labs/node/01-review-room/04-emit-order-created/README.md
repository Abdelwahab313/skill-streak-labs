# Emit order.created when checkout completes

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [pr/](pr/)

_Review Room · distributed · 12 min · 5 issues_

## Scenario
Shipping, email and analytics poll the orders table. The PR publishes `order.created` right after the order is saved so consumers can react instead of polling.

## Issues planted in `pr/`
1. **Dual write that drops events** — the order commits, then `publisher.publish` runs as a separate step, and a rejection is only logged. Every way that second step fails loses the event for good, and the customer has paid for an order shipping never hears about:
   - the broker rejects or times out (every Tuesday's rolling restart);
   - the pod is evicted or crashes between `commit` and `publish` (30 s grace, 2,500 orders/s at peak).
   Retrying inside the handler can't close the gap; the event has to be recorded in the same transaction as the order.
2. **Awaited publish on the checkout path, no timeout** — `publish` resolves after the broker ack, and no `AbortSignal` bounds it. During leader elections produce latency is several seconds, while checkout has 200 ms left of its 800 ms budget. Checkout p99 blows up every Tuesday, and requests pile up waiting on Kafka. Switching to a floating `void publisher.publish(...)` is not the fix: the event is still lost on eviction, and an unobserved rejection triggers `unhandledRejection`, which exits the process by default since Node 15.
3. **No event identity** — today the code never retries, so it is at-most-once. Any fix that stops losing events (outbox relay, retries) is at-least-once, so consumers will see duplicates, and shipping *creates shipments* and email *sends mail*. The payload has no `eventId` to dedupe on. The Kafka producer's idempotence only dedupes the client's own internal retries within one producer session, not a relay that re-sends after a crash.
4. **No partition key** — `key` is `null`, so one order's events can land on any of the 24 partitions. Ordering in Kafka is per partition only. Once `order.updated` and `order.cancelled` join, shipping can process `cancelled` before `created` and ship a cancelled order. Key every event by order id.
5. **The payload is the internal object** — `JSON.stringify(order)` sends `customerEmail` and `shippingAddress` (PII) to analytics, which is not allowed to receive PII, plus `fraudScore` (internal model output) and `cardLast4` to every consumer. Kafka retention keeps that PII in the log, where an erasure request can't delete it. The internal `Order` type has quietly become a public contract, so any refactor breaks three teams, and there is no `version` or `occurredAt`.

## How to test it here
Write `pr/review.test.ts` (`node:test`, reusing `MemDB` and `MemPublisher`; a slow or failing publisher is a 3-line fake) and run `node --test "01-review-room/04-*/**/*.test.ts"` from `skill_streak_labs/node/`. Use an order with an email, an address and a fraud score.
- `checkout: publish failure does not lose the event` — publisher rejects the first call, then succeeds — after `checkout` (plus one relay pass once the fix exists), the publisher has delivered the order. Fails on the PR: the event is logged and gone.
- `checkout: slow broker does not slow checkout` — publisher awaits `setTimeout(5000)` from `node:timers/promises` with an `AbortSignal` the test aborts at the end — `Promise.race` against a 200 ms timer shows `checkout` resolving first. Fails on the PR.
- `event: keyed by order id` — `messages[0].key?.toString() === 'ord_1'`. Fails on the PR (`null`).
- `event: contract has ids and no PII` — payload contains none of the email, the address or `fraudScore`, and has `eventId`, `version` and `occurredAt`. Fails on the PR.
- `checkout: rollback emits nothing` — **regression guard**, passes today: `reserveStock` rejects — no message published. Keep it so the outbox change doesn't start emitting events for rolled-back orders.
- After the fix: `relay: redelivery has the same event id` — the relay "crashes" after publishing but before marking the row sent; run it again — both deliveries carry the same `eventId`.

## What a good fix looks like
- Design in 3 lines: insert the order and an `outbox` row (event id, aggregate id, type, versioned payload) in the same transaction; a relay publishes unsent rows keyed by order id and marks them sent; consumers dedupe on `eventId`.
- Checkout no longer talks to Kafka at all, so broker restarts cost outbox lag, not checkout latency. Alert on outbox lag; partition or purge sent rows; let the relay finish its batch on SIGTERM.
- A versioned contract per event type with only what consumers need: ids, items, totals, `occurredAt`. Analytics gets no PII; shipping reads the address from the orders API or a restricted topic.
- One relay per partition key range (or `ORDER BY id` per order) so the relay itself doesn't reorder an order's events.

## Review comment drafts
- **blocker**: commit-then-publish with the rejection logged is a dual write. A broker hiccup or an eviction between the two steps loses the event, and shipping never ships a paid order. Use a transactional outbox.
- **blocker**: the payload is our DB object: customer email and address go to analytics, which must not receive PII, and `fraudScore` goes everywhere. Define a versioned contract per consumer need.
- **major**: `publish` is awaited on the checkout path with no timeout; Tuesday leader elections add seconds against a 200 ms remaining budget. The outbox takes Kafka off the request path; a floating promise does not.
- **major**: `key` is `null`, so order events spread across partitions; `cancelled` can overtake `created` once those events exist. Key by order id.
- **major**: add a stable `eventId`. Fixing delivery makes it at-least-once, and shipping/email must dedupe.

Verdict: request changes; the dual write and the PII leak are both blockers.

## Interview follow-ups
- Outbox vs CDC (Debezium)? The outbox is explicit and schema-controlled; CDC on the outbox table gives you the relay for free, CDC on the orders table couples consumers to your schema.
- Exactly-once? Not end to end. At-least-once delivery plus idempotent consumers keyed on `eventId` (a processed-ids table updated in the same transaction as the side effect).
- What does Kafka's idempotent producer give you? No duplicates from the producer's own retries within a session. It doesn't help with a relay that re-sends after a crash.
- How do you keep the outbox from growing? Delete or partition sent rows; index unsent rows only.
- Node-specific: why not `void publisher.publish(...)`? The rejection goes unobserved, `unhandledRejection` exits the process by default, and the event is still lost on shutdown.
