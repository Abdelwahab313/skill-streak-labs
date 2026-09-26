---
lesson: nestjs-L3-03-custom-decorators
title: Custom decorators & metadata
skill: nestjs
track: request-lifecycle
level: L3
status: verified
version-pin: "NestJS 12.x (Node 22)"
question-count: 12
updated: 2026-09-26
---

## nestjs-L3-03-custom-decorators-q01

```yaml
id: nestjs-L3-03-custom-decorators-q01
skill: nestjs
level: L3
lesson: nestjs-L3-03-custom-decorators
format: predict-output
difficulty: 3
tags: [create-param-decorator, request-lifecycle, ordering]
source: https://docs.nestjs.com/custom-decorators
last-verified: 2026-09-26
status: verified
```

### Stem

A guard sets `req.user` and pushes `'guard'`; an interceptor pushes
`'interceptor'` before `next.handle()`; the `@User()` factory pushes
`'decorator'`. What body does `GET /d/order` return?

### Code

```ts
export const User = createParamDecorator((data: string, ctx: ExecutionContext) => {
  log.push('decorator');
  const user = ctx.switchToHttp().getRequest().user;
  return data ? user?.[data] : user;
});

@Get('order') @UseInterceptors(LogI)
order(@User('firstName') n: string) { log.push('handler'); return log.join(' > '); }
```

### Answer

`guard > interceptor > decorator > handler`

### Why

Custom param decorators are resolved with the handler's arguments, in the
same stage as pipes, which runs after guards and after interceptors'
before-code. That is why a decorator can rely on `req.user` set by an auth
guard.

### Verified-output

```text
GET /d/order -> 200 guard > interceptor > decorator > handler
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3

## nestjs-L3-03-custom-decorators-q02

```yaml
id: nestjs-L3-03-custom-decorators-q02
skill: nestjs
level: L3
lesson: nestjs-L3-03-custom-decorators
format: fill-blank
difficulty: 3
tags: [create-param-decorator, execution-context, http-context]
source: https://docs.nestjs.com/custom-decorators
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so the decorator reads the Express request.

### Code

```ts
export const User = createParamDecorator(
  (data: string, ctx: ExecutionContext) => {
    const request = ctx.____().getRequest();
    return data ? request.user?.[data] : request.user;
  },
);
```

### Answer

`switchToHttp`

### Why

`ExecutionContext` is transport-agnostic; `switchToHttp()` returns the HTTP
view whose `getRequest()` yields the platform request object. The same
decorator on a WebSocket or RPC handler would need `switchToWs()` or
`switchToRpc()`.

## nestjs-L3-03-custom-decorators-q03

```yaml
id: nestjs-L3-03-custom-decorators-q03
skill: nestjs
level: L3
lesson: nestjs-L3-03-custom-decorators
format: predict-output
difficulty: 4
trap: true
tags: [create-param-decorator, validation-pipe, validate-custom-decorators]
source: https://docs.nestjs.com/custom-decorators
last-verified: 2026-09-26
status: verified
```

### Stem

`app.useGlobalPipes(new ValidationPipe())` is set, and the guard's `req.user`
has `email: 'not-an-email'`. What does `GET /d/dto` return?

### Code

```ts
class UserDto { @IsEmail() email: string; }

@Get('dto')
dto(@User() u: UserDto) { return { email: u.email }; }
```

### Answer

`200 {"email":"not-an-email"}`

### Why

"By default, `ValidationPipe` does not validate arguments annotated with
custom decorators." Global pipes still run for the parameter, but this pipe
skips it unless `validateCustomDecorators: true` is set (real run with that
option on the parameter: `400 ["email must be an email"]`).

### Verified-output

```text
GET /d/dto -> 200 {"email":"not-an-email"}
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3

## nestjs-L3-03-custom-decorators-q04

```yaml
id: nestjs-L3-03-custom-decorators-q04
skill: nestjs
level: L3
lesson: nestjs-L3-03-custom-decorators
format: fill-blank
difficulty: 3
variant-of: nestjs-L3-03-custom-decorators-q03
tags: [create-param-decorator, validation-pipe, validate-custom-decorators]
source: https://docs.nestjs.com/custom-decorators
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the option so this pipe validates the value `@User()` returns.

### Code

```ts
@Get()
findOne(@User(new ValidationPipe({ ____: true })) user: UserDto) {}
```

### Answer

`validateCustomDecorators`

### Why

A pipe instance passed to a custom decorator is applied to that parameter,
exactly as with `@Body(pipe)`; `validateCustomDecorators` tells
`ValidationPipe` not to skip the `custom` parameter type.

## nestjs-L3-03-custom-decorators-q05

