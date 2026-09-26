---
lesson: nestjs-L2-01-custom-providers
title: Custom providers
skill: nestjs
track: core-architecture
level: L2
status: verified
version-pin: "NestJS 12.x (Node 22)"
question-count: 12
updated: 2026-09-26
---

## nestjs-L2-01-custom-providers-q01

```yaml
id: nestjs-L2-01-custom-providers-q01
skill: nestjs
level: L2
lesson: nestjs-L2-01-custom-providers
format: predict-output
difficulty: 2
tags: [use-class, custom-providers, tokens]
source: https://docs.nestjs.com/fundamentals/custom-providers
last-verified: 2026-09-26
status: verified
```

### Stem

What does the last line print?

### Code

```ts
@Injectable() class Logger { tag = 'real'; }
@Injectable() class DevLogger extends Logger { tag = 'dev'; }
@Injectable() class Consumer { constructor(public l: Logger) {} }

@Module({ providers: [{ provide: Logger, useClass: DevLogger }, Consumer] })
class AppModule {}

const app = await NestFactory.create(AppModule, { logger: false });
console.log(app.get(Consumer).l.tag);
```

### Answer

`dev`

### Why

The token stays `Logger`, so consumers keep their `Logger` type annotation,
but `useClass` tells Nest which class to instantiate for that token — the
standard way to swap implementations per environment.

### Verified-output

```text
dev
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3

## nestjs-L2-01-custom-providers-q02

```yaml
id: nestjs-L2-01-custom-providers-q02
skill: nestjs
level: L2
lesson: nestjs-L2-01-custom-providers
format: predict-output
difficulty: 2
trap: true
tags: [use-factory, inject-array, argument-order]
source: https://docs.nestjs.com/fundamentals/custom-providers
last-verified: 2026-09-26
status: verified
```

### Stem

What does `app.get('AB')` return?

### Code

```ts
@Module({
  providers: [
    { provide: 'A', useValue: 'a' },
    { provide: 'B', useValue: 'b' },
    { provide: 'AB', useFactory: (x: string, y: string) => x + y, inject: ['B', 'A'] },
  ],
})
class AppModule {}
```

### Answer

`ba`

### Why

The `inject` array is positional: its first token feeds the factory's first
parameter, and so on. Parameter names mean nothing to Nest, so a reordered
`inject` array silently swaps same-typed arguments.

### Verified-output

```text
ba
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3

## nestjs-L2-01-custom-providers-q03

```yaml
id: nestjs-L2-01-custom-providers-q03
skill: nestjs
level: L2
lesson: nestjs-L2-01-custom-providers
format: mcq
difficulty: 2
tags: [use-existing, aliases, singleton]
source: https://docs.nestjs.com/fundamentals/custom-providers
last-verified: 2026-09-26
status: verified
```

### Stem

`{ provide: 'ALIAS', useExisting: Logger }` sits next to a normal `Logger`
provider. A class injects both `Logger` and `@Inject('ALIAS')`. How do the two
injected values relate?

### Options

- A) Two instances: Nest builds a second `Logger` for the alias token
- B) A proxy object under `ALIAS` that forwards each call to `Logger`
- C) The same instance: `ALIAS` resolves to the existing `Logger` provider
- D) A shallow copy of `Logger`, made once when the alias is first resolved

### Answer

C

### Why

`useExisting` creates an alias — "two ways to access the same provider"; under
default scope both tokens resolve to one instance (real run: `alias === l`
was `true`).

### Why not

- A) That is what `useClass: Logger` under a new token would do.
- B) Nest injects the instance itself; there is no forwarding proxy.
- D) Nest never clones providers.

## nestjs-L2-01-custom-providers-q04

```yaml
id: nestjs-L2-01-custom-providers-q04
skill: nestjs
level: L2
lesson: nestjs-L2-01-custom-providers
format: fill-blank
difficulty: 2
tags: [use-factory, async-providers, custom-providers]
source: https://docs.nestjs.com/fundamentals/async-providers
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so the connection is built at startup from the injected
config.

### Code

```ts
export const connectionProvider = {
  provide: 'CONNECTION',
  ____: async (cfg: DbConfig) => createConnection(cfg.url),
  inject: ['DB_CONFIG'],
};
```

### Answer

`useFactory`

### Why

`useFactory` runs a function, injecting the tokens listed in `inject`, and
registers its return value; returning a promise makes it an async provider.

## nestjs-L2-01-custom-providers-q05

```yaml
id: nestjs-L2-01-custom-providers-q05
skill: nestjs
level: L2
lesson: nestjs-L2-01-custom-providers
format: what-breaks
difficulty: 3
trap: true
tags: [duplicate-tokens, use-value, configuration]
source: https://github.com/nestjs/nest/blob/v12.1.0/packages/core/injector/module.ts
last-verified: 2026-09-26
status: verified
```

### Stem

A PR spreads a shared provider list into `AppModule` to reduce boilerplate.
What breaks?

### Scenario

```ts
const sharedTestProviders = [{ provide: 'DB_URL', useValue: 'postgres://test' }];

