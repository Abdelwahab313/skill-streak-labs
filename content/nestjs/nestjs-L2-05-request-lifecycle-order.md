---
lesson: nestjs-L2-05-request-lifecycle-order
title: Request lifecycle order
skill: nestjs
track: request-lifecycle
level: L2
status: verified
version-pin: "NestJS 12.x (Node 22)"
question-count: 12
updated: 2026-09-26
---

## nestjs-L2-05-request-lifecycle-order-q01

```yaml
id: nestjs-L2-05-request-lifecycle-order-q01
skill: nestjs
level: L2
lesson: nestjs-L2-05-request-lifecycle-order
format: order-steps
difficulty: 2
tags: [request-lifecycle, enhancers, ordering]
source: https://docs.nestjs.com/faq/request-lifecycle
last-verified: 2026-09-26
status: verified
```

### Stem

Put the stages a successful request passes through in order.

### Steps

- A) Pipes transform and validate the handler's arguments
- B) Guards decide whether the request may proceed
- C) Interceptors run their code after `next.handle()` emits
- D) Middleware runs and calls `next()`
- E) The route handler executes
- F) Interceptors run their code before `next.handle()`

### Answer

D, B, F, A, E, C

### Why

The documented lifecycle is middleware → guards → interceptors (pre) → pipes
→ handler → interceptors (post) → response, and a real run with every
enhancer logging produced exactly that sequence. Exception filters join only
when something throws.

## nestjs-L2-05-request-lifecycle-order-q02

```yaml
id: nestjs-L2-05-request-lifecycle-order-q02
skill: nestjs
level: L2
lesson: nestjs-L2-05-request-lifecycle-order
format: predict-output
difficulty: 2
tags: [guards, binding-scope, ordering]
source: https://docs.nestjs.com/faq/request-lifecycle
last-verified: 2026-09-26
status: verified
```

### Stem

Each guard logs its name and returns `true`. What does `GET /o/7` log?

### Code

```ts
app.useGlobalGuards(new LogGuard('global'));

@Controller('o')
@UseGuards(new LogGuard('controller'))
export class OController {
  @Get(':id')
  @UseGuards(new LogGuard('route'))
  get(@Param('id') id: string) { return { id }; }
}
```

### Answer

`global controller route`

### Why

Every enhancer type runs from the widest binding to the narrowest: global,
then controller, then route. A denial at any level stops the rest, so a
global auth guard protects even routes that bind nothing.

### Verified-output

```text
global controller route
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3

## nestjs-L2-05-request-lifecycle-order-q03

```yaml
id: nestjs-L2-05-request-lifecycle-order-q03
skill: nestjs
level: L2
lesson: nestjs-L2-05-request-lifecycle-order
format: predict-output
difficulty: 3
trap: true
tags: [interceptors, binding-scope, first-in-last-out]
source: https://docs.nestjs.com/faq/request-lifecycle
last-verified: 2026-09-26
status: verified
```

### Stem

Interceptors are bound globally, on the controller and on the route; each
logs its name in a `tap` after `next.handle()`. In what order do those
after-logs appear?

### Code

```ts
return next.handle().pipe(tap(() => log.push(this.name)));
```

### Answer

`route controller global`

### Why

Pre-controller code runs global → controller → route, and the response
resolves "first-in, last-out": route → controller → global. The global
interceptor therefore gets the last word on the response shape.

### Verified-output

```text
route controller global
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3

## nestjs-L2-05-request-lifecycle-order-q04

```yaml
id: nestjs-L2-05-request-lifecycle-order-q04
skill: nestjs
level: L2
lesson: nestjs-L2-05-request-lifecycle-order
format: predict-output
difficulty: 3
tags: [pipes, binding-scope, parameter-pipes]
source: https://docs.nestjs.com/faq/request-lifecycle
last-verified: 2026-09-26
status: verified
```

### Stem

Each pipe logs its name for the `id` parameter. In what order do they log?

### Code

```ts
app.useGlobalPipes(new LogPipe('global'));

@Controller('o')
@UsePipes(new LogPipe('controller'))
export class OController {
  @Get(':id')
  @UsePipes(new LogPipe('route'))
  get(@Param('id', new LogPipe('param')) id: string) { return { id }; }
}
```

### Answer

`global controller route param`

### Why

Pipes follow the same wide-to-narrow rule, with parameter-bound pipes last;
by the time a `ParseIntPipe` on the parameter runs, every wider pipe has
already seen the value.

### Verified-output