```yaml
id: nestjs-L3-03-custom-decorators-q05
skill: nestjs
level: L3
lesson: nestjs-L3-03-custom-decorators
format: predict-output
difficulty: 3
tags: [create-param-decorator, parse-int-pipe, data-argument]
source: https://docs.nestjs.com/custom-decorators
last-verified: 2026-09-26
status: verified
```

### Stem

The guard sets `req.user = { id: '42', … }`. What does `GET /d/int` return?

### Code

```ts
@Get('int')
int(@User('id', ParseIntPipe) id: number) { return { id, t: typeof id }; }
```

### Answer

`{"id":42,"t":"number"}`

### Why

Nest treats custom param decorators like `@Param()`: the first argument is
the factory's `data` (`'id'`), and any pipes after it transform the extracted
value, so `ParseIntPipe` turns `'42'` into `42`.

### Verified-output

```text
GET /d/int -> 200 {"id":42,"t":"number"}
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3

## nestjs-L3-03-custom-decorators-q06

```yaml
id: nestjs-L3-03-custom-decorators-q06
skill: nestjs
level: L3
lesson: nestjs-L3-03-custom-decorators
format: predict-output
difficulty: 4
trap: true
tags: [set-metadata, decorator-order, metadata]
source: https://www.typescriptlang.org/docs/handbook/decorators.html#decorator-composition
last-verified: 2026-09-26
status: verified
```

### Stem

Two decorators write the same metadata key. What does the last line print?

### Code

```ts
class C {
  @SetMetadata('k', 'top')
  @SetMetadata('k', 'bottom')
  h() {}
}
console.log(reflector.get('k', C.prototype.h));
```

### Answer

`top`

### Why

Stacked decorators are evaluated top-down but *applied* bottom-up, so
`'bottom'` is written first and `'top'` overwrites it. `SetMetadata` does not
merge values under the same key.

### Verified-output

```text
top
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3

## nestjs-L3-03-custom-decorators-q07

```yaml
id: nestjs-L3-03-custom-decorators-q07
skill: nestjs
level: L3
lesson: nestjs-L3-03-custom-decorators
format: predict-output
difficulty: 4
trap: true
variant-of: nestjs-L3-03-custom-decorators-q06
tags: [apply-decorators, decorator-order, metadata]
source: https://github.com/nestjs/nest/blob/v12.1.0/packages/common/decorators/core/apply-decorators.ts
last-verified: 2026-09-26
status: verified
```

### Stem

Now the same two writes go through `applyDecorators()`. What is printed?

### Code

```ts
const Both = () => applyDecorators(SetMetadata('k', 'first'), SetMetadata('k', 'second'));
class C { @Both() h() {} }
console.log(reflector.get('k', C.prototype.h));
```

### Answer

`second`

### Why

`applyDecorators()` loops over its arguments in array order, so the last
one written wins, the opposite of stacking the same decorators on the
method. Composed decorators that set one key should set it once.

### Verified-output

```text
second
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3

## nestjs-L3-03-custom-decorators-q08

```yaml
id: nestjs-L3-03-custom-decorators-q08
skill: nestjs
level: L3
lesson: nestjs-L3-03-custom-decorators
format: debug-snippet
difficulty: 4
trap: true
tags: [reflector, create-decorator, metadata-keys]
source: https://docs.nestjs.com/fundamentals/execution-context
last-verified: 2026-09-26
status: verified
```

### Stem

A refactor swapped the `SetMetadata` helper for `createDecorator`. Now
`RolesGuard` sees `undefined` roles on every route. What fixes it?

### Code

```ts
export const Roles = Reflector.createDecorator<string[]>();

// roles.guard.ts (unchanged)
const roles = this.reflector.get<string[]>('roles', ctx.getHandler());
```

### Options

- A) Call `Roles` with a spread, `@Roles('admin')`, rather than an array argument
- B) Read with `getAllAndOverride('roles', …)` so class metadata is checked too
- C) Pass the `Roles` decorator itself to `reflector.get()` instead of `'roles'`
- D) Register `Reflector` in the module's `providers` so the guard can see keys

### Answer

C

### Why

`createDecorator()` stores metadata under a generated key (`uid(21)` by
default, exposed as `Roles.KEY`), not under `'roles'`; the reader must pass
the decorator reference (real run: `get('roles', …)` → `undefined`,
`get(Roles, …)` → `['admin']`).

### Why not

- A) The decorator takes one typed argument; the key is still not `'roles'`.
- B) Checking more targets under the wrong key still finds nothing.
- D) `Reflector` was injected fine; the lookup key is what is wrong.

## nestjs-L3-03-custom-decorators-q09

```yaml
id: nestjs-L3-03-custom-decorators-q09
skill: nestjs
level: L3
lesson: nestjs-L3-03-custom-decorators
format: what-breaks
difficulty: 4
trap: true
min-version: "NestJS 12"
tags: [create-param-decorator, standard-schema, validate-custom-decorators]
source: https://docs.nestjs.com/application/validation
last-verified: 2026-09-26
status: verified
```

### Stem

A PR adds tenant validation. What does a request with
`x-tenant-id: abc` get?

### Scenario

```ts
app.useGlobalPipes(new StandardSchemaValidationPipe());

