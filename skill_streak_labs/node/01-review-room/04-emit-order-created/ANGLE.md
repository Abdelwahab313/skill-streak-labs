# Emit order.created when checkout completes: Node.js angle

Shared brief: [PROBLEM.md](PROBLEM.md)

## Files changed

- `pr/checkout.ts`: after commit, serialize the order and publish it to `order.created`.
- `pr/memory.ts`: in-memory DB and publisher for tests.
- `pr/checkout.test.ts`: author test.

## Run

Run `node --test "01-review-room/04-*/**/*.test.ts"` from `skill_streak_labs/node/`.

## Stack context

The shared brief says this in neutral terms; here is the wording for this stack.

- **checkout-service** (Node.js 22, TypeScript, KafkaJS-style client), 30 pods. Black Friday peak is 2,500 orders/s; the checkout p99 budget is 800 ms, and 600 ms of it is already spent on payment.
- **Data rules**: customer email and address are PII; analytics is not allowed to receive PII. `fraudScore` is an internal model output.
- **Pods** are evicted with a 30 s grace period (SIGTERM) during deploys and node scale-down.
- Assume the Kafka client's `publish` resolves after the broker acks.