```text
global controller route param
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3

## nestjs-L2-05-request-lifecycle-order-q05

```yaml
id: nestjs-L2-05-request-lifecycle-order-q05
skill: nestjs
level: L2
lesson: nestjs-L2-05-request-lifecycle-order
format: mcq
difficulty: 2
tags: [exception-filters, binding-scope, filter-resolution]
source: https://docs.nestjs.com/faq/request-lifecycle
last-verified: 2026-09-26
status: verified
```

### Stem

Catch-all `@Catch()` filters are bound globally, on the controller and on
the route. The handler throws `BadRequestException`. Which filter handles it?

### Options

- A) The global one, since global filters always take precedence
- B) The route one; a handled exception never reaches wider filters
- C) All three, in route → controller → global order, each adding output
- D) The controller one, since it wraps both the route and the handler

### Answer

B

### Why

"Filters resolve from the lowest level possible", and only one filter handles
a given exception (real run: the route filter's body came back, nothing
else logged).

### Why not

- A) Inverts the resolution order.
- C) Filters do not chain; the first matching filter owns the response.
- D) The route binding is lower than the controller binding.

## nestjs-L2-05-request-lifecycle-order-q06

```yaml
id: nestjs-L2-05-request-lifecycle-order-q06
skill: nestjs
level: L2
lesson: nestjs-L2-05-request-lifecycle-order
format: mcq
difficulty: 3
trap: true
tags: [guards, exception-filters, filter-scope]
source: https://docs.nestjs.com/faq/request-lifecycle
last-verified: 2026-09-26
status: verified
```

### Stem

A route guard returns `false`. The controller has `@UseFilters(CatchAll)`,
which answers `418 {"by":"ctl"}` for anything. What does the client get?

### Options

- A) The standard 403 `Forbidden resource` body; filters skip guard errors
- B) A 500, because a guard denial counts as an internal fault in filters
- C) 418 `{"by":"ctl"}`: the guard's `ForbiddenException` hits the filter
- D) A 403 first and then the 418 body, since both responses are written

### Answer

C

### Why

Guards run inside the route's exception zone, so the `ForbiddenException`
they cause is handled by route-, then controller-, then global-scoped
filters (real run: 418 from the controller filter). Middleware is the stage
that scoped filters do not cover.

### Why not

- A) True for exceptions thrown in middleware, not for guards.
- B) A denial is an ordinary `HttpException`, not a fault.
- D) Only one response is ever written.

## nestjs-L2-05-request-lifecycle-order-q07

```yaml
id: nestjs-L2-05-request-lifecycle-order-q07
skill: nestjs
level: L2
lesson: nestjs-L2-05-request-lifecycle-order
format: what-breaks
difficulty: 3
trap: true
tags: [exception-filters, hanging-requests, responses]
source: https://github.com/nestjs/nest/blob/v12.1.0/packages/core/exceptions/exceptions-handler.ts
last-verified: 2026-09-26
status: verified
```

### Stem

To reduce noisy logs, a PR changes a catch-all filter to only record errors.
What breaks for requests whose handler throws?

### Scenario

```ts
@Catch()
export class QuietFilter implements ExceptionFilter {
  catch(e: unknown, host: ArgumentsHost) {
    this.metrics.increment('errors');
  }
}
```

### Options

- A) Nest falls back to the built-in filter, which then sends the usual 500
- B) The client gets a 200 with an empty body, since nothing failed visibly
- C) Nest rethrows the exception and the Node.js process exits with code 1
- D) The request hangs: once a filter owns an exception, it must respond

### Answer

D

### Why

A filter that matches an exception takes full control of the response; if it
never writes one, the client waits until it times out (real run: request
aborted after 1 s, only `silent-filter` logged). Call
`response.status(...).json(...)` or delegate to `BaseExceptionFilter`.

### Why not

- A) There is no fallback after a filter has matched.
- B) Nothing sends a status, so there is no 200 either.
- C) The exception was caught; nothing escapes to crash the process.

## nestjs-L2-05-request-lifecycle-order-q08

```yaml
id: nestjs-L2-05-request-lifecycle-order-q08
skill: nestjs
level: L2
lesson: nestjs-L2-05-request-lifecycle-order
format: predict-output
difficulty: 3
trap: true
tags: [interceptors, pipes, rxjs-finalize]
source: https://docs.nestjs.com/faq/request-lifecycle
last-verified: 2026-09-26
status: verified
```

### Stem

`GET /l/pipe/abc` hits this route. What does `log.join(' > ')` contain?

### Code

```ts
intercept(_c: ExecutionContext, next: CallHandler) {
  log.push('int-before');
  return next.handle().pipe(
    tap(() => log.push('tap-next')),
    finalize(() => log.push('finalize')),
  );
}

@Get('pipe/:id')
@UseInterceptors(TapI)
p(@Param('id', ParseIntPipe) id: number) { log.push('handler'); return id; }
```

### Answer

`int-before > finalize`

### Why

Pipes run inside the interceptor's `next.handle()`, after its before-code.
`ParseIntPipe` rejects `abc`, so the handler never runs and the stream
errors: `tap`'s next callback is skipped, while `finalize` runs on both
completion and error.

### Verified-output

```text
int-before > finalize
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3

