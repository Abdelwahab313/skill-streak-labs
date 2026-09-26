---
lesson: nestjs-BR-03-scaling-what-breaks
title: "Scaling & CQRS: what breaks"
skill: nestjs
track: advanced
level: BR
status: verified
version-pin: "NestJS 12.x (Node 22)"
question-count: 10
updated: 2026-09-26
---

## nestjs-BR-03-scaling-what-breaks-q01

```yaml
id: nestjs-BR-03-scaling-what-breaks-q01
skill: nestjs
level: BR
lesson: nestjs-BR-03-scaling-what-breaks
format: what-breaks
difficulty: 4
trap: true
tags: [scheduling, horizontal-scaling, cron]
source: https://docs.nestjs.com/application/task-scheduling
last-verified: 2026-09-26
status: verified
```

### Stem

The API scales from 1 to 3 replicas for a sale. It also hosts the nightly
invoice export. What breaks at 02:00?

### Scenario

```ts
@Injectable()
export class InvoicesJob {
  @Cron('0 2 * * *')
  async exportInvoices() { await this.exporter.run(); }
}
```

### Options

- A) Nothing; `ScheduleModule` elects one leader among the replicas itself
- B) The job runs three times: every replica fires its own scheduler timer
- C) The job never runs, since cron timers are disabled behind a balancer
- D) The job runs once, on whichever replica last received an HTTP request

### Answer

B

### Why

"The scheduler runs every job in every process of your application. With
three instances … a job scheduled with `@Cron('0 2 * * *')` runs three times a
night" (real run: an `@Interval` fired in both of two app instances). The docs'
fix is `@OnOneInstance()` from `@nestjs/locks`, which takes a lease in a
shared store. For the probe: a run longer than its interval also needs
`@WithoutOverlapping()`, which "skips a tick while the previous run is still
going".

### Why not

- A) There is no built-in leader election.
- C) Timers run in every process regardless of load balancing.
- D) Scheduling has no link to HTTP traffic.

### Probe

With `@OnOneInstance()` in place, what else goes wrong if the export
sometimes takes longer than the time between two ticks?

## nestjs-BR-03-scaling-what-breaks-q02

```yaml
id: nestjs-BR-03-scaling-what-breaks-q02
skill: nestjs
level: BR
lesson: nestjs-BR-03-scaling-what-breaks
format: predict-output
difficulty: 5
trap: true
tags: [cqrs, event-bus, ordering]
source: https://docs.nestjs.com/recipes/cqrs
last-verified: 2026-09-26
status: verified
```

### Stem

`PlaceOrderHandler` logs `saved`, publishes `OrderPlaced`, logs `published`
and returns `'ok'`. `EmailHandler` awaits 50 ms then logs `email-sent`;
`StockHandler` logs `stock-throws` and throws synchronously. What is logged
once everything settles?

### Code

```ts
const res = await commandBus.execute(new PlaceOrder('o1'));
log.push('execute resolved:' + res);
await sleep(100);
console.log(log.join(' > '));
```

### Answer

`saved > stock-throws > published > execute resolved:ok > email-sent`

### Why

`publish()` invokes each handler right away, so synchronous code runs before
`publish()` returns, but nothing awaits the handlers: the command resolves
`'ok'` before the email is sent, and the stock failure never reaches it (it
went to the `UnhandledExceptionBus`). For the probe: the client got success
while stock was never reserved, so handler outcomes have to be tracked, e.g.
through a saga or a reconciler.

### Verified-output

```text
saved > stock-throws > published > execute resolved:ok > email-sent
```

docker node:22 (v22.23.3), @nestjs/cqrs 12.0.0, @nestjs/core 12.1.0

### Probe

The API answered 201 for order o1. Which part of the system knows the stock
was never reserved?

## nestjs-BR-03-scaling-what-breaks-q03

```yaml
id: nestjs-BR-03-scaling-what-breaks-q03
skill: nestjs
level: BR
lesson: nestjs-BR-03-scaling-what-breaks
format: what-breaks
difficulty: 4
tags: [cqrs, event-handlers, error-handling]
source: https://docs.nestjs.com/recipes/cqrs
last-verified: 2026-09-26
status: verified
```

