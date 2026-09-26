---
lesson: nestjs-L3-01-dynamic-modules
title: Dynamic modules
skill: nestjs
track: core-architecture
level: L3
status: verified
version-pin: "NestJS 12.x (Node 22)"
question-count: 12
updated: 2026-09-26
---

## nestjs-L3-01-dynamic-modules-q01

```yaml
id: nestjs-L3-01-dynamic-modules-q01
skill: nestjs
level: L3
lesson: nestjs-L3-01-dynamic-modules
format: predict-output
difficulty: 3
tags: [dynamic-modules, register, per-consumer-config]
source: https://docs.nestjs.com/fundamentals/dynamic-modules
last-verified: 2026-09-26
status: verified
```

### Stem

`IdModule.register(o)` returns `{ module: IdModule, providers: [{ provide: OPTS, useValue: o }, IdGen], exports: [IdGen] }`.
`UsersSvc` and `OrdersSvc` both inject `IdGen`. What does the last line print?

### Code

```ts
@Module({ imports: [IdModule.register({ prefix: 'usr' })], providers: [UsersSvc] })
class UsersModule {}
@Module({ imports: [IdModule.register({ prefix: 'ord' })], providers: [OrdersSvc] })
class OrdersModule {}

const u = app.get(UsersSvc, { strict: false });
const o = app.get(OrdersSvc, { strict: false });
console.log(u.g.o.prefix, o.g.o.prefix, u.g === o.g);
```

### Answer

`usr ord false`

### Why

Each `register()` call produces its own module instance with its own options
provider, so each consumer gets an `IdGen` configured by the module that
imported it. This is the use case dynamic modules exist for: the consumer
shapes the host module's providers at import time.

### Verified-output

```text
usr ord false
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3

## nestjs-L3-01-dynamic-modules-q02

```yaml
id: nestjs-L3-01-dynamic-modules-q02
skill: nestjs
level: L3
lesson: nestjs-L3-01-dynamic-modules
format: predict-output
difficulty: 4
trap: true
min-version: "NestJS 11"
tags: [dynamic-modules, module-identity, opaque-keys]
source: https://github.com/nestjs/nest/blob/v12.1.0/packages/core/injector/container.ts
last-verified: 2026-09-26
status: verified
```

### Stem

Same `IdModule` as q01, but now both feature modules pass identical options.
`IdGen`'s constructor increments `created`. What does the last line print?

### Code

```ts
@Module({ imports: [IdModule.register({ prefix: 'x' })], providers: [UsersSvc] })
class UsersModule {}
@Module({ imports: [IdModule.register({ prefix: 'x' })], providers: [OrdersSvc] })
class OrdersModule {}

console.log(u.g === o.g, created);
```

### Answer

`false 2`

### Why

Since NestJS 11 the container keys dynamic modules by object reference
(`ByReferenceModuleOpaqueKeyFactory`) unless the app opts into
`moduleIdGeneratorAlgorithm: 'deep-hash'`. Two `register()` calls return two
objects, so Nest builds two modules and two `IdGen` instances even though the
options are equal (the same run with `'deep-hash'` printed `true 1`).

### Verified-output

```text
false 2
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3

## nestjs-L3-01-dynamic-modules-q03

```yaml
id: nestjs-L3-01-dynamic-modules-q03
skill: nestjs
level: L3
lesson: nestjs-L3-01-dynamic-modules
format: mcq
difficulty: 4
tags: [dynamic-modules, module-identity, connection-pools]
source: https://github.com/nestjs/nest/blob/v12.1.0/packages/core/injector/opaque-key-factory/by-reference-module-opaque-key-factory.ts
last-verified: 2026-09-26
status: verified
```

### Stem

Two feature modules each import `DbModule.register({ url })` with equal
options, and the app opens two connection pools. Which change inside the
feature modules gives them one shared pool?

### Options

- A) Pass one shared `opts` object to both `register(opts)` calls
- B) Decorate the `DbModule` class with `@Global()` before registering
- C) Call `register()` once, export the result, import that same constant
- D) Mark the pool provider `Scope.DEFAULT` so it stays one singleton

### Answer

C

### Why

