---
lesson: nestjs-L1-01-modules-basics
title: Modules basics
skill: nestjs
track: core-architecture
level: L1
status: verified
version-pin: "NestJS 12.x (Node 22)"
question-count: 12
updated: 2026-09-26
---

## nestjs-L1-01-modules-basics-q01

```yaml
id: nestjs-L1-01-modules-basics-q01
skill: nestjs
level: L1
lesson: nestjs-L1-01-modules-basics
format: mcq
difficulty: 1
tags: [modules, exports, encapsulation]
source: https://docs.nestjs.com/modules
last-verified: 2026-09-26
status: verified
```

### Stem

What does listing a provider in a module's `exports` array do?

### Options

- A) Makes the provider injectable in modules that import this module
- B) Makes the provider injectable in every module, imported or not
- C) Lets this module's own controllers inject the provider at all
- D) Publishes the provider's methods as routes under the module path

### Answer

A

### Why

Modules encapsulate their providers: a class can inject only providers of its
own module or providers *exported* by a module it imports. The docs call the
exported providers the module's "public interface, or API".

### Why not

- B) That is `@Global()` behavior, and even a global module must be
  registered once; plain `exports` reaches importers only.
- C) The module's own classes already see everything in `providers`;
  `exports` is about other modules.
- D) Routes come from `@Controller()` classes, not from exported providers
  (a REST-framework "auto-expose services" mental model).

## nestjs-L1-01-modules-basics-q02

```yaml
id: nestjs-L1-01-modules-basics-q02
skill: nestjs
level: L1
lesson: nestjs-L1-01-modules-basics
format: debug-snippet
difficulty: 2
tags: [modules, exports, unknown-dependencies]
source: https://docs.nestjs.com/faq/common-errors
last-verified: 2026-09-26
status: verified
```

### Stem

Startup fails with the error below. Which change fixes it while keeping a
single shared `UsersService` instance?

### Code

```ts
@Module({ providers: [UsersService] })
export class UsersModule {}

@Module({ imports: [UsersModule], providers: [OrdersService] })
export class OrdersModule {}
// OrdersService: constructor(private users: UsersService) {}
```

```text
Nest can't resolve dependencies of the OrdersService (?). Please make sure
that the argument UsersService at index [0] is available in the OrdersModule
module.
```

### Options

- A) Also list `UsersService` in the `providers` array of `OrdersModule`
- B) Add `exports: [UsersService]` to the `@Module()` of `UsersModule`
- C) Move `UsersService` into the `imports` array of `OrdersModule` instead
- D) Decorate `UsersService` with `@Injectable({ scope: Scope.DEFAULT })`

### Answer

B

### Why

`OrdersModule` already imports `UsersModule`, but an import only exposes what
the imported module exports. Exporting `UsersService` makes the one instance
owned by `UsersModule` visible to `OrdersModule` (error text copied from a run
on `@nestjs/core@12.1.0`).

### Why not

- A) This boots, but creates a second, separate `UsersService` owned by
  `OrdersModule` — the duplicate-provider mistake the common-errors FAQ warns
  about.
- C) `imports` takes modules; Nest rejects an `@Injectable()` class there at
  startup.
- D) Default scope is already singleton; scope has nothing to do with
  module visibility.

## nestjs-L1-01-modules-basics-q03

```yaml
id: nestjs-L1-01-modules-basics-q03
skill: nestjs
level: L1
lesson: nestjs-L1-01-modules-basics
format: predict-output
difficulty: 2
tags: [modules, shared-modules, singleton]
source: https://docs.nestjs.com/modules
last-verified: 2026-09-26
status: verified
```

### Stem

Two feature modules import the same `SharedModule`. What does the last line
print?

### Code

```ts
let created = 0;
@Injectable() class CounterService { n = 0; constructor() { created++; } }
@Module({ providers: [CounterService], exports: [CounterService] })
class SharedModule {}

@Injectable() class AService { constructor(public c: CounterService) {} }
@Injectable() class BService { constructor(public c: CounterService) {} }
@Module({ imports: [SharedModule], providers: [AService], exports: [AService] })
class AModule {}
@Module({ imports: [SharedModule], providers: [BService], exports: [BService] })
class BModule {}
@Module({ imports: [AModule, BModule] })
class AppModule {}

const app = await NestFactory.create(AppModule, { logger: false });
const a = app.get(AService), b = app.get(BService);
a.c.n++; b.c.n++;
console.log(a.c === b.c, a.c.n, created);
```

### Answer

`true 2 1`

### Why

Modules are singletons: `SharedModule` is instantiated once no matter how many
modules import it, so both services receive the same `CounterService`. One
construction, two increments on one object.

### Verified-output

