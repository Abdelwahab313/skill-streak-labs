---
lesson: nestjs-L2-03-guards-authorization
title: Guards & authorization
skill: nestjs
track: security-auth
level: L2
status: verified
version-pin: "NestJS 12.x (Node 22)"
question-count: 12
updated: 2026-09-26
---

## nestjs-L2-03-guards-authorization-q01

```yaml
id: nestjs-L2-03-guards-authorization-q01
skill: nestjs
level: L2
lesson: nestjs-L2-03-guards-authorization
format: fill-blank
difficulty: 2
tags: [can-activate, guards, interfaces]
source: https://docs.nestjs.com/guards
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank with the interface every guard implements.

### Code

```ts
@Injectable()
export class RolesGuard implements ____ {
  canActivate(context: ExecutionContext): boolean {
    return true;
  }
}
```

### Answer

`CanActivate`

### Why

A guard is an `@Injectable()` class implementing `CanActivate`; its single
method decides whether the current request may reach the handler.

## nestjs-L2-03-guards-authorization-q02

```yaml
id: nestjs-L2-03-guards-authorization-q02
skill: nestjs
level: L2
lesson: nestjs-L2-03-guards-authorization
format: predict-output
difficulty: 3
tags: [reflector, get-all-and-override, metadata]
source: https://docs.nestjs.com/fundamentals/execution-context
last-verified: 2026-09-26
status: verified
```

### Stem

`Roles = (...r: string[]) => SetMetadata('roles', r)`. The controller class
has `@Roles('admin')` and handler `b()` has `@Roles('editor')`. What does the
guard log for `GET /m/b`?

### Code

```ts
const roles = this.reflector.getAllAndOverride<string[]>('roles', [
  ctx.getHandler(),
  ctx.getClass(),
]);
console.log(JSON.stringify(roles));
```

### Answer

`["editor"]`

### Why

`getAllAndOverride` returns the first defined value in target order; with the
handler listed first, method-level metadata overrides the class-level
default.

### Verified-output

```text
["editor"]
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3

## nestjs-L2-03-guards-authorization-q03

```yaml
id: nestjs-L2-03-guards-authorization-q03
skill: nestjs
level: L2
lesson: nestjs-L2-03-guards-authorization
format: predict-output
difficulty: 3
tags: [reflector, get-all-and-merge, metadata]
source: https://docs.nestjs.com/fundamentals/execution-context
last-verified: 2026-09-26
status: verified
```

### Stem

Same decorators as q02 (`admin` on the class, `editor` on `b()`). What does
this log for `GET /m/b`?

### Code

```ts
const roles = this.reflector.getAllAndMerge<string[]>('roles', [
  ctx.getHandler(),
  ctx.getClass(),
]);
console.log(JSON.stringify(roles));
```

### Answer

`["editor","admin"]`

### Why

`getAllAndMerge` concatenates the arrays found on each target in the order
given, handler first. Use it when class roles should add to, not be replaced
by, method roles.

### Verified-output

