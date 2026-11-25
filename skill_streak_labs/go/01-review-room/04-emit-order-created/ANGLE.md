# Emit order.created when checkout completes: Go angle

Shared brief: [PROBLEM.md](PROBLEM.md)

## Files changed

- `pr/checkout.go`: after commit, marshal the order and publish it to `order.created`.
- `pr/memory.go`: in-memory DB and publisher for tests.
- `pr/checkout_test.go`: author test.

## Run

Run `go test ./01-review-room/04-emit-order-created/...` from `skill_streak_labs/go/`.

## Stack context

The shared brief says this in neutral terms; here is the wording for this stack.

- **checkout-service** (Go), 30 pods. Black Friday peak is 2,500 orders/s; the checkout p99 budget is 800 ms, and 600 ms of it is already spent on payment.
- **Data rules**: customer email and address are PII; analytics is not allowed to receive PII. `fraud_score` is an internal model output.
- Assume the Kafka client's `Publish` is synchronous and returns after the broker acks.
