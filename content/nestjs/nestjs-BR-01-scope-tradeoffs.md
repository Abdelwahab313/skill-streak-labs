---
lesson: nestjs-BR-01-scope-tradeoffs
title: "Request context: scope tradeoffs"
skill: nestjs
track: core-architecture
level: BR
status: verified
version-pin: "NestJS 12.x (Node 22)"
question-count: 10
updated: 2026-09-26
---

## nestjs-BR-01-scope-tradeoffs-q01

```yaml
id: nestjs-BR-01-scope-tradeoffs-q01
skill: nestjs
level: BR
lesson: nestjs-BR-01-scope-tradeoffs
format: mcq
difficulty: 4
tags: [request-scope, async-local-storage, architecture]
source: https://docs.nestjs.com/fundamentals/injection-scopes
last-verified: 2026-09-26
status: verified
```

### Stem

Services across 20 controllers must stamp the caller's user id on audit rows.
The p99 budget is tight, and the same services also run inside WebSocket
gateways. You chose an `AsyncLocalStorage` store over a `Scope.REQUEST`
`AuditContext`. Which argument best defends that choice?

### Options

- A) Request scope bubbles up, so dependent controllers get rebuilt per request
- B) Reading a value from ALS is faster than reading a field on an instance
- C) ALS carries the store into other processes, such as the BullMQ queue workers
- D) Request-scoped providers cannot read headers such as `x-user-id` at all

### Answer

A

### Why

Request scope "bubbles up the injection chain": everything that depends on
`AuditContext` becomes request-scoped, so most controllers and services are
constructed and garbage-collected per request, and gateways, which "must act
as singletons", should not use request-scoped providers. An ALS store keeps
every provider a singleton. For the probe: a middleware-mounted store only
exists for HTTP; a queue consumer sees no store (real run: `worker:undefined`),
so the id has to travel in the job data and be re-entered with `als.run()` in
the consumer.

### Why not

- B) Reads are cheap either way; the cost is instance churn, not lookup.
- C) ALS is per process; the worker saw no store at all.
- D) A request-scoped provider can inject `REQUEST` and read any header.

### Probe

What if the same audit id must also appear on rows written by BullMQ
consumers that the request enqueued?

## nestjs-BR-01-scope-tradeoffs-q02

```yaml
id: nestjs-BR-01-scope-tradeoffs-q02
skill: nestjs
level: BR
lesson: nestjs-BR-01-scope-tradeoffs
format: predict-output
difficulty: 4
tags: [request-scope, scope-bubbling, performance]
source: https://docs.nestjs.com/fundamentals/injection-scopes
last-verified: 2026-09-26
status: verified
```

### Stem

Only `Ctx` is `Scope.REQUEST`. The chain is `C2 → Service2 → Repo → Ctx`,
and `C2` also injects the unrelated singleton `Unrelated`. Each constructor
bumps `counts[name]`. After three requests (counters reset after bootstrap),
what is printed?

### Code

```ts
@Injectable({ scope: Scope.REQUEST }) class Ctx { constructor(@Inject(REQUEST) r) { bump('Ctx'); } }
@Injectable() class Repo { constructor(c: Ctx) { bump('Repo'); } }
@Injectable() class Service2 { constructor(r: Repo) { bump('Service2'); } }
@Injectable() class Unrelated { constructor() { bump('Unrelated'); } }
@Controller('c') class C2 { constructor(s: Service2, u: Unrelated) { bump('C2'); } @Get() g() { return 'ok'; } }

for (let i = 0; i < 3; i++) await fetch(url + '/c');
console.log(JSON.stringify(counts));
```

### Answer

`{"Ctx":3,"Repo":3,"Service2":3,"C2":3}`

### Why

One request-scoped leaf makes every class on the path to the controller
request-scoped, so four objects are built per request, while `Unrelated`
stays a singleton. For the probe: marking `Ctx` durable with a per-tenant
`ContextIdStrategy` makes the whole chain durable, so it is built once per
tenant instead of once per request, as long as nothing else in the chain is
non-durable request-scoped.

### Verified-output

