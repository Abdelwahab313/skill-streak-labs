---
lesson: nestjs-L2-06-injection-scopes
title: Injection scopes
skill: nestjs
track: core-architecture
level: L2
status: verified
version-pin: "NestJS 12.x (Node 22)"
question-count: 12
updated: 2026-09-26
---

## nestjs-L2-06-injection-scopes-q01

```yaml
id: nestjs-L2-06-injection-scopes-q01
skill: nestjs
level: L2
lesson: nestjs-L2-06-injection-scopes
format: fill-blank
difficulty: 2
tags: [request-scope, scope-enum, injectable]
source: https://docs.nestjs.com/fundamentals/injection-scopes
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so Nest creates a new `TenantContext` for every incoming
request.

### Code

```ts
@Injectable({ scope: Scope.____ })
export class TenantContext {}
```

### Answer

`REQUEST`

### Why

`Scope.REQUEST` creates an instance "exclusively for each incoming request",
garbage-collected after the request is processed. The other values are
`DEFAULT` (singleton) and `TRANSIENT`.

## nestjs-L2-06-injection-scopes-q02

```yaml
id: nestjs-L2-06-injection-scopes-q02
skill: nestjs
level: L2
lesson: nestjs-L2-06-injection-scopes
format: predict-output
difficulty: 3
trap: true
tags: [scope-bubbling, request-scope, singleton]
source: https://docs.nestjs.com/fundamentals/injection-scopes
last-verified: 2026-09-26
status: verified
```

### Stem

The client calls `GET /s` twice. What are the two response bodies?

### Code

```ts
let n = 0;
@Injectable({ scope: Scope.REQUEST }) class ReqSvc {}
@Injectable() class DependsOnReq { id = ++n; constructor(public r: ReqSvc) {} }

@Controller('s')
export class SCtl {
  constructor(private d: DependsOnReq) {}
  @Get() g() { return this.d.id; }
}
```

### Answer

`1`, then `2`

### Why

"The REQUEST scope bubbles up the injection chain": `DependsOnReq` is
declared default-scoped, but because it depends on a request-scoped provider
it is rebuilt per request too, and so is the controller.

### Verified-output

```text
GET /s -> 200 1
GET /s -> 200 2
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3; the harness prints `METHOD path -> status body`

## nestjs-L2-06-injection-scopes-q03

```yaml
id: nestjs-L2-06-injection-scopes-q03
skill: nestjs
level: L2
lesson: nestjs-L2-06-injection-scopes
format: predict-output
difficulty: 2
tags: [singleton, controllers, default-scope]
source: https://docs.nestjs.com/fundamentals/injection-scopes
last-verified: 2026-09-26
status: verified
```

### Stem

This controller has no request-scoped dependencies. The client calls
`GET /plain` twice. What are the two response bodies?

### Code

```ts
let ctlCount = 0;
@Controller('plain')
export class PlainCtl {
  id = ++ctlCount;
  @Get() g() { return { ctl: this.id }; }
}
```

### Answer

`{"ctl":1}`, then `{"ctl":1}`

### Why

Controllers are singletons like providers unless scope bubbles into them;
one instance serves every request. That is why controller fields must never
hold per-request state.

### Verified-output

```text
GET /plain -> 200 {"ctl":1}
GET /plain -> 200 {"ctl":1}
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3; the harness prints `METHOD path -> status body`

## nestjs-L2-06-injection-scopes-q04

```yaml
id: nestjs-L2-06-injection-scopes-q04
skill: nestjs
level: L2
lesson: nestjs-L2-06-injection-scopes
format: predict-output
difficulty: 2
tags: [transient-scope, instances, consumers]
source: https://docs.nestjs.com/fundamentals/injection-scopes
last-verified: 2026-09-26
status: verified
```

### Stem

What does the last line print?

### Code

```ts
let n = 0;
@Injectable({ scope: Scope.TRANSIENT }) class Trans { id = ++n; }
@Injectable() class TA { constructor(public t: Trans) {} }
@Injectable() class TB { constructor(public t: Trans) {} }
@Module({ providers: [Trans, TA, TB] }) class AppModule {}

const app = await NestFactory.create(AppModule, { logger: false });
const a = app.get(TA), b = app.get(TB);
console.log(a.t.id, b.t.id, a.t === b.t);
```

### Answer

`1 2 false`

### Why

"Each consumer that injects a transient provider receives a new, dedicated
instance." The instances are created when each consumer is built — here at
bootstrap — not per request.

### Verified-output

```text
1 2 false
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3

## nestjs-L2-06-injection-scopes-q05

```yaml
id: nestjs-L2-06-injection-scopes-q05
skill: nestjs
level: L2
lesson: nestjs-L2-06-injection-scopes
format: debug-snippet
difficulty: 2
tags: [module-ref, resolve, request-scope]
source: https://docs.nestjs.com/fundamentals/testing
last-verified: 2026-09-26
status: verified
```