### Stem

`ReserveStockHandler` calls a flaky inventory API and sometimes throws. Nobody
subscribes to `UnhandledExceptionBus`. What does the business see?

### Scenario

```ts
@EventsHandler(OrderPlaced)
export class ReserveStockHandler implements IEventHandler<OrderPlaced> {
  async handle(e: OrderPlaced) { await this.inventory.reserve(e.orderId); }
}
```

### Options

- A) Orders succeed while some stock is never reserved, with only a log line
- B) The event is retried by `EventBus` until the inventory call finally succeeds
- C) The order request fails with 500, so the customer can retry at once
- D) The process exits on the first failure, since the handler threw

### Answer

A

### Why

"Event handlers are executed asynchronously … If an exception isn't handled,
the `EventBus` logs it, creates an `UnhandledExceptionInfo` object, and pushes
it to the `UnhandledExceptionBus`" (real run: the command resolved `ok`; the
error appeared only on that bus). For the probe: subscribe to the bus for
alerting at minimum, and move the reservation behind a durable queue with
retries so a flaky call is retried rather than lost.

### Why not

- B) `EventBus` has no retry.
- C) The command resolves before and independently of handler failures.
- D) By default the error is published, not rethrown.

### Probe

What is the smallest change that turns silent failures into retried work?

## nestjs-BR-03-scaling-what-breaks-q04

```yaml
id: nestjs-BR-03-scaling-what-breaks-q04
skill: nestjs
level: BR
lesson: nestjs-BR-03-scaling-what-breaks
format: what-breaks
difficulty: 5
trap: true
variant-of: nestjs-BR-03-scaling-what-breaks-q03
tags: [cqrs, rethrow-unhandled, process-crash]
source: https://docs.nestjs.com/recipes/cqrs
last-verified: 2026-09-26
status: verified
```

### Stem

To "make failures visible to the caller", a PR turns on `rethrowUnhandled`.
What happens the next time `ReserveStockHandler` throws?

### Scenario

```ts
CqrsModule.forRoot({ rethrowUnhandled: true })
```

### Options

- A) The command's `execute()` rejects, and the client receives a 500 error
- B) The error is rethrown outside any caller, as an `uncaughtException`
- C) The handler is retried once, and then the error goes to the bus as before
- D) Nothing changes, since the option only affects errors thrown by sagas

### Answer

B

### Why

The option makes handler errors "rethrown instead of being published", but
the handler still runs detached from the command (real run: `execute()` still
resolved `ok`, and the error surfaced as `uncaughtException`). Without a
process-level handler, Node exits on an uncaught exception, so one flaky
dependency now kills in-flight requests on that replica. For the probe:
if the caller must know, do the work in the command handler (or await it)
instead of in an event handler.

### Why not

- A) The command promise had already resolved.
- C) There is no retry in either mode.
- D) It applies to event handlers as well as sagas.

### Probe

The product owner insists the client must see stock failures. Where should
the reservation live instead?

## nestjs-BR-03-scaling-what-breaks-q05

```yaml
id: nestjs-BR-03-scaling-what-breaks-q05
skill: nestjs
level: BR
lesson: nestjs-BR-03-scaling-what-breaks
format: what-breaks
difficulty: 4
tags: [dual-write, events, reliability]
source: https://docs.nestjs.com/reliability/outbox
last-verified: 2026-09-26
status: verified
```

### Stem

The order service commits the order, then emits `OrderPlaced` with
`ClientProxy.emit()`. A deploy kills the pod between the two lines. What is
the state afterwards?

### Scenario

```ts
await this.orders.save(order);          // committed
this.client.emit('OrderPlaced', order); // pod killed before this runs
```

### Options

- A) Nest replays the event on restart from its in-memory publish queue
- B) The broker holds the event, since `emit()` was already scheduled
- C) The save is rolled back, since the event emission never completed
- D) The order exists, but no email, stock or analytics ever sees it