@Module({
  providers: [
    { provide: 'DB_URL', useValue: 'postgres://prod' },
    ...sharedTestProviders,
    Repo, // constructor(@Inject('DB_URL') url: string)
  ],
})
export class AppModule {}
```

### Options

- A) Startup fails with a duplicate-token error naming `'DB_URL'`
- B) `Repo` silently receives `postgres://test`; the later entry wins
- C) `Repo` receives `postgres://prod`, since the first registration wins
- D) `Repo` receives both values as an array, one per registration

### Answer

B

### Why

Registering a token twice in one module is not an error: the later entry
replaces the earlier one (real run: `postgres://test`). Nothing warns, so the
bug surfaces only as the wrong database.

### Why not

- A) Nest has no duplicate-token check inside a module.
- C) "First wins" is how some DI containers and Express route order behave,
  not provider registration.
- D) Multi-providers (Angular's `multi: true`) do not exist in Nest.

## nestjs-L2-01-custom-providers-q06

```yaml
id: nestjs-L2-01-custom-providers-q06
skill: nestjs
level: L2
lesson: nestjs-L2-01-custom-providers
format: debug-snippet
difficulty: 2
tags: [use-factory, inject-array, unknown-dependencies]
source: https://docs.nestjs.com/faq/common-errors
last-verified: 2026-09-26
status: verified
```

### Stem

Startup fails with the error shown. What does it tell you?

### Code

```ts
@Module({
  providers: [
    { provide: 'MAILER', useFactory: (cfg: SmtpConfig) => new Mailer(cfg), inject: ['SMTP_CFG'] },
  ],
})
export class AppModule {}
```

```text
Nest can't resolve dependencies of the MAILER (?). Please make sure that the
argument "SMTP_CFG" at index [0] is available in the AppModule module.
```

### Options

- A) The factory must be `async`, since factories that use `inject` are awaited
- B) The factory's parameter needs `@Inject('SMTP_CFG')` like a constructor
- C) `'MAILER'` must be a class token, since factories cannot use strings
- D) Nothing in `AppModule`'s scope provides the `'SMTP_CFG'` token it needs

### Answer

D

### Why

Factory dependencies are resolved like constructor dependencies: the `(?)`
marks the unresolved slot and the message names the missing token and module.
Provide `'SMTP_CFG'` in `AppModule` or import a module that exports it.

### Why not

- A) Sync factories accept `inject` just fine.
- B) Parameter decorators do not apply to arrow-function parameters; the
  `inject` array already names the token.
- C) String tokens are valid for factory providers.

## nestjs-L2-01-custom-providers-q07

```yaml
id: nestjs-L2-01-custom-providers-q07
skill: nestjs
level: L2
lesson: nestjs-L2-01-custom-providers
format: fill-blank
difficulty: 3
tags: [use-factory, optional-dependencies, inject-array]
source: https://docs.nestjs.com/fundamentals/custom-providers
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so startup succeeds when no module provides `'TRACER'`, and the
factory falls back to a no-op.

### Code

```ts
{
  provide: 'TELEMETRY',
  useFactory: (tracer?: Tracer) => tracer ?? noopTracer,
  inject: [{ token: 'TRACER', ____: true }],
}
```

### Answer

`optional`

### Why

An `inject` entry of the form `{ token, optional: true }` makes Nest pass
`undefined` instead of failing when the token is missing — the factory
equivalent of `@Optional()` (real run returned the fallback).

## nestjs-L2-01-custom-providers-q08

```yaml
id: nestjs-L2-01-custom-providers-q08
skill: nestjs
level: L2
lesson: nestjs-L2-01-custom-providers
format: predict-output
difficulty: 2
tags: [use-value, object-identity, mutation]
source: https://docs.nestjs.com/fundamentals/custom-providers
last-verified: 2026-09-26
status: verified
```

### Stem

What does the last line print?

### Code

```ts
const shared = { n: 0 };

@Module({ providers: [{ provide: 'SHARED', useValue: shared }] })
class AppModule {}

const app = await NestFactory.create(AppModule, { logger: false });
console.log(app.get('SHARED') === shared);
```

### Answer

`true`

### Why

`useValue` registers the exact object you pass — no copy — so any code holding
a reference (tests, other modules, the file that exported it) mutates what
consumers see. Freeze or clone configuration objects if that matters.

### Verified-output

```text
true
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3

