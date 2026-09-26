---
lesson: nestjs-L2-02-middleware
title: Middleware
skill: nestjs
track: request-lifecycle
level: L2
status: verified
version-pin: "NestJS 12.x (Node 22)"
question-count: 12
updated: 2026-09-26
---

## nestjs-L2-02-middleware-q01

```yaml
id: nestjs-L2-02-middleware-q01
skill: nestjs
level: L2
lesson: nestjs-L2-02-middleware
format: predict-output
difficulty: 2
tags: [middleware-order, apply, functional-middleware]
source: https://docs.nestjs.com/middleware
last-verified: 2026-09-26
status: verified
```

### Stem

Each middleware pushes its name to `log` and calls `next()`. After
`GET /m/a`, what does `log.join(' ')` contain?

### Code

```ts
function fnMw(req, res, next) { log.push('fnMw'); next(); }

@Module({ controllers: [MCtl] })
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(fnMw, A, B).forRoutes(MCtl);
  }
}
```

### Answer

`fnMw A B`

### Why

Middleware passed to one `apply()` call runs sequentially in the order
listed, functional and class-based alike. Passing a controller class to
`forRoutes()` binds it to every route that controller declares.

### Verified-output

```text
fnMw A B
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3

## nestjs-L2-02-middleware-q02

```yaml
id: nestjs-L2-02-middleware-q02
skill: nestjs
level: L2
lesson: nestjs-L2-02-middleware
format: what-breaks
difficulty: 3
trap: true
tags: [exclude, guards, middleware-order]
source: https://docs.nestjs.com/middleware
last-verified: 2026-09-26
status: verified
```

### Stem

`AuthMiddleware` sets `req.user`; a global `RolesGuard` reads `req.user` and
requires `admin` for every `MCtl` route. To make one route public, a PR adds
an `exclude()`. What does `GET /m/ex/x` return?

### Scenario

```ts
consumer
  .apply(AuthMiddleware)
  .exclude({ path: 'm/ex/x', method: RequestMethod.GET })
  .forRoutes(MCtl);
```

### Options

- A) 403 `Forbidden resource`: the guard still runs but `req.user` is unset
- B) 200: excluding the route from middleware exempts it from guards too
- C) 401: Nest reports that authentication middleware was skipped for it
- D) 500: the guard throws a `TypeError` reading a property of `undefined`

### Answer

A

### Why

`exclude()` only removes the middleware; guards are bound separately and run
anyway. With no `req.user`, the role check returns `false` and Nest answers
403 (real run: middleware skipped, guard ran, 403). Public routes need a
guard-level exemption, such as `@Public()` metadata the guard checks.

### Why not

- B) Middleware and guards are independent layers.
- C) Nest does not track which middleware "should" have run.
- D) A guard written with `user?.role` returns `false`, not a crash; the
  lifecycle turns that into 403.

## nestjs-L2-02-middleware-q03

```yaml
id: nestjs-L2-02-middleware-q03
skill: nestjs
level: L2
lesson: nestjs-L2-02-middleware
format: debug-snippet
difficulty: 2
tags: [next, hanging-requests, class-middleware]
source: https://docs.nestjs.com/middleware
last-verified: 2026-09-26
status: verified
```

### Stem

After adding this middleware, requests to `/m/stuck` never complete. What is
wrong?

### Code

```ts
@Injectable()
export class AuditMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: () => void) {
    this.audit.record(req.url);
  }
}
```

### Options

- A) Class middleware must return a `Promise` so Nest knows when it finished
- B) `use()` must return `true` for Nest to continue down the request chain
- C) It neither ends the response nor calls `next()`, so the chain stalls
- D) `AuditMiddleware` must be listed in the module's `providers` array too

### Answer

C

### Why

The docs: if middleware "does not end the request-response cycle, it must
call `next()`" — otherwise the request is left hanging (real run: no response
until the client aborted).

### Why not

- A) Sync `use()` is fine; completion is signalled by `next()`, not by a
  return value.
- B) Returning a boolean is the guard contract (`canActivate`), not the
  middleware one.
- D) Middleware bound through `consumer.apply()` needs no `providers` entry;
  Nest still injects its dependencies.

## nestjs-L2-02-middleware-q04

```yaml
id: nestjs-L2-02-middleware-q04
skill: nestjs
level: L2
lesson: nestjs-L2-02-middleware
format: fill-blank
difficulty: 2
tags: [middleware-consumer, for-routes, configure]
source: https://docs.nestjs.com/middleware
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so `LoggerMiddleware` runs for every route of
`CatsController`.

### Code

```ts
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(LoggerMiddleware).____(CatsController);
  }
}
```

### Answer

`forRoutes`

### Why

