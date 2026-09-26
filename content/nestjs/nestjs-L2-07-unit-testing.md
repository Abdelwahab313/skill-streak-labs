---
lesson: nestjs-L2-07-unit-testing
title: Unit testing with TestingModule
skill: nestjs
track: testing
level: L2
status: verified
version-pin: "NestJS 12.x (Node 22)"
question-count: 12
updated: 2026-09-26
---

## nestjs-L2-07-unit-testing-q01

```yaml
id: nestjs-L2-07-unit-testing-q01
skill: nestjs
level: L2
lesson: nestjs-L2-07-unit-testing
format: fill-blank
difficulty: 2
tags: [testing-module, compile, test-setup]
source: https://docs.nestjs.com/fundamentals/testing
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank that bootstraps the testing module and returns a
`TestingModule`.

### Code

```ts
const moduleRef = await Test.createTestingModule({
  controllers: [CatsController],
  providers: [CatsService],
}).____();
```

### Answer

`compile`

### Why

`createTestingModule()` returns a builder; `compile()` resolves the module
graph (asynchronously, hence `await`) and returns the `TestingModule` whose
`get()`/`resolve()` fetch instances.

## nestjs-L2-07-unit-testing-q02

```yaml
id: nestjs-L2-07-unit-testing-q02
skill: nestjs
level: L2
lesson: nestjs-L2-07-unit-testing
format: debug-snippet
difficulty: 2
tags: [testing-module, unknown-dependencies, mocks]
source: https://docs.nestjs.com/faq/common-errors
last-verified: 2026-09-26
status: verified
```

### Stem

`UsersService` has `constructor(repo: Repo, mailer: Mailer)`. The spec fails
in `compile()` with the error below. What fixes it?

### Code

```ts
await Test.createTestingModule({ providers: [UsersService, Repo] }).compile();
```

```text
Nest can't resolve dependencies of the UsersService (Repo, ?). Please make
sure that the argument Mailer at index [1] is available in the RootTestModule
module.
```

### Options

- A) Import `UsersModule`, since tests may not list providers directly at all
- B) Supply `Mailer`, e.g. `{ provide: Mailer, useValue: mailerStub }`
- C) Reorder the array to `[Repo, UsersService]` so `Repo` resolves first
- D) Call `.overrideProvider(Repo)` so that Nest skips `Repo` resolution

### Answer

B

### Why

The `(Repo, ?)` list shows `Repo` resolved and index `[1]` — `Mailer` —
missing from the implicit `RootTestModule`. A testing module needs every
dependency, real or stubbed (`useMocker` can auto-stub the rest).

### Why not

- A) Listing providers directly is the normal unit-test setup.
- C) Provider order never matters.
- D) `Repo` already resolved; overriding it does nothing for `Mailer`.

## nestjs-L2-07-unit-testing-q03

```yaml
id: nestjs-L2-07-unit-testing-q03
skill: nestjs
level: L2
lesson: nestjs-L2-07-unit-testing
format: predict-output
difficulty: 2
tags: [override-provider, mocks, imported-modules]
source: https://docs.nestjs.com/fundamentals/testing
last-verified: 2026-09-26
status: verified
```

### Stem

`UsersModule` provides `UsersService` and `Repo`, whose `find()` returns
`'real-db'`. What does the last line print?

### Code

```ts
const m = await Test.createTestingModule({ imports: [UsersModule] })
  .overrideProvider(Repo)
  .useValue({ find: () => 'mock-db' })
  .compile();

console.log(m.get(UsersService).find());
```

### Answer

`mock-db`

### Why

`overrideProvider()` swaps the provider wherever it is registered in the
compiled graph, including inside imported modules, before anything is
instantiated.

### Verified-output

```text
mock-db
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3, @nestjs/testing 12.1.0

## nestjs-L2-07-unit-testing-q04

```yaml
id: nestjs-L2-07-unit-testing-q04
skill: nestjs
level: L2
lesson: nestjs-L2-07-unit-testing
format: fill-blank
difficulty: 2
tags: [override-guard, e2e, guards]
source: https://docs.nestjs.com/fundamentals/testing
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so the e2e test bypasses `AuthGuard` with a stub that always
allows.

### Code

```ts
const moduleRef = await Test.createTestingModule({ imports: [UsersModule] })
  .overrideGuard(AuthGuard)
  .____({ canActivate: () => true })
  .compile();