The by-reference key is stored on the returned `DynamicModule` object, so
only importing the *same* object dedupes the module (real run: shared
constant → `same=true created=1`). A shared options object still yields two
fresh `DynamicModule` objects, and `@Global()` on the class did not merge two
`register()` calls either (`same=false created=2` for both).

### Why not

- A) Identity is taken from the returned module object, not its options.
- B) Global visibility does not merge two separately registered instances.
- D) Default scope is already singleton — per module instance, of which
  there are two.

## nestjs-L3-01-dynamic-modules-q04

```yaml
id: nestjs-L3-01-dynamic-modules-q04
skill: nestjs
level: L3
lesson: nestjs-L3-01-dynamic-modules
format: fill-blank
difficulty: 3
tags: [dynamic-modules, dynamic-module-interface, module-metadata]
source: https://docs.nestjs.com/fundamentals/dynamic-modules
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the one property a `DynamicModule` object cannot omit.

### Code

```ts
static register(options: IdOptions): DynamicModule {
  return {
    ____: IdModule,
    providers: [{ provide: ID_OPTIONS, useValue: options }, IdGen],
    exports: [IdGen],
  };
}
```

### Answer

`module`

### Why

"For a dynamic module, all properties of the module options object are
optional **except** `module`." It points Nest at the class whose `@Module()`
metadata the returned object extends; without it the run failed with
`metatype is not a constructor`.

## nestjs-L3-01-dynamic-modules-q05

```yaml
id: nestjs-L3-01-dynamic-modules-q05
skill: nestjs
level: L3
lesson: nestjs-L3-01-dynamic-modules
format: debug-snippet
difficulty: 3
tags: [configurable-module-builder, register-async, unknown-dependencies]
source: https://docs.nestjs.com/fundamentals/dynamic-modules
last-verified: 2026-09-26
status: verified
```

### Stem

`AppModule` imports `ConfigModule`, which exports `ConfigService`, yet boot
fails with the error below. What fixes it?

### Code

```ts
@Module({
  imports: [
    ConfigModule,
    IdGeneratorModule.registerAsync({
      useFactory: (c: ConfigService) => ({ prefix: c.get() }),
      inject: [ConfigService],
    }),
  ],
})
export class AppModule {}
// Nest can't resolve dependencies of the CONFIGURABLE_MODULE_OPTIONS[…] (?).
// Please make sure that the argument ConfigService at index [0] is
// available in the IdGeneratorModule module.
```

### Options

- A) Add `imports: [ConfigModule]` inside the `registerAsync({...})` options
- B) Move `ConfigModule` after the `registerAsync()` entry in `imports`
- C) Replace `inject: [ConfigService]` with a parameter `@Inject()` decorator
- D) Export `ConfigService` from `AppModule` so every child module sees it

### Answer

A

### Why

The factory runs inside the dynamic `IdGeneratorModule`, not inside
`AppModule`, so it can only inject what that module imports. The async
options' `imports` property exists for exactly this: "modules to import into
the dynamic module, so that the factory … can inject their exported
providers" (real run with it: `{"prefix":"cfg"}`).

### Why not

- B) Import order does not change which module the factory lives in.
- C) Factory functions declare dependencies through `inject`; parameter
  decorators do not apply to them.
- D) Exports flow to importers of `AppModule`, not down into modules it imports.

## nestjs-L3-01-dynamic-modules-q06

```yaml
id: nestjs-L3-01-dynamic-modules-q06
skill: nestjs
level: L3
lesson: nestjs-L3-01-dynamic-modules
format: predict-output
difficulty: 3
tags: [configurable-module-builder, set-extras, is-global]
source: https://docs.nestjs.com/fundamentals/dynamic-modules
last-verified: 2026-09-26
status: verified
```

### Stem

The builder declares `isGlobal` as an extra. What does the provider that
injects `MODULE_OPTIONS_TOKEN` log?

### Code

```ts
export const { ConfigurableModuleClass, MODULE_OPTIONS_TOKEN } =
  new ConfigurableModuleBuilder<{ prefix: string }>()
    .setExtras({ isGlobal: false }, (def, extras) => ({ ...def, global: extras.isGlobal }))
    .build();

