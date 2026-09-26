---
lesson: nestjs-L2-04-interceptors
title: Interceptors
skill: nestjs
track: request-lifecycle
level: L2
status: verified
version-pin: "NestJS 12.x (Node 22)"
question-count: 12
updated: 2026-09-26
---

## nestjs-L2-04-interceptors-q01

```yaml
id: nestjs-L2-04-interceptors-q01
skill: nestjs
level: L2
lesson: nestjs-L2-04-interceptors
format: fill-blank
difficulty: 2
tags: [call-handler, interceptors, rxjs]
source: https://docs.nestjs.com/interceptors
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so the route handler runs and its result is wrapped in
`{ data }`.

### Code

```ts
@Injectable()
export class WrapInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler) {
    return next.____().pipe(map((data) => ({ data })));
  }
}
```

### Answer

`handle`

### Why

`CallHandler.handle()` invokes the route handler and returns its result as an
`Observable` — the "pointcut". If you never call it, "the route handler method
won't be executed at all".

## nestjs-L2-04-interceptors-q02

```yaml
id: nestjs-L2-04-interceptors-q02
skill: nestjs
level: L2
lesson: nestjs-L2-04-interceptors
format: predict-output
difficulty: 2
tags: [response-mapping, interceptors, null-values]
source: https://docs.nestjs.com/interceptors
last-verified: 2026-09-26
status: verified
```

### Stem

`WrapInterceptor` from q01 is on a handler that returns `null`. What body is
sent?

### Code

```ts
@Get('wrapnull')
@UseInterceptors(WrapInterceptor)
find() {
  return null;
}
```

### Answer

`{"data":null}`

### Why

`map` receives whatever the handler produced, `null` included, and the
interceptor's output becomes the response. `null` is a value, not an
absence; replacing it needs an explicit check inside `map`.

### Verified-output

```text
GET /wrapnull -> 200 {"data":null}
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3; the harness prints `METHOD path -> status body`

## nestjs-L2-04-interceptors-q03

```yaml
id: nestjs-L2-04-interceptors-q03
skill: nestjs
level: L2
lesson: nestjs-L2-04-interceptors
format: predict-output
difficulty: 3
tags: [interceptor-order, use-interceptors, first-in-last-out]
source: https://docs.nestjs.com/faq/request-lifecycle
last-verified: 2026-09-26
status: verified
```

### Stem

Each interceptor logs `before:<name>`, calls `next.handle()`, and logs
`after:<name>` in a `tap`. The handler logs `handler`. What is the log order?

### Code

```ts
@Get('multi')
@UseInterceptors(First, Second)
multi() {
  log.push('handler');
  return 'ok';
}
```

### Answer

`before:First before:Second handler after:Second after:First`

### Why

Interceptors wrap each other like onion layers: they enter in list order and
the responses unwind "first-in, last-out" (real run matched exactly). The
same nesting applies across global → controller → route scopes.

### Verified-output