### Stem

A script fetches a provider from the app and gets the error below. What is
the fix?

### Code

```ts
const svc = app.get(DependsOnReq);
```

```text
DependsOnReq is marked as a scoped provider. Request and transient-scoped
providers can't be used in combination with "get()" method. Please, use
"resolve()" instead.
```

### Options

- A) Add `{ strict: false }` to `get()` so it searches outside the module
- B) Mark `DependsOnReq` with `Scope.DEFAULT` to keep it a singleton
- C) Call `await app.resolve(DependsOnReq)` to build a scoped instance
- D) Call `app.get()` from inside a request handler, where one exists

### Answer

C

### Why

`DependsOnReq` became scoped by bubbling (it injects a request-scoped
provider), so there is no static instance for `get()` to return.
`resolve()` builds one in its own DI sub-tree; pass a `contextId` to share
instances between calls.

### Why not

- A) `strict` controls module lookup, not scope.
- B) Declaring `DEFAULT` changes nothing; bubbling makes it scoped anyway.
- D) `get()` rejects scoped providers regardless of where it is called.

## nestjs-L2-06-injection-scopes-q06

```yaml
id: nestjs-L2-06-injection-scopes-q06
skill: nestjs
level: L2
lesson: nestjs-L2-06-injection-scopes
format: mcq
difficulty: 3
tags: [transient-scope, scope-bubbling, singleton]
source: https://docs.nestjs.com/fundamentals/injection-scopes
last-verified: 2026-09-26
status: verified
```

### Stem

A default-scoped `ReportService` injects a `TRANSIENT` `Logger`. What scope
does `ReportService` effectively have?

### Options

- A) Transient: injecting a transient provider bubbles up like REQUEST does
- B) Request: any non-default dependency makes its consumers per-request
- C) Singleton, holding one dedicated `Logger` created at bootstrap time
- D) Undefined: startup fails because a singleton may not inject transients

### Answer

C

### Why

Transient scope does not bubble: the singleton stays a singleton and simply
receives its own `Logger` instance (real run: `app.get()` of such a consumer
worked, which it would not for a scoped class).

### Why not

- A) Only REQUEST scope bubbles; the docs call out transient as the
  exception.
- B) Transient dependencies never make consumers per-request.
- D) Mixing these scopes is allowed and common (per-class loggers).

## nestjs-L2-06-injection-scopes-q07

```yaml
id: nestjs-L2-06-injection-scopes-q07
skill: nestjs
level: L2
lesson: nestjs-L2-06-injection-scopes
format: what-breaks
difficulty: 3
trap: true
tags: [singleton, shared-state, concurrency]
source: https://docs.nestjs.com/fundamentals/injection-scopes
last-verified: 2026-09-26
status: verified
```

### Stem

A default-scoped `CurrentUser` service stores the caller in a field. Alice's
request is slow (100 ms), Bob's arrives during it (10 ms). What breaks?

### Scenario

```ts
@Injectable() class CurrentUser { user?: string; }

@Get()
async g(@Query('u') u: string, @Query('d') d: string) {
  this.cu.user = u;
  await sleep(Number(d));
  return { asked: u, got: this.cu.user };
}
```

### Options

- A) Nothing: each request gets a private copy of singleton fields in Nest
- B) Bob waits until Alice's request finishes, since singletons serialize
- C) Startup fails, since singletons may not hold writable instance fields
- D) Alice's response reports `"got":"bob"`, as both share one instance

### Answer

D

### Why

One instance serves all requests, and Node interleaves them at every
`await`; Bob's write lands during Alice's sleep (real run:
`{"asked":"alice","got":"bob"}`). Keep per-request data in `REQUEST`-scoped
providers, `AsyncLocalStorage`, or function arguments.

### Why not

- A) Singleton means one shared object; nothing is copied per request.
- B) Nest does not lock or queue access to providers.
- C) Nest does not inspect fields for mutability.

## nestjs-L2-06-injection-scopes-q08

```yaml
id: nestjs-L2-06-injection-scopes-q08
skill: nestjs
level: L2
lesson: nestjs-L2-06-injection-scopes
format: mcq
difficulty: 3
tags: [module-ref, resolve, context-id]
source: https://docs.nestjs.com/fundamentals/testing
last-verified: 2026-09-26
status: verified
```

### Stem

Test code calls `await moduleRef.resolve(ReqScoped)` twice with no second
argument. How do the two results relate?

### Options

- A) The same instance, cached after the first call like `get()` would do
- B) Two different instances, each in its own DI sub-tree for that call
- C) The same instance while the test runs and a new one for every request
- D) An error on the second call, since a request scope was already opened

### Answer

B

### Why