### Answer

D

### Why

"Saving the order and publishing the event are two writes to two different
systems, and no transaction spans both … the order exists but `OrderPlaced`
is lost." The docs name `ClientProxy.emit()`, `EventEmitter2` and the CQRS
`EventBus`, which "all publish from memory, so they all have it". For the
probe: an outbox relay retries, so consumers must dedupe by message id (the
docs' inbox).

### Why not

- A) Nothing in memory survives the process.
- B) The emit never ran, so the broker never saw it.
- C) The commit had already happened.

### Probe

Once you add retries to publishing, what new failure do consumers have to
handle?

## nestjs-BR-03-scaling-what-breaks-q06

```yaml
id: nestjs-BR-03-scaling-what-breaks-q06
skill: nestjs
level: BR
lesson: nestjs-BR-03-scaling-what-breaks
format: mcq
difficulty: 5
tags: [outbox, dual-write, idempotency]
source: https://docs.nestjs.com/reliability/outbox
last-verified: 2026-09-26
status: verified
```

### Stem

You chose a transactional outbox over "commit, then publish with 3 retries".
Which argument defends it against the retry design?

### Options

- A) Retries can't cover a crash before publish, and resend after a timeout
- B) An outbox removes the need for consumers to handle any duplicate messages
- C) An outbox publishes faster, since writes go to the broker in batches
- D) Retries need a message broker, while an outbox works with none at all

### Answer

A

### Why

A crash between commit and publish leaves nothing to retry, and "a timeout
after a successful send looks like a failure, so the retry sends it again".
The outbox "inserts the message into an outbox table in the same database
transaction as the order, so both commit or neither does". For the probe:
it still delivers at least once, so "each consumer keeps an inbox of the
message ids it has processed and skips repeats".

### Why not

- B) Relay retries mean consumers can still see a message twice.
- C) Latency is not the argument; the relay adds a hop.
- D) The relay still publishes to a transport.

### Probe

Does the outbox give exactly-once delivery? If not, what closes the gap?

## nestjs-BR-03-scaling-what-breaks-q07

```yaml
id: nestjs-BR-03-scaling-what-breaks-q07
skill: nestjs
level: BR
lesson: nestjs-BR-03-scaling-what-breaks
format: order-steps
difficulty: 4
tags: [outbox, inbox, reliability]
source: https://docs.nestjs.com/reliability/outbox
last-verified: 2026-09-26
status: verified
```

### Stem

Order the life of one `OrderPlaced` message with an outbox and an inbox.

### Steps

- A) The relay publishes the committed message and retries on failure
- B) The order row and the outbox row commit in one transaction
- C) The consumer checks its inbox for the message id and skips repeats
- D) The consumer handles the message and records the id in its inbox
- E) The API begins a transaction and inserts the order row

### Answer

E, B, A, C, D

### Why

The outbox row commits "in the same database transaction as the order", a
relay "then publishes committed messages" with retries, and because retries
mean "a consumer can see a message twice", each consumer checks and then
records the id in its inbox. For the probe: the handler's side effect and the
inbox insert should commit together, or a crash between them causes a repeat.

### Probe

Why should the consumer's own write and its inbox insert share a
transaction?

## nestjs-BR-03-scaling-what-breaks-q08

```yaml
id: nestjs-BR-03-scaling-what-breaks-q08
skill: nestjs
level: BR
lesson: nestjs-BR-03-scaling-what-breaks
format: what-breaks
difficulty: 4
tags: [caching, horizontal-scaling, consistency]
source: https://docs.nestjs.com/data/caching
last-verified: 2026-09-26
status: verified
```

### Stem

Profiles are cached with `CacheModule.register({ ttl: 300000 })` and
invalidated with `cache.del(key)` on update. The API now runs 4 replicas
round-robin. What does a user see after changing their name?

### Scenario

```ts
await this.users.update(id, dto);
await this.cache.del(`profile:${id}`);
```

### Options