## nestjs-L2-01-custom-providers-q09

```yaml
id: nestjs-L2-01-custom-providers-q09
skill: nestjs
level: L2
lesson: nestjs-L2-01-custom-providers
format: mcq
difficulty: 2
tags: [symbol-tokens, string-tokens, tokens]
source: https://docs.nestjs.com/fundamentals/custom-providers
last-verified: 2026-09-26
status: verified
```

### Stem

A library exports `export const CACHE = Symbol('CACHE')` and uses it as a
provider token instead of the string `'CACHE'`. What does that buy?

### Options

- A) Only code importing the same symbol can register or inject that token
- B) Symbol tokens are resolved at compile time, skipping runtime DI lookup
- C) Symbol tokens make the provider global without needing module exports
- D) Symbol tokens let you drop `@Inject()` because Nest infers them by type

### Answer

A

### Why

Two `Symbol('CACHE')` calls produce different values, so an app's own
`'CACHE'` string (or another library's symbol) can never collide with or
override the library's provider. Injection still uses `@Inject(CACHE)` (real
run resolved a symbol-token value that way).

### Why not

- B) All tokens are resolved at runtime by Nest's injector.
- C) Visibility still follows module exports and imports.
- D) Symbols have no emitted type; `@Inject()` is still required.

## nestjs-L2-01-custom-providers-q10

```yaml
id: nestjs-L2-01-custom-providers-q10
skill: nestjs
level: L2
lesson: nestjs-L2-01-custom-providers
format: mcq
difficulty: 3
trap: true
tags: [use-factory, undefined, custom-providers]
source: https://docs.nestjs.com/fundamentals/custom-providers
last-verified: 2026-09-26
status: verified
```

### Stem

A factory provider `{ provide: 'U', useFactory: () => undefined }` is
injected into a service. What happens?

### Options

- A) Startup fails, reporting that factory `'U'` produced no value
- B) Nest retries the factory until it returns a defined value
- C) The service receives `undefined`, and startup reports nothing
- D) Nest substitutes an empty object `{}` for the missing value

### Answer

C

### Why

Nest registers whatever the factory returns, `undefined` included, and does
not validate it (real run: the consumer received `undefined`, no error). A
factory that swallows a failed connection this way defers the crash to the
first request.

### Why not

- A) Nest checks that the token *exists*, not that its value is defined.
- B) There is no retry logic in provider resolution.
- D) No default value is ever substituted.

## nestjs-L2-01-custom-providers-q11

```yaml
id: nestjs-L2-01-custom-providers-q11
skill: nestjs
level: L2
lesson: nestjs-L2-01-custom-providers
format: mcq
difficulty: 2
tags: [async-providers, use-factory, bootstrap]
source: https://docs.nestjs.com/fundamentals/async-providers
last-verified: 2026-09-26
status: verified
```

### Stem

`CONNECTION` is provided by `useFactory: async () => { await connect(); return
conn; }`. What does a service's `@Inject('CONNECTION') c` receive?

### Options

- A) A `Promise` that the service must `await` before each use of the connection
- B) The resolved connection: Nest awaits it before building dependents
- C) `undefined` at first, replaced once the promise settles later on
- D) An RxJS `Observable` that emits the connection when it is ready

### Answer

B

### Why

The docs: "Nest awaits resolution of the promise before instantiating any
class that depends on (injects) such a provider" (real run: `c instanceof
Promise` was `false`). Startup therefore waits for the connection.

### Why not

- A) The unwrap happens once, at bootstrap, not in consumer code.
- C) Constructor arguments are never patched after construction.
- D) Nest awaits promises here; it does not wrap them in observables.

## nestjs-L2-01-custom-providers-q12

```yaml
id: nestjs-L2-01-custom-providers-q12
skill: nestjs
level: L2
lesson: nestjs-L2-01-custom-providers
format: fill-blank
difficulty: 2
tags: [exports, custom-providers, tokens]
source: https://docs.nestjs.com/fundamentals/custom-providers
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so modules importing `DbModule` can `@Inject('CONNECTION')`.

### Code

```ts
const connectionProvider = { provide: 'CONNECTION', useFactory: connect };

@Module({
  providers: [connectionProvider],
  exports: [____],
})
export class DbModule {}
```

### Answer

`'CONNECTION'` (accepted: `connectionProvider`)

### Why

A custom provider is exported by its token or by the provider object itself;
both forms make the one instance owned by `DbModule` visible to importers
(both booted in real runs).