```text
{"Ctx":3,"Repo":3,"Service2":3,"C2":3}
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3

### Probe

What changes if `Ctx` only depends on the tenant, and you mark it
`durable: true` behind a per-tenant strategy?

## nestjs-BR-01-scope-tradeoffs-q03

```yaml
id: nestjs-BR-01-scope-tradeoffs-q03
skill: nestjs
level: BR
lesson: nestjs-BR-01-scope-tradeoffs
format: what-breaks
difficulty: 5
trap: true
tags: [async-local-storage, shared-state, tenant-isolation]
source: https://nodejs.org/api/async_context.html#class-asynclocalstorage
last-verified: 2026-09-26
status: verified
```

### Stem

To avoid an allocation per request, a PR reuses one store object in the ALS
middleware. Alice's request is slow; Bob's arrives 5 ms later. What breaks?

### Scenario

```ts
const shared: Record<string, unknown> = {};
consumer.apply((req, res, next) => {
  shared.userId = req.headers['x-user-id'];
  als.run(shared, () => next());
}).forRoutes('*path');
```

### Options

- A) Nothing, since `als.run()` clones the store for each call chain it starts
- B) Each chain reads `undefined`, since ALS rejects reused store objects
- C) Bob's request fails, since the store is in use by an unfinished chain
- D) Alice's chain reads `bob`: both runs share one mutable store object

### Answer

D

### Why

ALS gives each call chain a reference to the object passed to `run()`; it does
not copy it, so a mutation by a later request is visible to every chain
holding the same object (real run: both responses returned `"bob"`). That is a
cross-user leak in audit rows. For the probe: fire two overlapping requests
with different ids in an e2e test and assert each response echoes its own id;
a sequential test never catches it.

### Why not

- A) The store is passed by reference, not cloned.
- B) ALS accepts any object, reused or not.
- C) Nothing locks a store object; chains just share it.

### Probe

How would you write a test that catches this before it ships, given that
every sequential test passes?

## nestjs-BR-01-scope-tradeoffs-q04

```yaml
id: nestjs-BR-01-scope-tradeoffs-q04
skill: nestjs
level: BR
lesson: nestjs-BR-01-scope-tradeoffs
format: debug-snippet
difficulty: 4
tags: [async-local-storage, middleware, context-propagation]
source: https://docs.nestjs.com/recipes/async-local-storage
last-verified: 2026-09-26
status: verified
```

### Stem

After a "cleanup" of the ALS middleware, guards and services see
`als.getStore()` as `undefined` on every request. What is the fix?

### Code

```ts
consumer.apply((req, res, next) => {
  als.run({ userId: req.headers['x-user-id'] }, () => {});
  next();
}).forRoutes('*path');
```

### Options

- A) Call `als.enterWith(store)` after `next()` so later reads find the store
- B) Pass `next` itself as the callback: `als.run(store, () => next())`
- C) Make the middleware `async` and `await als.run(...)` before `next()`
- D) Move `next()` above `als.run(...)` so the store is set after routing

### Answer

B

### Why

The store exists only for code invoked inside the `run()` callback; the
recipe wraps `next` in it so "all code invoked within the wrapped call gets
access to the same store" (real run of the broken version: guard saw
`undefined`). For the probe: a global middleware registered with `app.use()`
runs before Nest's module middleware, so wrapping there covers every route,
at the cost of losing DI in that middleware.

### Why not

- A) `enterWith` after `next()` runs too late for the synchronous chain.
- C) Awaiting an empty callback still returns before the request is handled.
- D) Reversing the order still leaves `next()` outside the run.

### Probe

Where would you mount the middleware so that routes added by other teams
next quarter get the store without anyone remembering to bind it?

## nestjs-BR-01-scope-tradeoffs-q05

```yaml
id: nestjs-BR-01-scope-tradeoffs-q05
skill: nestjs
level: BR
lesson: nestjs-BR-01-scope-tradeoffs
format: what-breaks
difficulty: 4
trap: true
tags: [async-local-storage, bullmq, context-propagation]
source: https://docs.nestjs.com/recipes/async-local-storage
last-verified: 2026-09-26
status: verified
```

### Stem

A request enqueues `export` jobs, and the consumer writes audit rows using
`als.getStore()?.userId`, the same helper the HTTP services use. What do the
consumer's rows contain?

### Scenario

```ts
// in the request
await this.exportQueue.add('export', { reportId });
// in the consumer
async process(job: Job) { await this.audit.write(als.getStore()?.userId, job.name); }
```

### Options

- A) The requesting user's id, since BullMQ copies the ALS store into the job
- B) The id of whichever user most recently made a request to that process
- C) `undefined`, since the worker runs outside any request's ALS context
- D) An exception, since `getStore()` throws when called outside a context

### Answer

C

### Why

The store belongs to the HTTP call chain that `run()` wrapped; the worker
picks the job up from Redis in its own async context, even in the same
process (real run: `worker:undefined`). The hand-rolled middleware version
"only covers HTTP". For the probe: put `userId` in the job data at enqueue
time and wrap `process()` in `als.run({ userId: job.data.userId }, …)`, so
the audit helper keeps one code path.

### Why not

- A) Job data is serialised to Redis; the async context is not.
- B) Contexts are per call chain, never "most recent".
- D) Node's `getStore()` returns `undefined` outside a context.

### Probe

Design the change so that audit code stays identical for HTTP and for jobs.

## nestjs-BR-01-scope-tradeoffs-q06

```yaml
id: nestjs-BR-01-scope-tradeoffs-q06
skill: nestjs
level: BR
lesson: nestjs-BR-01-scope-tradeoffs
format: mcq
difficulty: 5
tags: [durable-providers, multi-tenancy, connection-pools]
source: https://docs.nestjs.com/fundamentals/injection-scopes
last-verified: 2026-09-26
status: verified
```

### Stem

An enterprise product has 12 tenants, each with its own Postgres database,
and a tenant header on every request. You need tenant isolation with
per-tenant connection pools reused across requests. Which design fits these
constraints?

### Options

- A) A request-scoped `TenantDataSource` that opens its pool on every single request
- B) A transient `TenantDataSource`, so every consumer builds its own pool
- C) A durable request-scoped `TenantDataSource` behind a per-tenant strategy
- D) A singleton `TenantDataSource` that injects `REQUEST` to pick the pool

### Answer

C

### Why

With few tenants, "10 individual DI sub-trees, one per customer" beat
rebuilding per request: the durable provider (and the pool it holds) is built
once per tenant and reused (real run: 5 requests from 2 tenants built it
twice). For the probe: at 50,000 tenants the docs warn the strategy "is not
ideal", because every sub-tree stays in memory; switch to a singleton pool
registry keyed by tenant with eviction, reading the tenant from an ALS store.

### Why not

- A) A pool per request defeats pooling and exhausts database connections.
- B) Transient instances are created at bootstrap per consumer, without tenant info.
- D) A singleton cannot see per-request `REQUEST` data.

### Probe

The product moves to self-serve and grows to 50,000 small tenants. Does the
choice survive?

## nestjs-BR-01-scope-tradeoffs-q07

```yaml
id: nestjs-BR-01-scope-tradeoffs-q07
skill: nestjs
level: BR
lesson: nestjs-BR-01-scope-tradeoffs
format: what-breaks
difficulty: 4
tags: [async-local-storage, middleware-binding, routes]
source: https://docs.nestjs.com/recipes/async-local-storage
last-verified: 2026-09-26
status: verified
```

### Stem

The ALS middleware was bound with `forRoutes('orders')` during a pilot. A new
`InvoicesController` calls the same `AuditService`. What do its audit rows
record?

### Scenario

```ts
consumer.apply(alsMiddleware).forRoutes('orders');
// InvoicesController → AuditService.write(als.getStore()?.userId ?? 'undefined')
```

### Options

- A) The invoice caller's id, since ALS stores are shared by every route
- B) The last `orders` caller's id, carried over from the previous run
- C) An error at boot, since `AuditService` is used outside a bound route
- D) `undefined` for every invoice request, since no store was created

### Answer

D

### Why

Only requests that pass through a middleware that calls `run()` get a store;
other routes run with none (real run: an unbound route returned
`{"user":"undefined"}`). Silent `undefined` values in audit rows are worse
than a crash. For the probe: bind with `forRoutes('*path')`, and make the
reader throw when the store is missing on paths that require it.

### Why not

- A) A store exists only inside the chain that created it.
- B) Stores never carry over between requests.
- C) Nest does not know which providers read ALS.

### Probe

How do you make a missing store fail loudly in production without breaking
health checks that legitimately run without a user?

## nestjs-BR-01-scope-tradeoffs-q08

```yaml
id: nestjs-BR-01-scope-tradeoffs-q08
skill: nestjs
level: BR
lesson: nestjs-BR-01-scope-tradeoffs
format: predict-output
difficulty: 4
tags: [async-local-storage, exception-filters, error-reporting]
source: https://docs.nestjs.com/recipes/async-local-storage
last-verified: 2026-09-26
status: verified
```

### Stem

The ALS middleware wraps `next()` for `a` routes. A handler throws, and its
method-scoped filter reports the user id. What body does
`GET /a/boom` with `x-user-id: carol` return?

### Code

```ts
@Catch()
class F implements ExceptionFilter {
  catch(e: unknown, host: ArgumentsHost) {
    host.switchToHttp().getResponse().status(500)
      .json({ filterSawUser: als.getStore()?.userId ?? 'none' });
  }
}