- A) The new name everywhere, as `del()` is broadcast to every replica
- B) The new name, since Nest disables caching when replicas are detected
- C) An error on the other replicas, since their cache key was deleted
- D) Old and new names alternating for up to 5 minutes as replicas differ

### Answer

D

### Why

"By default, everything is stored in memory", so each replica has its own
cache and `del()` clears only the local one; the other three serve the old
profile until their TTL expires. Keyv lets you switch to a shared store such as
Redis. For the probe: a shared store fixes invalidation, but it turns every
read into a network hop and adds a dependency.

### Why not

- A) An in-memory store has no cross-process broadcast.
- B) Nest has no notion of replicas.
- C) Deleting a key only affects the local cache.

### Probe

What do you give up by moving the cache to Redis, and when is a short TTL
the better fix?

## nestjs-BR-03-scaling-what-breaks-q09

```yaml
id: nestjs-BR-03-scaling-what-breaks-q09
skill: nestjs
level: BR
lesson: nestjs-BR-03-scaling-what-breaks
format: what-breaks
difficulty: 5
tags: [cqrs, read-models, horizontal-scaling]
source: https://docs.nestjs.com/reliability/outbox
last-verified: 2026-09-26
status: verified
```

### Stem

An in-memory leaderboard (read model) is updated by an `@EventsHandler` on
the CQRS `EventBus`. With 3 replicas, what do users see?

### Scenario

```ts
@EventsHandler(ScoreRecorded)
export class LeaderboardProjection implements IEventHandler<ScoreRecorded> {
  handle(e: ScoreRecorded) { this.board.add(e.userId, e.points); } // in-memory
}
```

### Options

- A) One board, since `EventBus` fans out events to every replica in the cluster
- B) One board, since the load balancer pins users to the replica that wrote
- C) Three boards, each with only the scores its own replica happened to take
- D) No board, since in-memory projections are rejected when replicas run

### Answer

C

### Why

The CQRS `EventBus` publishes from memory to handlers in the same process
(real run: a command on one app instance triggered no handler in a second
instance), so each replica projects only the writes it served. For the probe:
publish through an outbox relay to a broker, and keep the read model in a
shared store built by a single consumer group.

### Why not

- A) The bus is in-process only.
- B) Stickiness does not merge other users' scores.
- D) Nothing detects or blocks it; the boards just diverge.

### Probe

How would you rebuild a correct shared leaderboard after the incident?

## nestjs-BR-03-scaling-what-breaks-q10

```yaml
id: nestjs-BR-03-scaling-what-breaks-q10
skill: nestjs
level: BR
lesson: nestjs-BR-03-scaling-what-breaks
format: mcq
difficulty: 4
tags: [bullmq, job-schedulers, horizontal-scaling]
source: https://docs.bullmq.io/guide/job-schedulers
last-verified: 2026-09-26
status: verified
```

### Stem

You moved the nightly export from `@Cron()` to a BullMQ job scheduler that
every replica upserts at boot with the id `'export'`. Which property defends
this on 3 replicas?

### Options

- A) BullMQ elects one replica to own the scheduler and runs the job there
- B) Each replica keeps its own scheduler, but workers skip duplicate names
- C) Redis blocks the second and third upserts with a unique constraint error
- D) Upserting one id stores one scheduler, and one worker takes each job

### Answer

D

### Why

Upsert "ensures the scheduler is updated or created without duplications",
so three replicas still leave one schedule in Redis, and each produced job is
claimed by exactly one worker (real run: two instances upserting `'export'`
left 1 scheduler; each run went to one worker). For the probe: the schedule
lives in Redis, so an empty restore deletes it; nothing runs at 02:00 until
some process upserts it again, which is why the upsert should run at every
boot (or on a periodic check), not once at deploy time.

### Why not

- A) There is no replica ownership; workers compete for jobs.
- B) There is one scheduler, and jobs are claimed, not filtered by name.
- C) An upsert of an existing id updates it; nothing fails.

### Probe

Redis is restored from an empty snapshot at 01:00. Does the 02:00 export
still run?