@Get('tenant')
tenant(@TenantId({ schema: z.uuid() }) t: string) { return { t }; }
```

### Options

- A) A 400 with `["Invalid UUID"]`, since the schema rejects the header
- B) A 200 with `{"t":"abc"}`, since custom decorators are skipped
- C) A 500, since `schema` is only accepted by the built-in decorators
- D) A 200 with `{"t":null}`, since failed schemas yield a null value

### Answer

B

### Why

"The pipe skips custom decorators unless you enable the
`validateCustomDecorators` option" (real run: 200 `{"t":"abc"}`, then 400
`{"message":["Invalid UUID"]…}` with the option on). The schema is attached,
but nothing runs it.

### Why not

- A) That is the behavior only with `validateCustomDecorators: true`.
- C) Custom decorators accept the `schema` option in v12.
- D) The pipe never ran, so the raw header value passes through.

## nestjs-L3-03-custom-decorators-q10

```yaml
id: nestjs-L3-03-custom-decorators-q10
skill: nestjs
level: L3
lesson: nestjs-L3-03-custom-decorators
format: fill-blank
difficulty: 3
tags: [apply-decorators, decorator-composition, guards]
source: https://docs.nestjs.com/custom-decorators
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the helper that bundles these decorators into one `@Auth('admin')`.

### Code

```ts
export function Auth(...roles: Role[]) {
  return ____(
    SetMetadata('roles', roles),
    UseGuards(AuthGuard, RolesGuard),
  );
}
```

### Answer

`applyDecorators`

### Why

`applyDecorators()` from `@nestjs/common` returns one decorator that applies
each argument to the same target, so a route needs a single `@Auth()` line
instead of repeating the metadata and guard binding everywhere.

## nestjs-L3-03-custom-decorators-q11

```yaml
id: nestjs-L3-03-custom-decorators-q11
skill: nestjs
level: L3
lesson: nestjs-L3-03-custom-decorators
format: mcq
difficulty: 3
tags: [set-metadata, create-decorator, metadata]
source: https://docs.nestjs.com/fundamentals/execution-context
last-verified: 2026-09-26
status: verified
```

### Stem

The team wants `@Roles('admin', 'editor')` with a variadic signature, read
under the plain string key `'roles'` by a shared guard. Which way to build it
fits?

### Options

- A) `(...roles: string[]) => SetMetadata('roles', roles)`, a small wrapper
- B) `Reflector.createDecorator<string[]>()`, which takes variadic arguments
- C) `createParamDecorator()`, since the roles are read per request anyway
- D) `applyDecorators()` alone, which accepts role strings as its arguments

### Answer

A

### Why

With `@SetMetadata()` "you have more control over the metadata key and value,
and you can create decorators that take more than one argument";
`createDecorator()` takes a single typed argument under a generated key
unless you pass `key`.

### Why not

- B) Its decorator takes one argument, and the key is generated.
- C) Parameter decorators produce handler arguments, not route metadata.
- D) It composes decorators; it does not store values by itself.

## nestjs-L3-03-custom-decorators-q12

```yaml
id: nestjs-L3-03-custom-decorators-q12
skill: nestjs
level: L3
lesson: nestjs-L3-03-custom-decorators
format: predict-output
difficulty: 4
tags: [reflector, create-decorator, transform]
source: https://github.com/nestjs/nest/blob/v12.1.0/packages/core/services/reflector.service.ts
last-verified: 2026-09-26
status: verified
```

### Stem

What does the last line print?

### Code

```ts
const Roles = Reflector.createDecorator<string[], Set<string>>({
  transform: (r) => new Set(r),
});
class C { @Roles(['admin', 'admin', 'ops']) h() {} }

const v = reflector.get(Roles, C.prototype.h);
console.log(v instanceof Set, v.size);
```

### Answer

`true 2`

### Why

`transform` runs when the decorator is applied, and the transformed value is
what gets stored and later returned by `reflector.get()`; the `Set` drops the
duplicate `'admin'`.

### Verified-output

```text
true 2
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3