@Get('boom') @UseFilters(F) boom() { throw new Error('x'); }
```

### Answer

`{"filterSawUser":"carol"}`

### Why

The filter runs inside the same call chain that the middleware's `run()`
started, so it can tag error reports with the user without request-scoping
the filter. For the probe: an exception thrown in the middleware *before*
`run()` is handled outside that chain, so the reporter must not rely on the
store there.

### Verified-output

```text
{"filterSawUser":"carol"}
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3

### Probe

Which failures would reach your error reporter without a store, and how
would you still correlate them?

## nestjs-BR-01-scope-tradeoffs-q09

```yaml
id: nestjs-BR-01-scope-tradeoffs-q09
skill: nestjs
level: BR
lesson: nestjs-BR-01-scope-tradeoffs
format: what-breaks
difficulty: 5
trap: true
tags: [async-local-storage, batching, timers]
source: https://nodejs.org/api/async_context.html#class-asynclocalstorage
last-verified: 2026-09-26
status: verified
```

### Stem

To cut write load, `AuditService` (a singleton) buffers events and flushes
them from a `setInterval` started in `onModuleInit()`. The flush stamps rows
with `als.getStore()?.userId`. What do flushed rows contain?

### Scenario

```ts
onModuleInit() {
  setInterval(() => this.flush(als.getStore()?.userId), 50);
}
record(e: string) { this.buffer.push(e); }
```