```text
before:First before:Second handler after:Second after:First
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3

## nestjs-L2-04-interceptors-q04

```yaml
id: nestjs-L2-04-interceptors-q04
skill: nestjs
level: L2
lesson: nestjs-L2-04-interceptors
format: what-breaks
difficulty: 3
trap: true
tags: [timeout, request-timeout, side-effects]
source: https://docs.nestjs.com/interceptors
last-verified: 2026-09-26
status: verified
```

### Stem

A timeout interceptor protects a payment route whose handler takes 200 ms.
The client retries whenever it gets 408. What breaks?

### Scenario

```ts
return next.handle().pipe(
  timeout(50),
  catchError((e) =>
    e instanceof TimeoutError
      ? throwError(() => new RequestTimeoutException())
      : throwError(() => e),
  ),
);
```

### Options

- A) The 408 arrives only after the handler finishes, so the timeout is moot
- B) The client gets 408, but the handler keeps running to completion anyway
- C) The handler is cancelled at 50 ms, so the retry is always safe to issue
- D) Nest sends a 200 and then a 408, so the client sees two separate replies

### Answer

B

### Why

RxJS `timeout` stops waiting; it cannot abort the handler's running promise
(real run: 408 sent, then `slow handler finished` logged). A retried payment
can therefore execute twice unless the handler is idempotent or is cancelled
explicitly (e.g. an `AbortSignal`).

### Why not

- A) The error is emitted at 50 ms; the client does not wait for the handler.
- C) Unsubscribing from an Observable built from a promise does not cancel
  the promise.
- D) Only one response is sent; the late result is dropped.

## nestjs-L2-04-interceptors-q05

```yaml
id: nestjs-L2-04-interceptors-q05
skill: nestjs
level: L2
lesson: nestjs-L2-04-interceptors
format: debug-snippet
difficulty: 2
tags: [interceptors, observables, return-values]
source: https://docs.nestjs.com/interceptors
last-verified: 2026-09-26
status: verified
```

### Stem

Every route using this interceptor now returns 500. What is wrong?

### Code

```ts
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): any {
    this.audit.log(context.getHandler().name);
    next.handle();
  }
}
```

### Options

- A) It returns `undefined`; `intercept` must return the handler Observable
- B) `handle()` must be awaited with `await` before `intercept` can return it
- C) Interceptors cannot inject services, so `this.audit` is `undefined`
- D) `context.getHandler()` is only available inside guards, not here

### Answer

A

### Why

Nest subscribes to whatever `intercept()` returns. Without the `return`, it
gets `undefined` and the request fails with 500 (real run). Write
`return next.handle();`, piping operators if needed.

### Why not

- B) `handle()` returns an Observable; awaiting it does not supply the
  missing return value.
- C) Interceptors are `@Injectable()` and receive DI like any provider.
- D) `ExecutionContext` exposes `getHandler()` to interceptors too.

## nestjs-L2-04-interceptors-q06

```yaml
id: nestjs-L2-04-interceptors-q06
skill: nestjs
level: L2
lesson: nestjs-L2-04-interceptors
format: mcq
difficulty: 2
tags: [caching, short-circuit, interceptors]
source: https://docs.nestjs.com/interceptors
last-verified: 2026-09-26
status: verified
```

### Stem

A cache interceptor returns `of(cached)` on a hit and does not call
`next.handle()`. What happens to the route handler on a hit?

### Options

- A) It runs, and its result then replaces the cached value in the reply
- B) It runs in the background to refresh the cache for later requests
- C) It runs, but guards and pipes are skipped for the cached response
- D) It never runs; the cached value is sent as the response by itself

### Answer

D

### Why

The handler only executes when `handle()` is called; returning a different
stream bypasses it entirely — the docs' caching pattern (real run: `cache-hit`
logged, no `handler`).

### Why not

- A) Without `handle()`, there is no handler result to replace anything.
- B) Nest does no background refresh; that is your cache library's job.
- C) Guards already ran before the interceptor; pipes and the handler are
  what get skipped.

## nestjs-L2-04-interceptors-q07

```yaml
id: nestjs-L2-04-interceptors-q07
skill: nestjs
level: L2
lesson: nestjs-L2-04-interceptors
format: mcq
difficulty: 2
tags: [lifecycle-order, guards, logging]
source: https://docs.nestjs.com/faq/request-lifecycle
last-verified: 2026-09-26
status: verified
```

### Stem

A global logging interceptor never records requests that a guard rejected
with 403. Why?

### Options

- A) Interceptors skip any request that ends with a 4xx status code, by design
- B) The 403 is sent from middleware, before any Nest component is created
- C) Guards run before interceptors, so a denied request never reaches them
- D) Global interceptors only run once a route-level interceptor has run

### Answer

C

### Why

Order: middleware → guards → interceptors (before) → pipes → handler. A guard
denial throws before any interceptor starts (real run: only the guard logged;
the global interceptor's before-code never ran). Log denials in an exception
filter or middleware.

### Why not

- A) Interceptors do see handler errors via the stream; they simply are not
  reached here.
- B) The 403 comes from the guard layer, not middleware.
- D) Global interceptors run regardless of route-level ones.

## nestjs-L2-04-interceptors-q08

```yaml
id: nestjs-L2-04-interceptors-q08
skill: nestjs
level: L2
lesson: nestjs-L2-04-interceptors
format: fill-blank
difficulty: 2
tags: [app-interceptor, global-interceptors, dependency-injection]
source: https://docs.nestjs.com/interceptors
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so `LoggingInterceptor` applies to every route and gets its
constructor dependencies injected.

### Code

```ts
@Module({
  providers: [{ provide: ____, useClass: LoggingInterceptor }],
})
export class AppModule {}
```

### Answer

`APP_INTERCEPTOR`

### Why

`APP_INTERCEPTOR` from `@nestjs/core` binds a global interceptor through the
module system so Nest can inject it; `app.useGlobalInterceptors()` takes an
instance you build yourself.

## nestjs-L2-04-interceptors-q09

