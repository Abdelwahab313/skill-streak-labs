# Emit order.created when checkout completes

_Review Room · distributed · 12 min · 5 issues_

## The PR
**checkout: publish order.created**

> Shipping, email and analytics all poll `orders` every 30 s for new rows, and the polling queries are now 18 % of primary CPU. This PR publishes an `order.created` event to Kafka right after the order transaction commits, so they can subscribe instead. I publish only after commit so nobody hears about an order that was rolled back. A publish error is logged rather than failing checkout, because the customer has already paid and I don't want to show them an error. The payload is the order we just saved, so consumers get everything in one message. Added a test that checks the message is published with the right order.

## System context
- **checkout-service** (Node.js 22, TypeScript, KafkaJS-style client), 30 pods. Black Friday peak is 2,500 orders/s; the checkout p99 budget is 800 ms, and 600 ms of it is already spent on payment.
- **Kafka**: a 3-broker cluster with topic `order.created` (24 partitions). The platform team does a rolling broker restart every Tuesday; produce latency spikes to several seconds during leader elections.
- **Consumers**: shipping (creates shipments), email (sends the confirmation), analytics (loads into the warehouse). Over the next quarter, shipping will also consume `order.updated` and `order.cancelled` from the same service.
- **Data rules**: customer email and address are PII; analytics is not allowed to receive PII. `fraudScore` is an internal model output.
- **Pods** are evicted with a 30 s grace period (SIGTERM) during deploys and node scale-down.

## Files changed
- `pr/checkout.ts`: after commit, serialize the order and publish it to `order.created`.
- `pr/memory.ts`: in-memory DB and publisher for tests.
- `pr/checkout.test.ts`: author test.

## Your task
Timebox: 12 minutes. Leave review comments. For each, give:
- severity;
- the failure scenario: which consumer sees what wrong outcome, and when;
- a test that proves it.

Finish with the design you would ask for instead, in 3 lines.

## Rules of the round
- Assume the Kafka client's `publish` resolves after the broker acks.
- The orders DB is Postgres; you may propose tables.
- Run `node --test "01-review-room/04-*/**/*.test.ts"` from `skill_streak_labs/node/`.