```text
true 2 1
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3

## nestjs-L1-01-modules-basics-q04

```yaml
id: nestjs-L1-01-modules-basics-q04
skill: nestjs
level: L1
lesson: nestjs-L1-01-modules-basics
format: predict-output
difficulty: 2
tags: [modules, duplicate-providers, singleton]
source: https://docs.nestjs.com/faq/common-errors
last-verified: 2026-09-26
status: verified
```

### Stem

This time the same class is listed in the `providers` of two modules. What
does the last line print?

### Code

```ts
let created = 0;
@Injectable() class Counter { n = 0; constructor() { created++; } }
@Injectable() class X1 { constructor(public c: Counter) {} }
@Injectable() class X2 { constructor(public c: Counter) {} }
@Module({ providers: [Counter, X1], exports: [X1] }) class M1 {}
@Module({ providers: [Counter, X2], exports: [X2] }) class M2 {}
@Module({ imports: [M1, M2] }) class AppModule {}

const app = await NestFactory.create(AppModule, { logger: false });
const a = app.get(X1), b = app.get(X2);
a.c.n++; b.c.n++;
console.log(a.c === b.c, a.c.n, b.c.n, created);
```

### Answer

`false 1 1 2`

### Why

"Singleton" in Nest means one instance *per provider registration*, and every
module that lists a class in `providers` registers it again. The fix is to
provide it in one module, export it, and import that module.

### Verified-output

```text
false 1 1 2
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3

## nestjs-L1-01-modules-basics-q05

```yaml
id: nestjs-L1-01-modules-basics-q05
skill: nestjs
level: L1
lesson: nestjs-L1-01-modules-basics
format: mcq
difficulty: 2
tags: [modules, imports, providers]
source: https://docs.nestjs.com/faq/common-errors
last-verified: 2026-09-26
status: verified
```

### Stem

A teammate writes `@Module({ imports: [UsersService] })`, where
`UsersService` is an `@Injectable()` class. What happens at startup?

### Options

- A) Nest registers it as a provider anyway and prints a deprecation warning
- B) The app boots, but classes that inject `UsersService` receive `undefined`
- C) Nest wraps the class in an anonymous module that re-exports it globally
- D) Bootstrap fails: the error says to move it to the `providers` array

### Answer

D

### Why

Nest checks the `imports` array for classes that are not modules. The v12
message reads: `"UsersService" is decorated with @Injectable() and cannot
appear in the "imports" array of a module. Please move "UsersService" to the
"providers" array of the importing module instead.`

### Why not

- A) No silent coercion exists; misplacing a provider is a hard error.
- B) `undefined` injection is the `import type`/interface failure mode, not
  this one — and this one never reaches runtime.
- C) Carries over Angular's standalone-component import habit; Nest has no
  such wrapping.

## nestjs-L1-01-modules-basics-q06

