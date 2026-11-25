# Replace the order poller with a Kafka consumer: Node.js angle

Shared brief: [PROBLEM.md](PROBLEM.md)

## Files changed

- `pr/consumer.ts`: the consumer-group processor (fetch, commit, in-flight limit, retry, handle).
- `pr/producer.ts`: the publisher used by checkout and fulfilment, plus the topic config constants.
- `pr/consumer.test.ts`: an in-memory broker and the author's end-to-end test.

## Run

Then write `pr/review.test.ts` reusing the fakes, and run from `skill_streak_labs/node/`:

```
node --test "01-review-room/12-*/**/*.test.ts"
```

## Stack context

The shared brief says this in neutral terms; here is the wording for this stack.

> On Black Friday the poller fell 40 minutes behind. It reads `order_status_outbox` every 2 seconds, 500 rows at a time, from one pod, and confirmation emails went out late. This PR has checkout and fulfilment publish status changes to a new `order-events` topic, and replaces the poller with a consumer group. We can now scale horizontally by adding pods, and within a pod by raising `concurrency` (Node is async, so one process can have many messages in flight). Each message updates the order's status and sends the customer an email. I tested it end to end locally with three orders and with the in-memory broker in the test. Rollout plan: deploy the consumer with 6 pods, flip publishers over, delete the poller in a week.
- **Kafka:** a managed cluster with 3 brokers and replication factor 3. The client library is a consumer-group client with manual `commit`. A consumer that doesn't fetch within `max.poll.interval.ms` (5 min) is kicked out of the group.
- **Store:** Postgres `orders` table; `applyStatus` is `UPDATE orders SET status = $2 WHERE id = $1`.
- **Runtime:** Node 22, one process per pod.
- **Deploy:** Kubernetes rolling deploys several times a day. Pods get SIGTERM and 30 s of grace; the entrypoint aborts the `AbortController` passed to `run` on SIGTERM and exits when `run` resolves.
