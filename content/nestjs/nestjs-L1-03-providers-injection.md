---
lesson: nestjs-L1-03-providers-injection
title: Providers & injection
skill: nestjs
track: core-architecture
level: L1
status: verified
version-pin: "NestJS 12.x (Node 22)"
question-count: 12
updated: 2026-09-26
---

## nestjs-L1-03-providers-injection-q01

```yaml
id: nestjs-L1-03-providers-injection-q01
skill: nestjs
level: L1
lesson: nestjs-L1-03-providers-injection
format: mcq
difficulty: 1
tags: [injectable, providers, ioc-container]
source: https://docs.nestjs.com/providers
last-verified: 2026-09-26
status: verified
```

### Stem

What does the `@Injectable()` decorator do to a class like `CatsService`?

### Options

- A) Registers the class in every module automatically, so no `providers` entry is needed
- B) Makes the class a singleton by wrapping its constructor in a caching proxy
- C) Attaches metadata declaring that the Nest IoC container can manage the class
- D) Exposes the class's public methods to controllers as injectable route handlers

### Answer

C

### Why

The docs: `@Injectable()` "attaches metadata to the class, declaring that
`CatsService` can be managed by the Nest IoC container." The class still has
to be listed in some module's `providers` to be instantiated.

### Why not

- A) Angular's `providedIn: 'root'` habit; Nest has no auto-registration.
- B) Singleton lifetime comes from the default injection scope, not from
  proxying the constructor.
- D) Routes come only from controller methods decorated with `@Get()` etc.

## nestjs-L1-03-providers-injection-q02

```yaml
id: nestjs-L1-03-providers-injection-q02
skill: nestjs
level: L1
lesson: nestjs-L1-03-providers-injection
format: debug-snippet
difficulty: 2
tags: [interfaces, injection-tokens, unknown-dependencies]
source: https://docs.nestjs.com/faq/common-errors
last-verified: 2026-09-26
status: verified
```

### Stem

Startup fails with the error shown. What is the root cause?

### Code

```ts
interface Store { get(): string }
@Injectable() class RedisStore implements Store { get() { return 'redis'; } }
@Injectable() class UsesStore { constructor(private s: Store) {} }

@Module({ providers: [RedisStore, UsesStore] })
export class AppModule {}
```

```text
Nest can't resolve dependencies of the UsesStore (?). Please make sure that
the argument at index [0] is available in the current module.
```

### Options

- A) `Store` is an interface, erased at compile time, so no runtime token exists
- B) `RedisStore` must be exported from `AppModule` before `UsesStore` can see it
- C) `RedisStore` must be declared before `UsesStore` in the `providers` array
- D) A class that implements an interface needs `@Injectable({ scope: Scope.TRANSIENT })`

### Answer

A

### Why

Nest resolves constructor parameters from TypeScript's emitted type metadata;
an interface has no runtime value, so the parameter's token is `Object` and
the message names no argument ("at index [0] is available in the current
module"). Inject by a class, an abstract class, or a string/symbol token with
`@Inject()`.

### Why not

- B) Exports matter between modules; both classes live in `AppModule`.
- C) Order in `providers` does not matter; Nest resolves the graph.
- D) Scope controls instance lifetime, not how the token is found.

## nestjs-L1-03-providers-injection-q03

```yaml
id: nestjs-L1-03-providers-injection-q03
skill: nestjs
level: L1
lesson: nestjs-L1-03-providers-injection
format: predict-output
difficulty: 3
trap: true
tags: [injectable, decorator-metadata, constructor-injection]
source: https://docs.nestjs.com/providers
last-verified: 2026-09-26
status: verified
```

### Stem

`Reporter` is listed in `providers` but has no decorator. What does the last
line print?

### Code

```ts
@Injectable() class Dep { v = 'dep'; }

class Reporter {
  constructor(public d: Dep) {}
}

@Module({ providers: [Dep, Reporter] })
class AppModule {}

const app = await NestFactory.create(AppModule, { logger: false });
console.log(app.get(Reporter).d);
```

### Answer

`undefined`

### Why

TypeScript emits `design:paramtypes` only for classes that carry a decorator.
With none, Nest sees no constructor dependencies and calls `new Reporter()`
with no arguments — no error, just `undefined` at runtime. `@Injectable()`
supplies both the metadata and the intent.

### Verified-output

```text
undefined
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3

## nestjs-L1-03-providers-injection-q04

```yaml
id: nestjs-L1-03-providers-injection-q04
skill: nestjs
level: L1
lesson: nestjs-L1-03-providers-injection
format: fill-blank
difficulty: 1
tags: [injectable, providers, decorators]
source: https://docs.nestjs.com/providers
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so the Nest container can manage this service and inject its
`UsersRepository` dependency.

### Code

```ts
@____()
export class UsersService {
  constructor(private readonly repo: UsersRepository) {}
}
```