```text
["editor","admin"]
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3

## nestjs-L2-03-guards-authorization-q04

```yaml
id: nestjs-L2-03-guards-authorization-q04
skill: nestjs
level: L2
lesson: nestjs-L2-03-guards-authorization
format: what-breaks
difficulty: 3
trap: true
tags: [reflector, metadata, authorization-bypass]
source: https://docs.nestjs.com/fundamentals/execution-context
last-verified: 2026-09-26
status: verified
```

### Stem

A refactor moves `@Roles('admin')` from each handler up to the controller
class to reduce repetition. The guard is unchanged. What breaks?

### Scenario

```ts
canActivate(ctx: ExecutionContext) {
  const roles = this.reflector.get<string[]>('roles', ctx.getHandler());
  if (!roles) return true;
  return roles.includes(ctx.switchToHttp().getRequest().user?.role);
}
```

### Options

- A) Startup fails, because class-level metadata needs a separate guard
- B) Every route now returns 403, because no role list matches any user
- C) Every route is now open, since the handler-only lookup finds nothing
- D) Only the first handler stays protected; later handlers are opened up

### Answer

C

### Why

`reflector.get(key, ctx.getHandler())` reads only the method; with the
decorator on the class it returns `undefined` (real run:
`handlerOnly=undefined`), and `if (!roles) return true` lets everyone in.
Reading `[ctx.getHandler(), ctx.getClass()]` with `getAllAndOverride` keeps
both placements working.

### Why not

- A) Nothing checks where metadata is placed at startup.
- B) Missing metadata takes the "no roles required" branch, not a denial.
- D) Every handler reads its own (now empty) metadata the same way.

## nestjs-L2-03-guards-authorization-q05

```yaml
id: nestjs-L2-03-guards-authorization-q05
skill: nestjs
level: L2
lesson: nestjs-L2-03-guards-authorization
format: mcq
difficulty: 3
trap: true
tags: [can-activate, return-values, truthiness]
source: https://github.com/nestjs/nest/blob/v12.1.0/packages/core/guards/guards-consumer.ts
last-verified: 2026-09-26
status: verified
```

### Stem

A typo leaves a guard as `canActivate(): any { return 'yes'; }`. What
happens to requests on its routes?

### Options

- A) They go through with 200, because `'yes'` counts as a truthy result
- B) They get 403, because Nest accepts nothing but the literal `true`
- C) They get 500, because a non-boolean result is rejected at runtime
- D) Startup fails, because Nest validates the guard's declared return type

### Answer

A

### Why

Nest treats the guard's (awaited) result as a truthy/falsy decision, so any
truthy value allows the request (real run: 200). Type the method as
`boolean | Promise<boolean> | Observable<boolean>` so the compiler catches
this.

### Why not

- B) There is no strict `=== true` check.
- C) Nest does not type-check guard results at runtime.
- D) TypeScript types are erased; `any` hides the mistake from the compiler
  too.

## nestjs-L2-03-guards-authorization-q06

```yaml
id: nestjs-L2-03-guards-authorization-q06
skill: nestjs
level: L2
lesson: nestjs-L2-03-guards-authorization
format: mcq
difficulty: 2
tags: [can-activate, async-guards, observables]
source: https://docs.nestjs.com/guards
last-verified: 2026-09-26
status: verified
```

### Stem

A guard must look up a session in Redis before deciding. Which return types
can its `canActivate()` use?

### Options

- A) Only `boolean`, so the Redis lookup must be done in middleware first
- B) `boolean` or `Promise<boolean>`, but not an RxJS `Observable<boolean>`
- C) `boolean`, `Promise<boolean>` or `Observable<boolean>`, all awaited
- D) Only `Promise<boolean>`, since Nest awaits every guard as `async`

### Answer

C

### Why

`CanActivate.canActivate` is typed `boolean | Promise<boolean> |
Observable<boolean>` and Nest resolves all three (real run: an async guard
returning `false` gave 403, `of(true)` gave 200).

### Why not

- A) Async guards are first-class; moving auth logic into middleware loses
  the `ExecutionContext`.
- B) Observables are supported, as with interceptors.
- D) Synchronous boolean guards are fine and common.

## nestjs-L2-03-guards-authorization-q07

```yaml
id: nestjs-L2-03-guards-authorization-q07
skill: nestjs
level: L2
lesson: nestjs-L2-03-guards-authorization
format: debug-snippet
difficulty: 2
tags: [unauthorized-exception, status-codes, guards]
source: https://docs.nestjs.com/guards
last-verified: 2026-09-26
status: verified
```

### Stem

The API spec says a missing token must yield 401, but clients get 403
`Forbidden resource`. What fixes it?

### Code

```ts
canActivate(ctx: ExecutionContext): boolean {
  const req = ctx.switchToHttp().getRequest();
  if (!req.headers.authorization) return false;
  return this.verify(req.headers.authorization);
}
```

### Options

- A) Return `null` instead of `false`, which Nest maps to an unauthenticated 401
- B) Throw `new UnauthorizedException()` in the missing-token branch
- C) Set `res.status(401)` on the response and then return `false`
- D) Decorate the handler with `@HttpCode(401)` to set the denial status

### Answer

B

### Why

A `false` result always becomes `ForbiddenException` (403). To answer with a
different status, throw that exception from the guard; Nest passes it to the
exception layer unchanged (real run: a throwing guard produced
`{"message":"Unauthorized","statusCode":401}`).

### Why not

- A) `null` is falsy and handled exactly like `false`.
- C) The 403 exception response overwrites the status you set.
- D) `@HttpCode` applies only to successful handler responses.

## nestjs-L2-03-guards-authorization-q08

```yaml
id: nestjs-L2-03-guards-authorization-q08
skill: nestjs
level: L2
lesson: nestjs-L2-03-guards-authorization
format: fill-blank
difficulty: 2
tags: [app-guard, global-guards, dependency-injection]
source: https://docs.nestjs.com/guards
last-verified: 2026-09-26
status: verified
```

### Stem

`RolesGuard` injects `Reflector`. Fill the blank so it applies to every route
and still gets its dependency injected.

### Code

```ts
@Module({
  providers: [{ provide: ____, useClass: RolesGuard }],
})
export class AppModule {}
```

### Answer

`APP_GUARD`

### Why

`APP_GUARD` (from `@nestjs/core`) registers a global guard through the module
system, so Nest constructs it with DI. `app.useGlobalGuards(new
RolesGuard(...))` would require building the instance yourself.

## nestjs-L2-03-guards-authorization-q09

```yaml
id: nestjs-L2-03-guards-authorization-q09
skill: nestjs
level: L2
lesson: nestjs-L2-03-guards-authorization
format: predict-output
difficulty: 2
tags: [execution-context, get-handler, get-class]
source: https://docs.nestjs.com/fundamentals/execution-context
last-verified: 2026-09-26
status: verified
```

### Stem

The guard is bound to `MCtl`, whose method `a()` handles `GET /m/a`. What
does it log for that request?

### Code

```ts
canActivate(ctx: ExecutionContext) {
  console.log(ctx.getType(), ctx.getHandler().name, ctx.getClass().name);
  return true;
}
```

### Answer

`http a MCtl`

### Why

`getType()` names the transport (`'http'`, `'rpc'`, `'ws'`), `getHandler()`
returns the method about to run and `getClass()` its controller — exactly
the references `Reflector` needs to read metadata.

### Verified-output

```text
http a MCtl
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3