```

### Answer

`useValue`

### Why

Every `override*()` method takes one of `useValue()`, `useClass()` or
`useFactory()`; `useValue` supplies a ready object (real run: 403 before the
override, 200 after).

## nestjs-L2-07-unit-testing-q05

```yaml
id: nestjs-L2-07-unit-testing-q05
skill: nestjs
level: L2
lesson: nestjs-L2-07-unit-testing
format: predict-output
difficulty: 3
trap: true
tags: [e2e, create-nest-application, init]
source: https://docs.nestjs.com/fundamentals/testing
last-verified: 2026-09-26
status: verified
```

### Stem

The guard is already overridden to allow. Which status does the request get?

### Code

```ts
const app = moduleRef.createNestApplication();
const res = await request(app.getHttpServer()).get('/users');
console.log(res.status);
```

### Answer

`404`

### Why

`createNestApplication()` only creates the app; routes are registered during
`app.init()` (or `listen()`). Without `await app.init()`, the HTTP server
exists but has no routes, so every request returns 404.

### Verified-output

```text
404
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3, @nestjs/testing 12.1.0, supertest 7.3.0

## nestjs-L2-07-unit-testing-q06

```yaml
id: nestjs-L2-07-unit-testing-q06
skill: nestjs
level: L2
lesson: nestjs-L2-07-unit-testing
format: what-breaks
difficulty: 3
trap: true
tags: [override-provider, compile, test-setup]
source: https://docs.nestjs.com/fundamentals/testing
last-verified: 2026-09-26
status: verified
```

### Stem

A shared helper compiles the module first, and one spec adds an override
afterwards. What breaks?

### Scenario

```ts
const builder = Test.createTestingModule({ imports: [UsersModule] });
const m = await builder.compile();

builder.overrideProvider(Repo).useValue({ find: () => 'late' });
const result = m.get(UsersService).find();
```

### Options

- A) The late call throws, reporting the module is already compiled
- B) `compile()` reruns lazily, so `result` is `'late'` after a delay
- C) Only providers resolved after the override see the stubbed `Repo`
- D) No error, but `result` is still the real `Repo`'s `'real-db'`

### Answer

D

### Why

Overrides are applied when `compile()` builds the graph; registering one
afterwards is silently ignored (real run: `real-db`). The spec then hits real
dependencies while looking like it stubbed them.

### Why not

- A) Nothing guards against a late override call.
- B) `compile()` runs once; there is no lazy recompile.
- C) Every singleton was already built during `compile()`.

## nestjs-L2-07-unit-testing-q07

```yaml
id: nestjs-L2-07-unit-testing-q07
skill: nestjs
level: L2
lesson: nestjs-L2-07-unit-testing
format: mcq
difficulty: 3
tags: [strict-mode, module-get, imported-modules]
source: https://docs.nestjs.com/fundamentals/testing
last-verified: 2026-09-26
status: verified
```

### Stem

The testing module imports `UsersModule`, where `Repo` lives. What does
`m.get(Repo, { strict: true })` do?

### Options

- A) Throws that it could not find `Repo` in the current (root) context
- B) Returns `Repo`, since `strict` only disables the scoped-provider check
- C) Returns a fresh `Repo`, since `strict` bypasses the singleton cache
- D) Returns `undefined`, since `strict` turns lookup failures into nulls

### Answer

A

### Why

`strict: true` limits the lookup to the module `get()` is called on; `Repo`
belongs to `UsersModule`, so it fails with `Nest could not find Repo element
(this provider does not exist in the current context)` (real run). Without
`strict`, the same call finds it.

### Why not

- B) Scope checks are separate; `strict` is about module boundaries.
- C) `strict` never creates instances.
- D) Failed lookups throw rather than return `undefined`.

## nestjs-L2-07-unit-testing-q08

```yaml
id: nestjs-L2-07-unit-testing-q08
skill: nestjs
level: L2
lesson: nestjs-L2-07-unit-testing
format: mcq
difficulty: 2
tags: [use-mocker, mocks, testing-module]
source: https://docs.nestjs.com/fundamentals/testing
last-verified: 2026-09-26
status: verified
```

### Stem

`UsersService` has six dependencies and a unit test cares about one. What
does chaining `.useMocker((token) => ...)` on the builder do?

### Options

- A) Replaces every provider, including `UsersService`, with a mock
- B) Records all calls to `UsersService` so assertions can inspect them
- C) Supplies a mock for each dependency the module does not provide
- D) Generates mocks from the TypeScript interfaces declared in the file

### Answer

C

### Why