### Answer

`Injectable`

### Why

`@Injectable()` marks the class as a provider and makes TypeScript emit its
constructor parameter types, which Nest uses as injection tokens.

## nestjs-L1-03-providers-injection-q05

```yaml
id: nestjs-L1-03-providers-injection-q05
skill: nestjs
level: L1
lesson: nestjs-L1-03-providers-injection
format: predict-output
difficulty: 1
tags: [singleton, default-scope, controllers]
source: https://docs.nestjs.com/providers
last-verified: 2026-09-26
status: verified
```

### Stem

The client calls `GET /a`, `GET /a`, then `GET /b`. What are the three
response bodies?

### Code

```ts
let n = 0;
@Injectable() class Svc { id = ++n; }

@Controller('a') class ACtl {
  constructor(private s: Svc) {}
  @Get() g() { return this.s.id; }
}
@Controller('b') class BCtl {
  constructor(private s: Svc) {}
  @Get() g() { return this.s.id; }
}

@Module({ controllers: [ACtl, BCtl], providers: [Svc] })
class AppModule {}
```

### Answer

`1`, `1`, `1`

### Why

Default scope is singleton: "Nest creates the instance once and shares it with
every class that depends on it." Both controllers share the one `Svc`, and
requests do not create new instances.

### Verified-output

```text
GET /a -> 200 1
GET /a -> 200 1
GET /b -> 200 1
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3; the harness prints `METHOD path -> status body`

## nestjs-L1-03-providers-injection-q06

```yaml
id: nestjs-L1-03-providers-injection-q06
skill: nestjs
level: L1
lesson: nestjs-L1-03-providers-injection
format: mcq
difficulty: 2
tags: [singleton, bootstrap, instantiation]
source: https://docs.nestjs.com/providers
last-verified: 2026-09-26
status: verified
```

### Stem

When is a default-scope provider's constructor called?

### Options

- A) Lazily, the first time a request reaches a handler that needs the provider
- B) During bootstrap, while `NestFactory.create()` resolves the module graph
- C) Once per incoming request, and the instance is dropped when it finishes
- D) The first time application code calls one of the provider's methods

### Answer

B

### Why

Singleton providers are instantiated during bootstrap and live until
shutdown (a constructor side effect ran before `create()` resolved in a real
run). This is why a failing constructor or missing dependency stops the app at
startup, not at the first request.

### Why not

- A) Lazy creation is Angular's lazy-module behavior; Nest builds all
  singletons up front.
- C) That describes `Scope.REQUEST`, not the default scope.
- D) Nest does not proxy methods; there is no first-call hook.

## nestjs-L1-03-providers-injection-q07

```yaml
id: nestjs-L1-03-providers-injection-q07
skill: nestjs
level: L1
lesson: nestjs-L1-03-providers-injection
format: debug-snippet
difficulty: 2
tags: [injection-tokens, string-tokens, inject-decorator]
source: https://docs.nestjs.com/fundamentals/custom-providers
last-verified: 2026-09-26
status: verified
```

### Stem

The value provider is registered, yet startup fails. What fixes it?

### Code

```ts
@Injectable() class Greeter { constructor(public prefix: string) {} }

@Module({ providers: [{ provide: 'PREFIX', useValue: 'hi' }, Greeter] })
export class AppModule {}
```

```text
Nest can't resolve dependencies of the Greeter (?). Please make sure that the
argument String at index [0] is available in the AppModule module.
```

### Options

- A) Declare the value provider after `Greeter` in the `providers` array
- B) Mark the parameter `@Optional()` so Nest injects the value it finds
- C) Rename the token to `'String'` so it matches the parameter's type
- D) Add `@Inject('PREFIX')` to the constructor parameter of `Greeter`

### Answer

D

### Why

Without `@Inject()`, Nest uses the parameter's emitted type — the global
`String` constructor — as the token, and nothing is registered under it.
Non-class tokens are always injected with `@Inject(token)`.

### Why not

- A) Provider order is irrelevant to resolution.
- B) `@Optional()` would make Nest inject `undefined` instead of failing; it
  does not change the lookup token.
- C) String tokens are compared by value to the `provide` key, but the
  missing token here is the `String` class object, not the text `'String'`.

## nestjs-L1-03-providers-injection-q08

```yaml
id: nestjs-L1-03-providers-injection-q08
skill: nestjs
level: L1
lesson: nestjs-L1-03-providers-injection
format: mcq
difficulty: 2
trap: true
tags: [import-type, decorator-metadata, unknown-dependencies]
source: https://docs.nestjs.com/faq/common-errors
last-verified: 2026-09-26
status: verified
```

### Stem

A linter auto-fix changed `import { Dep } from './dep.js'` to
`import type { Dep } from './dep.js'` in a file whose service injects `Dep`.
What happens at startup?

### Options

- A) Nothing changes: type imports and value imports emit identical metadata
- B) Nest injects a fresh `Dep` created outside the container on each call
- C) Resolution fails: the emitted parameter type is no longer the `Dep` class
- D) The provider becomes request-scoped because its type is resolved lazily

### Answer

C

### Why

`import type` is erased entirely, so the compiler cannot reference `Dep` in
`design:paramtypes` and emits a placeholder (`Function` in a real run:
"the argument Function at index [0]"). The common-errors FAQ lists `import
type` for class providers as a known cause.

### Why not

- A) Exactly the belief the auto-fix relies on; for decorator metadata the
  import kind matters.
- B) Nest never constructs dependencies outside its container.
- D) Scope is declared, never inferred from how a type is imported.

## nestjs-L1-03-providers-injection-q09

```yaml
id: nestjs-L1-03-providers-injection-q09
skill: nestjs
level: L1
lesson: nestjs-L1-03-providers-injection
format: fill-blank
difficulty: 2
tags: [property-injection, inject-decorator, providers]
source: https://docs.nestjs.com/providers
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank to use property-based injection instead of a constructor
parameter.