### Options

- A) The user of the request that recorded the first event in the batch
- B) The user of whichever request is in flight when the interval fires
- C) `undefined`: the interval was created at bootstrap, outside any request
- D) A `TypeError`, since `getStore()` is unavailable inside timer callbacks

### Answer

C

### Why

A timer callback runs in the async context where the timer was created: the
interval came from `onModuleInit()`, so the flush sees no store (real run:
`flush:undefined`), while a `setTimeout` created inside the request saw
`alice`. Batching moves work out of the request's context, so the context
has to travel with the data. For the probe: capture `userId` in `record()`
and buffer `{ event, userId }` pairs.

### Why not

- A) The flush does not know which request recorded what.
- B) Intervals do not adopt the context of unrelated in-flight requests.
- D) `getStore()` works in timers and returns `undefined` here.

### Probe

Change `record()` and `flush()` so each row gets the right user even when one
batch mixes events from many requests.

## nestjs-BR-01-scope-tradeoffs-q10

```yaml
id: nestjs-BR-01-scope-tradeoffs-q10
skill: nestjs
level: BR
lesson: nestjs-BR-01-scope-tradeoffs
format: predict-output
difficulty: 4
trap: true
variant-of: nestjs-BR-01-scope-tradeoffs-q09
tags: [async-local-storage, timers, event-emitters]
source: https://nodejs.org/api/async_context.html#class-asynclocalstorage
last-verified: 2026-09-26
status: verified
```

### Stem

Inside Alice's request, the handler schedules a fire-and-forget
`setTimeout` and emits a synchronous event whose listener was registered at
startup. After the response is sent and both run, what is logged?

### Code

```ts
bus.on('audit', () => out.push('listener:' + als.getStore()?.userId)); // at startup

@Get() g() {
  setTimeout(() => out.push('timeout:' + als.getStore()?.userId), 30);
  bus.emit('audit');
  return 'ok';
}
// later
console.log(out.join(','));
```

### Answer

`listener:alice,timeout:alice`

### Why

`emit()` calls listeners synchronously inside the caller's context, and a
timer created in the request keeps the request's context even after the
response is gone. Context follows where work is *scheduled*, not where the
callback was defined, which is why q09's interval, scheduled at bootstrap,
saw nothing. For the probe: a listener that defers its work with
`setImmediate` still keeps Alice's context, but one fed by a queue polled at
startup does not.

### Verified-output

```text
listener:alice,timeout:alice
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3

### Probe

A listener hands the event to an in-memory queue drained by a worker loop
started at bootstrap. Which user does the worker see?