// AppModule imports: IdGeneratorModule.register({ isGlobal: true, prefix: 'id' })
constructor(@Inject(MODULE_OPTIONS_TOKEN) o: object) { console.log(JSON.stringify(o)); }
```

### Answer

`{"prefix":"id"}`

### Why

Extras shape the module definition (here, `global`) and are stripped from the
options provider: "since `isGlobal` is declared as an extra property, it
isn't part of the options object provided by `MODULE_OPTIONS_TOKEN`".

### Verified-output

```text
{"prefix":"id"}
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3

## nestjs-L3-01-dynamic-modules-q07

```yaml
id: nestjs-L3-01-dynamic-modules-q07
skill: nestjs
level: L3
lesson: nestjs-L3-01-dynamic-modules
format: predict-output
difficulty: 3
tags: [dynamic-modules, module-metadata, exports]
source: https://docs.nestjs.com/fundamentals/dynamic-modules
last-verified: 2026-09-26
status: verified
```

### Stem

The class decorator provides and exports `IdGen`; `register()` adds only the
options provider. `UsersSvc` in `AppModule` injects `IdGen`. What is printed?

### Code

```ts
@Module({ providers: [IdGen], exports: [IdGen] })
class IdModule {
  static register(o: object): DynamicModule {
    return { module: IdModule, providers: [{ provide: OPTS, useValue: o }] };
  }
}
@Module({ imports: [IdModule.register({ prefix: 'merged' })], providers: [UsersSvc] })
class AppModule {}

console.log(app.get(UsersSvc).g.o.prefix);
```

### Answer

`merged`

### Why

The object a static method returns *extends* the `@Module()` metadata rather
than replacing it, so `IdGen` stays provided and exported while `register()`
contributes the options it needs.

### Verified-output

```text
merged
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3

## nestjs-L3-01-dynamic-modules-q08

```yaml
id: nestjs-L3-01-dynamic-modules-q08
skill: nestjs
level: L3
lesson: nestjs-L3-01-dynamic-modules
format: debug-snippet
difficulty: 4
tags: [configurable-module-builder, use-class, options-factory]
source: https://docs.nestjs.com/fundamentals/dynamic-modules
last-verified: 2026-09-26
status: verified
```

### Stem

The module is built with a plain `new ConfigurableModuleBuilder<Opts>().build()`.
Boot fails with `optionsFactory[self.factoryClassMethodKey] is not a function`.
What fixes it?

### Code

```ts
@Injectable()
class IdConfig {
  createOptions() { return { prefix: 'usr' }; }
}

IdGeneratorModule.registerAsync({ useClass: IdConfig })
```

### Options

- A) Swap `useClass` for `useExisting`, so Nest reuses the `IdConfig` instance
- B) Mark `IdConfig` `Scope.TRANSIENT`, so it is built fresh for the module
- C) List `IdConfig` in `AppModule` providers so Nest can instantiate it
- D) Rename `createOptions()` to `create()`, the builder's default method

### Answer

D

### Why

A `useClass` options factory must implement `ConfigurableModuleOptionsFactory`,
which "by default" means a `create()` method; a different name needs
`setFactoryMethodName('createOptions')` on the builder (real run after the
rename: options resolved to `{"prefix":"usr"}`).

### Why not

- A) `useExisting` calls the same method name on the reused instance.
- B) Scope changes when the class is built, not which method is called.
- C) The instance was created fine; the missing method is the problem.

## nestjs-L3-01-dynamic-modules-q09

```yaml
id: nestjs-L3-01-dynamic-modules-q09
skill: nestjs
level: L3
lesson: nestjs-L3-01-dynamic-modules
format: fill-blank
difficulty: 3
tags: [configurable-module-builder, for-root, method-names]
source: https://docs.nestjs.com/fundamentals/dynamic-modules
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the builder method so the generated class exposes `forRoot()` and
`forRootAsync()` instead of `register()` and `registerAsync()`.

### Code

```ts
export const { ConfigurableModuleClass, MODULE_OPTIONS_TOKEN } =
  new ConfigurableModuleBuilder<IdOptions>().____('forRoot').build();
```

### Answer

`setClassMethodName`

### Why

`ConfigurableModuleClass` generates `register()`/`registerAsync()` by default;
`setClassMethodName('forRoot')` renames the pair (real run: the generated
statics were `forRoot` and `forRootAsync`).

## nestjs-L3-01-dynamic-modules-q10