### Code

```ts
@Injectable()
export class ReportService {
  @____(Dep)
  private readonly dep: Dep;
}
```

### Answer

`Inject`

### Why

`@Inject()` on a property asks Nest to assign the provider after
construction. The docs recommend constructor injection for clarity, keeping
property injection for cases such as deep inheritance chains.

## nestjs-L1-03-providers-injection-q10

```yaml
id: nestjs-L1-03-providers-injection-q10
skill: nestjs
level: L1
lesson: nestjs-L1-03-providers-injection
format: cloze-config
difficulty: 2
tags: [tsconfig, decorator-metadata, typescript]
source: https://www.typescriptlang.org/docs/handbook/decorators.html
last-verified: 2026-09-26
status: verified
```

### Stem

Nest resolves `constructor(private users: UsersService)` from type metadata
the compiler emits. Fill the compiler option that makes TypeScript emit it.

### Config

```json
{
  "compilerOptions": {
    "experimentalDecorators": true,
    "____": true
  }
}
```

### Answer

`emitDecoratorMetadata`

### Why

With `emitDecoratorMetadata` (and `reflect-metadata` loaded), TypeScript
writes `design:paramtypes` for decorated classes; Nest reads it to find each
parameter's token. The `nest new` tsconfig in v12 sets both flags.

## nestjs-L1-03-providers-injection-q11

```yaml
id: nestjs-L1-03-providers-injection-q11
skill: nestjs
level: L1
lesson: nestjs-L1-03-providers-injection
format: mcq
difficulty: 2
tags: [optional-dependencies, optional-decorator, injection]
source: https://docs.nestjs.com/providers
last-verified: 2026-09-26
status: verified
```

### Stem

`constructor(@Optional() private m?: MetricsService)` — and no module provides
`MetricsService`. What does the constructor receive?

### Options

- A) `undefined`, and the application boots without an error
- B) A new `MetricsService` that Nest constructs on the fly
- C) `null`, which Nest uses to mark any missing provider
- D) Nothing: bootstrap fails, as `@Optional` only mutes logs

### Answer

A

### Why

The docs: with `@Optional()`, "if nothing is registered … Nest injects
`undefined` instead of failing at startup", so the class can fall back to a
default (real run printed `undefined`).

### Why not

- B) Nest never creates unregistered classes on demand.
- C) The placeholder is `undefined`, not `null`; code checking `=== null`
  misses it.
- D) `@Optional()` changes resolution itself, not just logging.

## nestjs-L1-03-providers-injection-q12

```yaml
id: nestjs-L1-03-providers-injection-q12
skill: nestjs
level: L1
lesson: nestjs-L1-03-providers-injection
format: mcq
difficulty: 2
tags: [constructor-injection, tokens, decorator-metadata]
source: https://docs.nestjs.com/providers
last-verified: 2026-09-26
status: verified
```

### Stem

Why does `constructor(private users: UsersService)` need no `@Inject()`,
while a string token does?

### Options

- A) Nest reads the compiled file at startup and matches parameter names to provider names
- B) The class `UsersService` is emitted as parameter metadata and is itself the token
- C) Nest matches parameters by position against the order of the `providers` array
- D) The `private` modifier tells Nest the parameter is a class-typed dependency

### Answer

B

### Why

For decorated classes TypeScript records each constructor parameter's runtime
type in `design:paramtypes`. A class type survives compilation as a value, so
it doubles as the injection token; a string has only the `String` type, so
the real token must be named with `@Inject()`.

### Why not

- A) Name-based matching is how AngularJS 1.x DI worked; Nest never reads
  source.
- C) Order in `providers` is irrelevant; tokens, not positions, are matched.
- D) Access modifiers only create class properties; they carry no DI meaning.