## nestjs-L2-05-request-lifecycle-order-q09

```yaml
id: nestjs-L2-05-request-lifecycle-order-q09
skill: nestjs
level: L2
lesson: nestjs-L2-05-request-lifecycle-order
format: fill-blank
difficulty: 2
tags: [app-pipe, global-pipes, dependency-injection]
source: https://docs.nestjs.com/pipes
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank to register `ValidationPipe` globally through a module, so it
can take part in dependency injection.

### Code

```ts
@Module({
  providers: [{ provide: ____, useClass: ValidationPipe }],
})
export class AppModule {}
```

### Answer

`APP_PIPE`

### Why

`APP_PIPE` (from `@nestjs/core`) is the module-level way to bind a global
pipe; `app.useGlobalPipes()` registers an instance from outside any module,
so Nest cannot inject into it.

## nestjs-L2-05-request-lifecycle-order-q10

```yaml
id: nestjs-L2-05-request-lifecycle-order-q10
skill: nestjs
level: L2
lesson: nestjs-L2-05-request-lifecycle-order
format: mcq
difficulty: 2
tags: [middleware-order, global-middleware, app-use]
source: https://docs.nestjs.com/faq/request-lifecycle
last-verified: 2026-09-26
status: verified
```

### Stem

`main.ts` registers a function with `app.use(...)`, and `AppModule` binds
another middleware to the same route with `consumer.apply(...)`. Which runs
first?

### Options

- A) The `app.use()` one; global middleware precedes module-bound middleware
- B) The module one, because module-bound middleware is registered earlier on
- C) Whichever was declared later, since middleware is a last-in stack
- D) Both at once, since Express runs all matching middleware concurrently

### Answer

A

### Why

The lifecycle lists "globally bound middleware" before "module bound
middleware" (real run: `global-app.use > module-mw > handler`).

### Why not

- B) Module middleware is registered while routes are resolved, after
  `app.use()` middleware is already in place.
- C) Express middleware is a queue, not a stack.
- D) Middleware runs sequentially; each one hands off with `next()`.

## nestjs-L2-05-request-lifecycle-order-q11

```yaml
id: nestjs-L2-05-request-lifecycle-order-q11
skill: nestjs
level: L2
lesson: nestjs-L2-05-request-lifecycle-order
format: mcq
difficulty: 3
tags: [interceptors, pipes, catch-error]
source: https://docs.nestjs.com/interceptors
last-verified: 2026-09-26
status: verified
```

### Stem

An interceptor's `catchError` turns `BadRequestException` into
`UnprocessableEntityException('remapped')`. On the same route,
`ParseIntPipe` rejects `abc`. What status comes back?

### Options

- A) 400, because pipes run before interceptors and bypass their streams
- B) 422, because pipe errors flow through the interceptor's `catchError`
- C) 400, because `catchError` only sees exceptions thrown by the handler
- D) 500, because remapping an exception inside `catchError` is disallowed

### Answer

B

### Why

Pipes execute within `next.handle()`, so their exceptions surface in the
interceptor's stream like handler errors (real run:
`{"message":"remapped","error":"Unprocessable Entity","statusCode":422}`).

### Why not

- A) Interceptors' before-code runs before pipes, not after.
- C) The stream carries every error raised after the interceptor began,
  pipes included.
- D) Throwing a new `HttpException` from `catchError` is the documented
  pattern.

## nestjs-L2-05-request-lifecycle-order-q12

```yaml
id: nestjs-L2-05-request-lifecycle-order-q12
skill: nestjs
level: L2
lesson: nestjs-L2-05-request-lifecycle-order
format: debug-snippet
difficulty: 3
tags: [interceptors, rxjs-finalize, metrics]
source: https://docs.nestjs.com/interceptors
last-verified: 2026-09-26
status: verified
```

### Stem

A latency metric shows no data for failed requests — including ones rejected
by `ParseIntPipe`. What fixes it?

### Code

```ts
intercept(ctx: ExecutionContext, next: CallHandler) {
  const start = Date.now();
  return next.handle().pipe(
    tap(() => this.metrics.observe(Date.now() - start)),
  );
}
```

### Options

- A) Record the duration in `finalize(...)`, which fires on error as well
- B) Move the timing into a guard, which also runs for rejected requests
- C) Record the duration with `map(...)`, which fires for every single outcome
- D) Wrap `next.handle()` in `try/catch` to capture synchronous failures

### Answer

A

### Why

`tap(fn)` runs `fn` only on emitted values; failed requests error the stream
instead. `finalize` fires on completion and on error (real run with a pipe
failure: `int-before > finalize`, no `tap-next`).

### Why not

- B) A guard runs before pipes and the handler, so it cannot see how long
  they took.
- C) `map` also runs only for emitted values.
- D) Errors arrive asynchronously through the Observable, not as a
  synchronous throw from `handle()`.