Each `resolve()` without a context identifier creates a fresh sub-tree (real
run: `false`); passing the same `ContextIdFactory.create()` value to both
calls returned the same instance (`true`).

### Why not

- A) `resolve()` does not cache across calls without a shared context id.
- C) Tests have no incoming requests; the call itself is the scope.
- D) Nothing limits how often `resolve()` can be called.

## nestjs-L2-06-injection-scopes-q09

```yaml
id: nestjs-L2-06-injection-scopes-q09
skill: nestjs
level: L2
lesson: nestjs-L2-06-injection-scopes
format: fill-blank
difficulty: 2
tags: [request-object, request-scope, inject-decorator]
source: https://docs.nestjs.com/fundamentals/injection-scopes
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so a request-scoped provider receives the Express request
object.

### Code

```ts
import { REQUEST } from '@nestjs/core';

@Injectable({ scope: Scope.REQUEST })
export class AuditService {
  constructor(@Inject(____) private readonly req: Request) {}
}
```

### Answer

`REQUEST`

### Why

The `REQUEST` token from `@nestjs/core` resolves to the current request
object (real run: `req.url` was `/req`). It exists only per request, which is
why injecting it makes the consumer request-scoped.

## nestjs-L2-06-injection-scopes-q10

```yaml
id: nestjs-L2-06-injection-scopes-q10
skill: nestjs
level: L2
lesson: nestjs-L2-06-injection-scopes
format: mcq
difficulty: 2
tags: [singleton, performance, request-scope]
source: https://docs.nestjs.com/fundamentals/injection-scopes
last-verified: 2026-09-26
status: verified
```

### Stem

Why do the docs recommend singleton scope "for most use cases"?

### Options

- A) Singletons are shared and built once at startup, so nothing is rebuilt per request
- B) Singletons are the only providers that can be exported by their modules
- C) Request-scoped providers are unsupported on the Express HTTP adapter
- D) Singletons isolate each request's state automatically, unlike other scopes

### Answer

A

### Why

"Sharing providers across consumers and across requests means that an
instance can be cached, and its initialization occurs only once, during
application startup." Request scope rebuilds the dependent sub-graph on every
request, which costs latency.

### Why not

- B) Scoped providers can be exported too.
- C) Request scope works on the default Express adapter used in every run
  in this lesson.
- D) The opposite: singletons share state across requests (see q07).

## nestjs-L2-06-injection-scopes-q11

```yaml
id: nestjs-L2-06-injection-scopes-q11
skill: nestjs
level: L2
lesson: nestjs-L2-06-injection-scopes
format: mcq
difficulty: 2
tags: [scope-bubbling, controllers, request-scope]
source: https://docs.nestjs.com/fundamentals/injection-scopes
last-verified: 2026-09-26
status: verified
```

### Stem

Chain: `CatsController` → `CatsService` → `CatsRepository`, where only
`CatsRepository` is `Scope.REQUEST`. After two requests, how many instances
of each class have been built?

### Options

- A) Two repositories, and one service and one controller built at startup
- B) Two of each: the repository, service and controller are all rebuilt
- C) Two repositories and two services, while the controller remains single
- D) One of each, because scope applies only to classes marked explicitly

### Answer

B

### Why

Request scope bubbles to every class that depends on it, directly or
transitively, including the controller (real run: repo/service/controller
counts `2 2 2`).

### Why not

- A) Ignores bubbling entirely.
- C) Stops bubbling one level too early; controllers are consumers too.
- D) Scope is inherited through dependencies, not only declared.

## nestjs-L2-06-injection-scopes-q12

```yaml
id: nestjs-L2-06-injection-scopes-q12
skill: nestjs
level: L2
lesson: nestjs-L2-06-injection-scopes
format: mcq
difficulty: 3
trap: true
tags: [request-object, scope-bubbling, singleton]
source: https://docs.nestjs.com/fundamentals/injection-scopes
last-verified: 2026-09-26
status: verified
```

### Stem

A default-scoped `UsesReq` (no `scope` option) injects `@Inject(REQUEST)`.
Two requests hit a controller that depends on it. What happens?

### Options

- A) `UsesReq` is built twice, getting each request in turn as it arrives
- B) Startup fails, since only request-scoped classes may inject `REQUEST`
- C) `UsesReq` is built once and holds the first request's object forever
- D) `UsesReq` is built once and `req` is `undefined` outside of a request

### Answer

A

### Why

`REQUEST` is itself request-scoped, so injecting it bubbles like any
request-scoped dependency and the class is rebuilt per request (real run:
constructed twice, `req.url` `/req` then `/req?x=1`).

### Why not

- B) Nest allows it; the scope is simply inherited.
- C) Assumes the class stays a singleton — the leak bubbling prevents.
- D) The class is never built outside a request once it depends on `REQUEST`.