`forRoutes()` accepts path strings, `{ path, method }` objects or controller
classes. Middleware is not declared in `@Module()` metadata; it is wired up in
`configure()` of a module implementing `NestModule`.

## nestjs-L2-02-middleware-q05

```yaml
id: nestjs-L2-02-middleware-q05
skill: nestjs
level: L2
lesson: nestjs-L2-02-middleware
format: mcq
difficulty: 2
tags: [short-circuit, middleware-order, guards]
source: https://docs.nestjs.com/faq/request-lifecycle
last-verified: 2026-09-26
status: verified
```

### Stem

A maintenance middleware calls `res.status(503).json({ short: true })` and
does not call `next()`. Which later stages run for that request?

### Options

- A) Guards still run, since Nest invokes them for every matched route
- B) None: guards, interceptors, pipes and the handler are all skipped
- C) The handler runs, but its return value is dropped by the adapter
- D) Only exception filters run, since the chain was ended without `next()`

### Answer

B

### Why

Middleware runs first in the lifecycle; if it ends the response, nothing
after it is invoked (real run: 503 `{"short":true}`, with a global guard
bound, and only the middleware logged).

### Why not

- A) Guards run only when middleware passes control on with `next()`.
- C) The handler never starts; nothing is computed and then dropped.
- D) Ending a response is not an exception, so filters have nothing to catch.

## nestjs-L2-02-middleware-q06

```yaml
id: nestjs-L2-02-middleware-q06
skill: nestjs
level: L2
lesson: nestjs-L2-02-middleware
format: mcq
difficulty: 2
tags: [execution-context, guards, middleware-limits]
source: https://docs.nestjs.com/guards
last-verified: 2026-09-26
status: verified
```

### Stem

A teammate wants middleware to read `@Roles()` metadata from the handler
about to run. Why does that not work?

### Options

- A) Metadata set by `@SetMetadata()` is stripped once the app has booted
- B) Middleware runs after the handler, so the metadata is already gone
- C) Reflection is only available to providers bound in the root module
- D) Middleware gets only `req`, `res`, `next` and no `ExecutionContext`

### Answer

D

### Why

The guards docs contrast the two: middleware cannot know which handler runs
after `next()`, while guards receive an `ExecutionContext` with
`getHandler()`/`getClass()`. Route-aware
authorization belongs in a guard.

### Why not

- A) Metadata stays on the handler function for the app's lifetime.
- B) Middleware runs before everything else in the lifecycle.
- C) `Reflector` can be injected anywhere; the missing piece is the handler
  reference.

## nestjs-L2-02-middleware-q07

```yaml
id: nestjs-L2-02-middleware-q07
skill: nestjs
level: L2
lesson: nestjs-L2-02-middleware
format: fill-blank
difficulty: 2
tags: [class-middleware, interfaces, injectable]
source: https://docs.nestjs.com/middleware
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank with the interface class-based middleware implements.

### Code

```ts
@Injectable()
export class LoggerMiddleware implements ____ {
  use(req: Request, res: Response, next: NextFunction) {
    console.log('Request...');
    next();
  }
}
```

### Answer

`NestMiddleware`

### Why

Class middleware is `@Injectable()` and implements `NestMiddleware`'s `use()`
method, which lets Nest inject its dependencies. (`nest g middleware logger`
generates exactly this shape.)

## nestjs-L2-02-middleware-q08

```yaml
id: nestjs-L2-02-middleware-q08
skill: nestjs
level: L2
lesson: nestjs-L2-02-middleware
format: mcq
difficulty: 3
tags: [global-middleware, dependency-injection, app-use]
source: https://docs.nestjs.com/middleware
last-verified: 2026-09-26
status: verified
```

### Stem

`AuthMiddleware` injects `UsersService` and must run for every route. Which
registration lets Nest inject that dependency?

### Options

- A) `app.use(AuthMiddleware)` in `main.ts`, before calling `app.listen()`
- B) `consumer.apply(AuthMiddleware).forRoutes('*path')` in a module
- C) `@UseMiddleware(AuthMiddleware)` placed on each controller class
- D) `{ provide: APP_MIDDLEWARE, useClass: AuthMiddleware }` in `providers`

### Answer

B

### Why

Global middleware registered with `app.use()` "cannot access the DI
container"; binding class middleware through the module consumer for all
routes keeps DI (real run: the injected service answered on
`/any/deep/path`). (`'*path'` is the Express 5 named-wildcard form.)

### Why not

- A) `app.use()` bypasses Nest's container, so `UsersService` is never
  injected.
- C) No `@UseMiddleware()` decorator exists in `@nestjs/common` (checked on
  12.1.0) — a guess by analogy with `@UseGuards()`.
- D) `APP_MIDDLEWARE` does not exist; only `APP_GUARD`, `APP_PIPE`,
  `APP_INTERCEPTOR` and `APP_FILTER` do.

## nestjs-L2-02-middleware-q09

```yaml
id: nestjs-L2-02-middleware-q09
skill: nestjs
level: L2
lesson: nestjs-L2-02-middleware
format: predict-output
difficulty: 3
trap: true
tags: [express-5, wildcards, for-routes]
min-version: "NestJS 11"
source: https://docs.nestjs.com/middleware
last-verified: 2026-09-26
status: verified
```

### Stem

On NestJS 12.1 with Express 5, `DogsController` serves `GET /dogs` and
`GET /dogs/:id`. For which of `/dogs` and `/dogs/1` does the middleware run?

### Code

```ts
consumer.apply(DogsMiddleware).forRoutes('dogs/{*splat}');
```

### Answer

Only `/dogs/1` (it also runs for `/dogs/`, with the trailing slash)

### Why

The braces make only the wildcard optional; the `/` before them is still
required, so `/dogs` does not match. The middleware docs say the same: the
braces make `abcd/` match, and bare `abcd` is not covered. On 12.1.0,
`'dogs{/*splat}'` ran for both `/dogs` and `/dogs/1`; put the slash inside the
optional group.

### Verified-output

```text
GET /dogs -> 200 list | middleware ran: no
GET /dogs/ -> 200 list | middleware ran: yes
GET /dogs/1 -> 200 one | middleware ran: yes
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3; the harness prints status, body and whether the middleware ran

