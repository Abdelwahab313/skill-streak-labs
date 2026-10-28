# Replace the order poller with a Kafka consumer

_Review Room · distributed · 14 min · 6 issues_

## The PR

**Replace order-status poller with Kafka consumer (#3051)**

> On Black Friday the poller fell 40 minutes behind. It reads `order_status_outbox` every 2 seconds, 500 rows at a time, from one pod, and confirmation emails went out late. This PR has checkout and fulfilment publish status changes to a new `order-events` topic, and replaces the poller with a consumer group. We can now scale horizontally by adding pods, and within a pod by raising `concurrency` (Node is async, so one process can have many messages in flight). Each message updates the order's status and sends the customer an email. I tested it end to end locally with three orders and with the in-memory broker in the test. Rollout plan: deploy the consumer with 6 pods, flip publishers over, delete the poller in a week.

## System context

- **Traffic:** 40 status events/s on a normal day, 1,200/s peak on Black Friday (created → paid → shipped, sometimes cancelled). Each customer gets an email per status change.
- **Kafka:** a managed cluster with 3 brokers and replication factor 3. The client library is a consumer-group client with manual `commit`. A consumer that doesn't fetch within `max.poll.interval.ms` (5 min) is kicked out of the group.
- **Store:** Postgres `orders` table; `applyStatus` is `UPDATE orders SET status = $2 WHERE id = $1`.
- **Mailer:** an external email provider, p99 of 800 ms, with occasional 5xx responses.
- **Runtime:** Node 22, one process per pod.
- **Deploy:** Kubernetes rolling deploys several times a day. Pods get SIGTERM and 30 s of grace; the entrypoint aborts the `AbortController` passed to `run` on SIGTERM and exits when `run` resolves.
- **SLA:** the confirmation email goes out within 2 minutes of the status change. Customers file tickets on duplicate or out-of-order emails ("your order shipped" before "payment received").

## Files changed

- `pr/consumer.ts`: the consumer-group processor (fetch, commit, in-flight limit, retry, handle).
- `pr/producer.ts`: the publisher used by checkout and fulfilment, plus the topic config constants.
- `pr/consumer.test.ts`: an in-memory broker and the author's end-to-end test.

## Your task

Timebox: **14 minutes**. Leave review comments on the PR. For each one, give:

1. Severity (`blocker` / `major` / `minor` / `nit`).
2. The concrete failure scenario: what event sequence, deploy or crash triggers it, and what the customer sees.
3. A test (name + setup + assertion) that fails on this code and would pass after your fix.

Then write `pr/review.test.ts` reusing the fakes, and run from `skill_streak_labs/node/`:

```
node --test "01-review-room/12-*/**/*.test.ts"
```

Confirm your tests fail on the code as submitted.

## Rules of the round

- Review the code as submitted, including the rollout plan in the description.
- Rank by impact on customers (lost or duplicate emails, wrong order status) first.
- Name the delivery guarantee the code actually gives versus the one the author assumes.
- Answers and notes are in [README.md](README.md). Open it only after you've written your review.