The factory is called for each unresolved token, and its return value is
injected — the docs' auto-mocking pattern (real run: `providers:
[UsersService]` plus `useMocker` compiled and returned the mocked value).

### Why not

- A) Listed providers stay real; only missing dependencies are mocked.
- B) Call recording is the job of `vi.fn()`/`jest.fn()` inside the mocks.
- D) Interfaces do not exist at runtime; the factory receives tokens.

## nestjs-L2-07-unit-testing-q09

```yaml
id: nestjs-L2-07-unit-testing-q09
skill: nestjs
level: L2
lesson: nestjs-L2-07-unit-testing
format: predict-output
difficulty: 3
tags: [resolve, context-id, request-scope]
source: https://docs.nestjs.com/fundamentals/testing
last-verified: 2026-09-26
status: verified
```

### Stem

`ReqScoped` is `Scope.REQUEST`. What does the last line print?

### Code

```ts
const m = await Test.createTestingModule({ providers: [ReqScoped] }).compile();
const id = ContextIdFactory.create();
const a = await m.resolve(ReqScoped, id);
const b = await m.resolve(ReqScoped, id);
console.log(a === b);
```

### Answer

`true`

### Why

A context identifier names one DI sub-tree; resolving with the same `id`
returns the instance already created for it. Without a shared `id`, each
`resolve()` builds a new sub-tree.

### Verified-output

```text
true
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3, @nestjs/testing 12.1.0

## nestjs-L2-07-unit-testing-q10

```yaml
id: nestjs-L2-07-unit-testing-q10
skill: nestjs
level: L2
lesson: nestjs-L2-07-unit-testing
format: mcq
difficulty: 3
trap: true
tags: [override-provider, imported-modules, mocks]
source: https://docs.nestjs.com/fundamentals/testing
last-verified: 2026-09-26
status: verified
```

### Stem

A spec imports `UsersModule` (which provides `UsersService` and `Repo`) and
adds `providers: [{ provide: Repo, useValue: stub }]` to the testing module.
Which `Repo` does `UsersService` get?

### Options

- A) The stub, because root-level providers override those of imports
- B) An error, because `Repo` is now registered twice in one app graph
- C) The stub, but only when `UsersService` is resolved with `strict`
- D) The real `Repo` from `UsersModule`, its own module's registration

### Answer

D

### Why

`UsersService` resolves `Repo` in its own module first, where the real one is
registered; the root-level stub is a separate provider nobody inside
`UsersModule` sees (real run: `real-db`). Use `overrideProvider(Repo)`.

### Why not

- A) Angular's `TestBed` habit; Nest resolves from the consumer's module
  outward.
- B) Separate modules may each register the same token.
- C) `strict` affects `get()` lookups, not how providers are injected.

## nestjs-L2-07-unit-testing-q11

```yaml
id: nestjs-L2-07-unit-testing-q11
skill: nestjs
level: L2
lesson: nestjs-L2-07-unit-testing
format: order-steps
difficulty: 2
tags: [e2e, supertest, test-setup]
source: https://docs.nestjs.com/fundamentals/testing
last-verified: 2026-09-26
status: verified
```

### Stem

Order the steps of an e2e test that sends one real HTTP request through the
app.

### Steps

- A) `app = moduleRef.createNestApplication()`
- B) `await request(app.getHttpServer()).get('/users')`
- C) `moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile()`
- D) `await app.close()`
- E) `await app.init()`

### Answer

C, A, E, B, D

### Why

Compile the graph, create the app, `init()` it to register routes (skipping
it gives 404s), send requests to the underlying HTTP server, then `close()`
to release connections and run shutdown hooks.

## nestjs-L2-07-unit-testing-q12

```yaml
id: nestjs-L2-07-unit-testing-q12
skill: nestjs
level: L2
lesson: nestjs-L2-07-unit-testing
format: mcq
difficulty: 3
trap: true
tags: [override-guard, override-provider, guards]
source: https://docs.nestjs.com/fundamentals/testing
last-verified: 2026-09-26
status: verified
```

### Stem

`AuthGuard` is bound with `@UseGuards(AuthGuard)` and also listed in the
module's `providers`. An e2e spec calls
`.overrideProvider(AuthGuard).useValue({ canActivate: () => true })`. What do
requests get?

### Options

- A) Still 403: guards bound by `@UseGuards()` need `overrideGuard()`
- B) 200, because the class is a provider and so the override applies
- C) 200 for requests after the first, once the guard cache is flushed
- D) A compile error, since guards cannot be named in `overrideProvider`

### Answer

A

### Why

The guard that `@UseGuards()` runs is not the `providers` entry that
`overrideProvider()` replaced; `overrideGuard()` is the documented hook for
guards (real run: `overrideProvider` → 403, `overrideGuard` → 200).

### Why not

- B) The provider entry is replaced, but the decorator-bound guard is not
  that instance.
- C) There is no per-request guard cache to flush.
- D) `overrideProvider` accepts any token and compiles fine.