## nestjs-L2-02-middleware-q10

```yaml
id: nestjs-L2-02-middleware-q10
skill: nestjs
level: L2
lesson: nestjs-L2-02-middleware
format: mcq
difficulty: 2
tags: [functional-middleware, class-middleware, dependency-injection]
source: https://docs.nestjs.com/middleware
last-verified: 2026-09-26
status: verified
```

### Stem

When is plain functional middleware (`function logger(req, res, next)`) the
better choice over a class?

### Options

- A) When it must run before guards, which class middleware cannot do
- B) When it must run for every route, which classes cannot cover
- C) When it has no dependencies to inject and needs no Nest services
- D) When it must end the response itself instead of calling `next()`

### Answer

C

### Why

The docs suggest functional middleware "whenever your middleware doesn't need
any dependencies". A class earns its place only when Nest must inject
something into it.

### Why not

- A) Both kinds run before guards; the lifecycle position is identical.
- B) Class middleware can target every route with `forRoutes('*path')`.
- D) Both kinds can end the response.

## nestjs-L2-02-middleware-q11

```yaml
id: nestjs-L2-02-middleware-q11
skill: nestjs
level: L2
lesson: nestjs-L2-02-middleware
format: command-recall
difficulty: 2
tags: [cli, generate, middleware]
source: https://docs.nestjs.com/cli/usages
last-verified: 2026-09-26
status: verified
```

### Stem

Which Nest CLI command scaffolds `src/logger/logger.middleware.ts` without a
spec file?

### Answer

`nest g middleware logger --no-spec` (accepted: `nest generate middleware
logger --no-spec`, `nest g mi logger --no-spec`)

### Why

The `middleware` schematic (alias `mi`) creates the class in its own folder
(real dry run: `CREATE src/logger/logger.middleware.ts`). Unlike services, it
does not edit a module; binding happens in `configure()`.

## nestjs-L2-02-middleware-q12

```yaml
id: nestjs-L2-02-middleware-q12
skill: nestjs
level: L2
lesson: nestjs-L2-02-middleware
format: mcq
difficulty: 3
trap: true
tags: [exception-filters, middleware-errors, filter-scope]
source: https://docs.nestjs.com/middleware
last-verified: 2026-09-26
status: verified
```

### Stem

`SecretController` has `@UseFilters(CatchAllFilter)`, which answers 418 for
anything. Middleware bound to `'secret'` throws
`new ForbiddenException('no token')`. What does the client get?

### Options

- A) 418 from `CatchAllFilter`, because it is bound to the route's controller
- B) 500, because exceptions thrown in middleware are always treated as fatal
- C) No response: an exception in middleware leaves the request unanswered
- D) 403 `{"message":"no token","error":"Forbidden","statusCode":403}`

### Answer

D

### Why

Middleware runs before Nest knows which controller handles the request, so
controller- and route-scoped filters cannot apply; the exception reaches the
global layer and gets the standard body (real run: 403, not 418).

### Why not

- A) Scoped filters wrap the handler's pipeline, which middleware precedes.
- B) The exception keeps its HTTP status; it is not downgraded to 500.
- C) Thrown exceptions are caught and answered; only a missing `next()`
  hangs.