```yaml
id: nestjs-L2-04-interceptors-q09
skill: nestjs
level: L2
lesson: nestjs-L2-04-interceptors
format: predict-output
difficulty: 3
tags: [catch-error, exception-mapping, interceptors]
source: https://docs.nestjs.com/interceptors
last-verified: 2026-09-26
status: verified
```

### Stem

The handler throws `new Error('db down')`. What response body is sent?

### Code

```ts
@Injectable()
export class ErrMap implements NestInterceptor {
  intercept(_c: ExecutionContext, next: CallHandler) {
    return next.handle().pipe(
      catchError(() => throwError(() => new BadGatewayException())),
    );
  }
}
```

### Answer

`{"message":"Bad Gateway","statusCode":502}`

### Why

Errors thrown in the handler flow through the interceptor's stream, where
`catchError` can replace them; the substituted `HttpException` is then
rendered by the exception layer (without the interceptor this would have been
a generic 500).

### Verified-output

```text
GET /err -> 502 {"message":"Bad Gateway","statusCode":502}
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3; the harness prints `METHOD path -> status body`

## nestjs-L2-04-interceptors-q10

```yaml
id: nestjs-L2-04-interceptors-q10
skill: nestjs
level: L2
lesson: nestjs-L2-04-interceptors
format: mcq
difficulty: 3
trap: true
tags: [res-decorator, response-mapping, passthrough]
source: https://docs.nestjs.com/interceptors
last-verified: 2026-09-26
status: verified
```

### Stem

A global interceptor wraps every response in `{ data }`. One handler calls
`res.json({ raw: true })` through `@Res()`. What does its client receive?

### Options

- A) `{"data":{"raw":true}}`, since global interceptors map every response
- B) `{"raw":true}`, since the handler wrote the response itself
- C) Two JSON documents, the raw one first and the wrapped one after it
- D) A 500, since Nest detects that the response was already sent to it

### Answer

B

### Why

Response mapping works on the handler's return value; with library-specific
`@Res()` the handler sends the body directly and the interceptor has nothing
to map (real run: `{"raw":true}`; with `@Res({ passthrough: true })` and a
return value, the same route gave `{"data":{"pass":true}}`).

### Why not

- A) The docs note mapping does not work with the library-specific strategy.
- C) Only one response is written; the handler's return value is `undefined`.
- D) No error is raised; the interceptor simply has no value to transform.

## nestjs-L2-04-interceptors-q11

```yaml
id: nestjs-L2-04-interceptors-q11
skill: nestjs
level: L2
lesson: nestjs-L2-04-interceptors
format: mcq
difficulty: 3
tags: [interceptor-order, global-interceptors, response-mapping]
source: https://docs.nestjs.com/faq/request-lifecycle
last-verified: 2026-09-26
status: verified
```

### Stem

A global interceptor maps results to `{ data }`; a route interceptor maps
strings to upper case. The handler returns `'ok'`. What body is sent?

### Options

- A) `{"data":"ok"}`, because the global map runs last and skips strings
- B) `{"DATA":"OK"}`, because the route map is applied to the final object last
- C) A 500, because the route map receives an object it cannot upper-case
- D) `{"data":"OK"}`, because the route map runs first, then the global one

### Answer

D

### Why

On the way out, interceptors unwind route → controller → global, so the
global interceptor maps the route interceptor's output (real run:
`{"data":"OK"}`).

### Why not

- A) Nothing skips strings; the order is simply the reverse of that guess.
- B) Assumes the global layer runs first on the response path.
- C) The route map sees the raw `'ok'`, which is a string.

## nestjs-L2-04-interceptors-q12

```yaml
id: nestjs-L2-04-interceptors-q12
skill: nestjs
level: L2
lesson: nestjs-L2-04-interceptors
format: mcq
difficulty: 2
tags: [middleware-limits, response-mapping, interceptors]
source: https://docs.nestjs.com/interceptors
last-verified: 2026-09-26
status: verified
```

### Stem

A teammate proposes wrapping every JSON response in `{ data }` from
middleware. Why is an interceptor the right layer instead?

### Options

- A) Middleware cannot be applied to every route, only to single paths
- B) Middleware runs once per app start, not once per incoming request
- C) Middleware never sees the handler's return value; interceptors do
- D) Middleware cannot touch `res`, which only interceptors can access

### Answer

C

### Why

Middleware runs before routing to the handler and only gets `req`, `res`,
`next`; the handler's return value exists only in the interceptor's
`next.handle()` stream, where `map` can transform it before serialization.

### Why not

- A) `forRoutes('*path')` applies middleware everywhere.
- B) Middleware runs per request.
- D) Middleware has the raw `res` object; what it lacks is the return value.