```yaml
id: nestjs-L1-01-modules-basics-q06
skill: nestjs
level: L1
lesson: nestjs-L1-01-modules-basics
format: fill-blank
difficulty: 1
tags: [modules, providers, module-metadata]
source: https://docs.nestjs.com/modules
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so `OrdersService` is created and owned by this module.

### Code

```ts
@Module({
  imports: [UsersModule],
  controllers: [OrdersController],
  ____: [OrdersService],
})
export class OrdersModule {}
```

### Answer

`providers`

### Why

The `providers` array lists the classes (or custom providers) the module's
injector instantiates and can inject into its own controllers and providers;
`exports` then decides which of them other modules may see.

## nestjs-L1-01-modules-basics-q07

```yaml
id: nestjs-L1-01-modules-basics-q07
skill: nestjs
level: L1
lesson: nestjs-L1-01-modules-basics
format: mcq
difficulty: 2
tags: [global-modules, modules, unknown-dependencies]
source: https://docs.nestjs.com/modules
last-verified: 2026-09-26
status: verified
```

### Stem

`CfgModule` is decorated with `@Global()` and exports the token `'CFG2'`, but
no module anywhere imports `CfgModule`. A service in `AppModule` injects
`'CFG2'`. What happens?

### Options

- A) It resolves, since `@Global()` exposes exports without any import at all
- B) It resolves lazily on the first request, when Nest scans global modules
- C) Startup fails with "Nest can't resolve dependencies of" that service
- D) Nest auto-imports every `@Global()` module it finds in compiled files

### Answer

C

### Why

`@Global()` removes the need for *consumers* to import the module, but the
global module itself must still be part of the module graph — the docs say to
register global modules once, typically in the root module. Unregistered, the
token is simply unknown (`argument "CFG2" at index [0]` in a real run).

### Why not

- A) Confuses "no import needed by consumers" with "no registration needed".
- B) Nest resolves the whole graph at bootstrap; nothing is deferred to the
  first request.
- D) Classpath scanning is a Spring habit; Nest only walks modules reachable
  from the root.

## nestjs-L1-01-modules-basics-q08

```yaml
id: nestjs-L1-01-modules-basics-q08
skill: nestjs
level: L1
lesson: nestjs-L1-01-modules-basics
format: fill-blank
difficulty: 2
tags: [modules, re-export, exports]
source: https://docs.nestjs.com/modules
last-verified: 2026-09-26
status: verified
```

### Stem

`CoreModule` should hand everything `SharedModule` exports on to any module
that imports `CoreModule`. Fill the blank.

### Code

```ts
@Module({
  imports: [SharedModule],
  exports: [____],
})
export class CoreModule {}
```

### Answer

`SharedModule`

### Why

A module can re-export a module it imports; importers of `CoreModule` then see
`SharedModule`'s exported providers without importing it themselves (verified:
a provider injecting `SharedModule`'s service booted with only `CoreModule`
imported).

## nestjs-L1-01-modules-basics-q09

```yaml
id: nestjs-L1-01-modules-basics-q09
skill: nestjs
level: L1
lesson: nestjs-L1-01-modules-basics
format: mcq
difficulty: 1
tags: [modules, controllers, module-graph]
source: https://docs.nestjs.com/controllers
last-verified: 2026-09-26
status: verified
```

### Stem

`OrphanController` (path `'orphan'`) sits in `OrphanModule`, but no module
reachable from `AppModule` imports `OrphanModule`. What does `GET /orphan`
return?

### Options

- A) 404 `Cannot GET /orphan`: Nest mounts only modules reachable from the root
- B) 200: Nest discovers every `@Controller()` class present in compiled files
- C) 500: the orphaned controller fails to initialize on its first request
- D) No response: bootstrap fails and names `OrphanModule` as unreachable

### Answer

A

### Why

Nest builds its module graph by walking `imports` from the root module passed
to `NestFactory.create()`; controllers must be registered in a module that is
part of that graph. Nothing else is scanned, so the route never exists (real
response: `{"message":"Cannot GET /orphan","error":"Not Found","statusCode":404}`).

### Why not

- B) Classpath/component scanning is Spring's model, not Nest's.
- C) Controllers are instantiated at bootstrap, not per request; an unmounted
  one is simply absent.
- D) Unreferenced modules are not an error; Nest never learns they exist.

## nestjs-L1-01-modules-basics-q10

```yaml
id: nestjs-L1-01-modules-basics-q10
skill: nestjs
level: L1
lesson: nestjs-L1-01-modules-basics
format: command-recall
difficulty: 1
tags: [cli, modules, generate]
source: https://docs.nestjs.com/cli/usages
last-verified: 2026-09-26
status: verified
```

### Stem

Which Nest CLI command creates `src/users/users.module.ts` and adds
`UsersModule` to the root module's `imports`?

### Answer

`nest g module users` (accepted: `nest generate module users`,
`nest g mo users`)

### Why

`nest generate` (alias `g`) runs a schematic; the `module` schematic (alias
`mo`) writes the file in its own folder and updates the parent module. A real
run printed `CREATE src/users/users.module.ts` and
`UPDATE src/app.module.ts`.

## nestjs-L1-01-modules-basics-q11

```yaml
id: nestjs-L1-01-modules-basics-q11
skill: nestjs
level: L1
lesson: nestjs-L1-01-modules-basics
format: mcq
difficulty: 2
tags: [modules, module-class, injection]
source: https://docs.nestjs.com/modules
last-verified: 2026-09-26
status: verified
```

### Stem

What happens with this module class?

```ts
@Module({ providers: [UsersService] })
export class AppModule {
  constructor(private users: UsersService) {}
}
```

### Options

- A) Bootstrap fails, because Nest never calls a module class's constructor
- B) The constructor runs, but `users` is `undefined` since modules come first
- C) Nest builds a second `UsersService` just for the module class itself
- D) The constructor receives the module's `UsersService` instance normally

### Answer

D

### Why

Module classes take part in DI: the docs note a module class can inject
providers, for example for configuration. The reverse is not allowed — module
classes cannot themselves be injected as providers, because of circular
dependencies.

### Why not

- A) Treats `@Module()` as a pure metadata holder; Nest does instantiate the
  class and resolve its constructor.
- B) Nest resolves the providers a module class needs before constructing it.
- C) Providers are singletons per module registration; the module class gets
  the same instance its services get.

## nestjs-L1-01-modules-basics-q12

```yaml
id: nestjs-L1-01-modules-basics-q12
skill: nestjs
level: L1
lesson: nestjs-L1-01-modules-basics
format: predict-output
difficulty: 2
tags: [global-modules, modules, injection]
source: https://docs.nestjs.com/modules
last-verified: 2026-09-26
status: verified
```

### Stem

`FeatureModule` never imports `CfgModule`. What does the last line print?

### Code

```ts
@Global()
@Module({ providers: [{ provide: 'CFG', useValue: 42 }], exports: ['CFG'] })
class CfgModule {}

@Injectable() class NeedsCfg { constructor(@Inject('CFG') public v: number) {} }
@Module({ providers: [NeedsCfg], exports: [NeedsCfg] })
class FeatureModule {}

@Module({ imports: [CfgModule, FeatureModule] })
class AppModule {}

const app = await NestFactory.create(AppModule, { logger: false });
console.log(app.get(NeedsCfg).v);
```

### Answer

`42`

### Why

`CfgModule` is registered once (by the root module) and marked `@Global()`,
so its exports are visible to every module without per-module imports. That
is the whole point of `@Global()` — and also why the docs caution against
making everything global.

### Verified-output

```text
42
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3