```yaml
id: nestjs-L3-01-dynamic-modules-q10
skill: nestjs
level: L3
lesson: nestjs-L3-01-dynamic-modules
format: what-breaks
difficulty: 3
trap: true
tags: [configurable-module-builder, for-root, upgrades]
source: https://docs.nestjs.com/fundamentals/dynamic-modules
last-verified: 2026-09-26
status: verified
```

### Stem

A shared library changes its module definition as shown. What happens in an
application that still imports `IdGeneratorModule.register({ prefix: 'id' })`?

### Scenario

```diff
 export const { ConfigurableModuleClass, MODULE_OPTIONS_TOKEN } =
-  new ConfigurableModuleBuilder<IdOptions>().build();
+  new ConfigurableModuleBuilder<IdOptions>().setClassMethodName('forRoot').build();
```

### Options

- A) `register()` keeps working as an alias that forwards to the new `forRoot()`
- B) Module loading throws `IdGeneratorModule.register is not a function`
- C) `register()` still works but now returns the module flagged as global
- D) Boot succeeds with a deprecation warning logged for `register()` calls

### Answer

B

### Why

The builder generates only the named pair, so the class has no `register`
static at all (real run: `IdGeneratorModule.register is not a function`). In
TypeScript the compile fails first; a JavaScript consumer or a cast hits the
runtime `TypeError` when the `imports` array is evaluated.

### Why not

- A) No alias is generated for the old name.
- C) Renaming the method has nothing to do with global registration.
- D) The builder emits no deprecation shim or warning.

## nestjs-L3-01-dynamic-modules-q11

```yaml
id: nestjs-L3-01-dynamic-modules-q11
skill: nestjs
level: L3
lesson: nestjs-L3-01-dynamic-modules
format: mcq
difficulty: 3
tags: [dynamic-modules, for-root, for-feature]
source: https://docs.nestjs.com/fundamentals/dynamic-modules
last-verified: 2026-09-26
status: verified
```

### Stem

`AppModule` calls `TypeOrmModule.forRoot(...)` and `UsersModule` calls
`TypeOrmModule.forFeature([User])`. Under the `@nestjs/` naming guidelines,
what does the `forFeature()` call do?

### Options

- A) Opens a second connection scoped to `UsersModule` using its own options
- B) Registers `UsersModule`'s entities globally so every module can use them
- C) Reuses the `forRoot()` setup, adjusted for `UsersModule`'s repositories
- D) Replaces the `forRoot()` options for the whole app with `UsersModule`'s

### Answer

C

### Why

`forRoot()` configures a module once for reuse across the app;
`forFeature()` "uses the configuration set up by `forRoot()`, but modifies
some of it for the needs of the calling module (e.g., which repositories the
module has access to". `register()` is the convention for per-caller config.

### Why not

- A) That describes `register()`-style per-caller configuration.
- B) `forFeature()` scopes repositories to the calling module, not globally.
- D) The root configuration stays shared and unchanged.

## nestjs-L3-01-dynamic-modules-q12

```yaml
id: nestjs-L3-01-dynamic-modules-q12
skill: nestjs
level: L3
lesson: nestjs-L3-01-dynamic-modules
format: predict-output
difficulty: 3
tags: [dynamic-modules, global-modules, for-root]
source: https://docs.nestjs.com/fundamentals/dynamic-modules
last-verified: 2026-09-26
status: verified
```

### Stem

`FeatureModule` provides `UsersSvc` (which injects `IdGen`) and imports
nothing. What does the last line print?

### Code

```ts
@Module({})
class IdModule {
  static forRoot(o: object): DynamicModule {
    return { module: IdModule, global: true,
      providers: [{ provide: OPTS, useValue: o }, IdGen], exports: [IdGen] };
  }
}
@Module({ imports: [IdModule.forRoot({ prefix: 'g' }), FeatureModule] })
class AppModule {}

console.log(app.get(UsersSvc, { strict: false }).g.o.prefix);
```

### Answer

`g`

### Why

`global: true` on the returned object makes the dynamic module's exports
visible everywhere once it is imported somewhere, the same effect `@Global()`
has on a static module; that is why `forRoot()`-style modules are registered
once in the root module.

### Verified-output

```text
g
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3