## nestjs-L2-03-guards-authorization-q10

```yaml
id: nestjs-L2-03-guards-authorization-q10
skill: nestjs
level: L2
lesson: nestjs-L2-03-guards-authorization
format: mcq
difficulty: 3
tags: [lifecycle-order, pipes, guards]
source: https://docs.nestjs.com/guards
last-verified: 2026-09-26
status: verified
```

### Stem

A global `ValidationPipe({ transform: true })` converts `:id` to a number. A
guard compares `req.params.id` to `user.id` with `===`, where `user.id` is a
number. Why does the check always fail?

### Options

- A) `ValidationPipe` never transforms params, only bodies, so `id` is text
- B) Guards receive a frozen copy of the request, so values cannot change
- C) The guard runs after the handler, so it sees the pre-handler request
- D) Guards run before any pipe, so `req.params.id` is still the string

### Answer

D

### Why

"Guards are executed after all middleware, but before any interceptor or
pipe." Pipe transforms also apply only to the handler's arguments, never to
`req.params`, so the guard must convert (`Number(...)`) itself.

### Why not

- A) With `transform: true`, params declared as `number` are converted too.
- B) The request object is shared and mutable; no copy is made.
- C) Guards run before the handler; that is their purpose.

## nestjs-L2-03-guards-authorization-q11

```yaml
id: nestjs-L2-03-guards-authorization-q11
skill: nestjs
level: L2
lesson: nestjs-L2-03-guards-authorization
format: mcq
difficulty: 2
tags: [use-guards, guard-order, short-circuit]
source: https://docs.nestjs.com/guards
last-verified: 2026-09-26
status: verified
```

### Stem

A route has `@UseGuards(First, Second)`. `First` returns `false`. What
happens to `Second`?

### Options

- A) It never runs; the first denial ends the chain with a 403
- B) It runs, and the request passes if either guard returns `true`
- C) It runs first, since guards execute right-to-left like decorators
- D) It runs in parallel with `First`, and all results are then combined

### Answer

A

### Why

Guards listed in one `@UseGuards()` run in order and every one must allow;
the first falsy result throws `ForbiddenException` immediately (real run:
only `first` logged, then 403).

### Why not

- B) Guards are AND-ed, not OR-ed.
- C) Decorator evaluation order does not reorder the guards inside one
  `@UseGuards()` list.
- D) Guards run sequentially; a denial prevents later ones.

## nestjs-L2-03-guards-authorization-q12

```yaml
id: nestjs-L2-03-guards-authorization-q12
skill: nestjs
level: L2
lesson: nestjs-L2-03-guards-authorization
format: fill-blank
difficulty: 3
tags: [reflector, create-decorator, metadata]
source: https://docs.nestjs.com/fundamentals/execution-context
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank to create a strongly typed `@Roles([...])` decorator that the
guard reads with `this.reflector.get(Roles, ctx.getHandler())`.

### Code

```ts
import { Reflector } from '@nestjs/core';

export const Roles = Reflector.____<string[]>();
```

### Answer

`createDecorator`

### Why

`Reflector.createDecorator<T>()` returns a decorator that is also a typed
metadata key, so `reflector.get(Roles, ...)` returns `string[]` without a
string key (real run: `@Roles(['admin'])` read back as `["admin"]`).
`SetMetadata('roles', ...)` is the untyped alternative.
