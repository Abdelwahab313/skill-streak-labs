---
lesson: nestjs-L4-01-di-internals
title: DI internals & durable providers
skill: nestjs
track: core-architecture
level: L4
status: verified
version-pin: "NestJS 12.x (Node 22)"
question-count: 12
updated: 2026-09-26
---

## nestjs-L4-01-di-internals-q01

```yaml
id: nestjs-L4-01-di-internals-q01
skill: nestjs
level: L4
lesson: nestjs-L4-01-di-internals
format: predict-output
difficulty: 4
tags: [durable-providers, context-id-strategy, multi-tenancy]
source: https://docs.nestjs.com/fundamentals/injection-scopes
last-verified: 2026-09-26
status: verified
```

### Stem

`ContextIdFactory.apply(new AggregateByTenant())` maps each `x-tenant-id` to
one context id and resolves durable trees to it. `TenantDb` counts its
constructions in `built`. Five requests arrive; what is printed?

### Code

```ts
@Injectable({ scope: Scope.REQUEST, durable: true })
class TenantDb { constructor(@Inject(REQUEST) public req: any) { built++; } }

@Controller('d')
class DCtl { constructor(private db: TenantDb) {} @Get() g() { return this.db.req; } }

for (const t of ['A', 'A', 'A', 'B', 'B'])
  await fetch(url + '/d', { headers: { 'x-tenant-id': t } });
console.log(built);
```

### Answer

`2`

### Why

A durable provider is resolved in the sub-tree the strategy returns, one per
tenant here, so it is built once per tenant and reused by later requests from
that tenant. A plain request-scoped provider would have been built five times.

### Verified-output

```text
2
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3

## nestjs-L4-01-di-internals-q02

```yaml
id: nestjs-L4-01-di-internals-q02
skill: nestjs
level: L4
lesson: nestjs-L4-01-di-internals
format: predict-output
difficulty: 4
variant-of: nestjs-L4-01-di-internals-q01
tags: [durable-providers, request-provider, payload]
source: https://docs.nestjs.com/fundamentals/injection-scopes
last-verified: 2026-09-26
status: verified
```

### Stem

Same app. The strategy's `attach()` returns
`{ resolve: (info) => …, payload: { tenantId } }`. What body does one more
`GET /d` with `x-tenant-id: A` return?

### Code

```ts
console.log(await (await fetch(url + '/d', { headers: { 'x-tenant-id': 'A' } })).text());
```

### Answer

`{"tenantId":"A"}`

### Why

In a durable tree, "whenever you inject the `REQUEST` provider … the
`payload` object is injected", not the Express request: the tree outlives
any one request, so it cannot hold one.

### Verified-output

```text
{"tenantId":"A"}
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3

## nestjs-L4-01-di-internals-q03

```yaml
id: nestjs-L4-01-di-internals-q03
skill: nestjs
level: L4
lesson: nestjs-L4-01-di-internals
format: what-breaks
difficulty: 5
trap: true
tags: [durable-providers, request-provider, context-id-strategy]
source: https://docs.nestjs.com/fundamentals/injection-scopes
last-verified: 2026-09-26
status: verified
```

### Stem

A teammate's strategy returns only the resolver function, and the durable
`TenantDb` constructor reads `this.req.headers['x-tenant-id']`. What happens?

### Scenario

```ts
attach(contextId: ContextId, request: Request) {
  const sub = this.subTreeFor(request.headers['x-tenant-id']);
  return (info: HostComponentInfo) => (info.isTreeDurable ? sub : contextId);
}
```

### Options

- A) It works, since `REQUEST` falls back to the first request seen for the tenant
- B) It works, but every request rebuilds `TenantDb` with its own request
- C) Boot fails, since durable providers require a payload to be declared
- D) Each request fails with a `TypeError`, since `req` is `undefined`

### Answer

D

### Why

When the strategy returns a function, "no payload is registered", and the
durable tree's `REQUEST` provider is empty (real run: the injected value was
`undefined`, and with the header read in the constructor two requests in a
row both returned 500). Return `{ resolve, payload }` and read tenant
data from the payload.

### Why not

- A) Nest does not capture any request into a durable tree.
- B) The durable instance is still built once per tenant.
- C) The payload is optional; nothing is checked at boot.

## nestjs-L4-01-di-internals-q04

```yaml
id: nestjs-L4-01-di-internals-q04
skill: nestjs
level: L4
lesson: nestjs-L4-01-di-internals
format: mcq
difficulty: 5
trap: true
tags: [durable-providers, scope-bubbling, performance]
source: https://docs.nestjs.com/fundamentals/injection-scopes
last-verified: 2026-09-26
status: verified
```

### Stem

`MCtl` injects the durable `TenantDb` and also `PlainReq`, a non-durable
`Scope.REQUEST` provider. Three requests from tenant A arrive. How many times
is `MCtl` constructed?

### Options

- A) Once, since it depends on a durable provider and inherits durability
- B) Three times, since a non-durable request-scoped dependency blocks it
- C) Once per tenant, because it inherits the tenant of its first dependency
- D) Never, because Nest rejects mixing durable and non-durable dependencies

### Answer

B

### Why

Durability bubbles up only "provided that all of A's other request-scoped
dependencies are durable as well"; `PlainReq` keeps `MCtl` per-request (real
run: `MCtl` and `PlainReq` built 3 times, `TenantDb` reused).

### Why not

- A) One non-durable request-scoped dependency is enough to stop bubbling.
- C) Durability does not come from the first dependency alone.
- D) The mix is legal; it just loses the durable benefit.

## nestjs-L4-01-di-internals-q05

```yaml
id: nestjs-L4-01-di-internals-q05
skill: nestjs
level: L4
lesson: nestjs-L4-01-di-internals
format: mcq
difficulty: 4
trap: true
tags: [durable-providers, singleton, injectable-options]
source: https://docs.nestjs.com/fundamentals/injection-scopes
last-verified: 2026-09-26
status: verified
```

### Stem

A PR adds `@Injectable({ durable: true })` to `Cache`, with no `scope`, and
registers the tenant strategy. Requests arrive for tenants A, B and C. How
many `Cache` instances exist?

### Options

- A) Three, one for each tenant sub-tree that the strategy creates on demand
- B) Four, one singleton at boot plus one for each of the three tenants
- C) One: without `Scope.REQUEST` the flag is ignored and it is a singleton
- D) None until the first request, since durable providers build lazily

### Answer

C

### Why

"Nest reads the `durable` flag only on providers explicitly declared with
`Scope.REQUEST`"; a default-scope provider stays a singleton built at
bootstrap (real run: constructor count `1`).

### Why not

- A) Sub-trees apply only to request-scoped providers.
- B) No per-tenant instances are created for a singleton.
- D) Singletons are built during bootstrap, not on demand.

## nestjs-L4-01-di-internals-q06

```yaml
id: nestjs-L4-01-di-internals-q06
skill: nestjs
level: L4
lesson: nestjs-L4-01-di-internals
format: fill-blank
difficulty: 3
tags: [context-id-strategy, durable-providers, bootstrap]
source: https://docs.nestjs.com/fundamentals/injection-scopes
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank that registers the strategy globally in `main.ts`.

### Code

```ts
ContextIdFactory.____(new AggregateByTenantContextIdStrategy());
```

### Answer

`apply`

### Why

`ContextIdFactory.apply()` installs the strategy for every request; "as long
as the registration occurs before any request hits your application,
everything works as intended".

## nestjs-L4-01-di-internals-q07

```yaml
id: nestjs-L4-01-di-internals-q07
skill: nestjs
level: L4
lesson: nestjs-L4-01-di-internals
format: predict-output
difficulty: 4
tags: [inquirer, transient-scope, logging]
source: https://docs.nestjs.com/fundamentals/injection-scopes
last-verified: 2026-09-26
status: verified
```

### Stem

`AppService` and `BillingService` both inject the transient `HelloService`.
What does the last line print?

### Code

```ts
@Injectable({ scope: Scope.TRANSIENT })
class HelloService {
  constructor(@Inject(INQUIRER) private parentClass: object) {}
  sayHello(m: string) { return `${this.parentClass?.constructor?.name}: ${m}`; }
}

const a = ctx.get(AppService), b = ctx.get(BillingService);
console.log(a.hello.sayHello('hi'), '|', b.hello.sayHello('hi'), '|', a.hello === b.hello);
```

### Answer

`AppService: hi | BillingService: hi | false`

### Why

A transient provider gets a dedicated instance per consumer, and `INQUIRER`
injects the object "in which a provider was constructed", which is how
context-aware loggers learn their caller's name.

### Verified-output

```text
AppService: hi | BillingService: hi | false
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3

## nestjs-L4-01-di-internals-q08

```yaml
id: nestjs-L4-01-di-internals-q08
skill: nestjs
level: L4
lesson: nestjs-L4-01-di-internals
format: predict-output
difficulty: 4
trap: true
tags: [lazy-loading, lifecycle-hooks, module-cache]
source: https://docs.nestjs.com/fundamentals/lazy-loading-modules
last-verified: 2026-09-26
status: verified
```

### Stem

`LazyService` pushes `'ctor'` in its constructor and `'onModuleInit'` in its
hook. The app is initialised, then the module is loaded twice. What is
printed?

### Code

```ts
const loader = app.get(LazyModuleLoader);
const m1 = await loader.load(() => LazyModule);
const m2 = await loader.load(() => LazyModule);
console.log(calls.join(','), m1.get(LazyService) === m2.get(LazyService));
```

### Answer

`ctor true`

### Why

"Lifecycle hook methods are not invoked in lazy loaded modules and services",
so `onModuleInit()` never runs, and lazy modules are "cached on the first …
load method invocation", so the second load returns the same instances.

### Verified-output

```text
ctor true
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3

## nestjs-L4-01-di-internals-q09

```yaml
id: nestjs-L4-01-di-internals-q09
skill: nestjs
level: L4
lesson: nestjs-L4-01-di-internals
format: mcq
difficulty: 4
tags: [lazy-loading, controllers, routing]
source: https://docs.nestjs.com/fundamentals/lazy-loading-modules
last-verified: 2026-09-26
status: verified
```

### Stem

To cut cold-start time, a serverless handler lazy-loads `ReportsModule`,
which contains `ReportsController`. What happens to `GET /reports`?

### Options

- A) It routes once the module is loaded, since Nest registers lazy routes
- B) It routes only on the Express adapter, where late routes are allowed
- C) It routes after the first request warms up the lazy module's graph
- D) It does not behave as expected: controllers cannot be lazy-loaded

### Answer

D

### Why

"Controllers, resolvers, and gateways registered inside lazy loaded modules
will not behave as expected", because routes, topics and schemas must be
registered before the app starts listening. Lazy-load providers only, and
keep routing in eagerly loaded modules.

### Why not

- A) Nest does not register routes for lazily loaded controllers.
- B) The docs rule it out for controllers in general, not per adapter.
- C) No warm-up step registers routes later.

## nestjs-L4-01-di-internals-q10

```yaml
id: nestjs-L4-01-di-internals-q10
skill: nestjs
level: L4
lesson: nestjs-L4-01-di-internals
format: predict-output
difficulty: 4
tags: [dependency-resolution, tokens, module-imports]
source: https://github.com/nestjs/nest/blob/v12.1.0/packages/core/injector/injector.ts
last-verified: 2026-09-26
status: verified
```

### Stem

`FeatureModule` imports `SharedModule`, which exports token `'X'`, and also
provides its own `'X'`. What is printed?

### Code

```ts
@Module({ providers: [{ provide: 'X', useValue: 'shared' }], exports: ['X'] })
class SharedModule {}

@Injectable() class S { constructor(@Inject('X') public x: string) {} }

@Module({ imports: [SharedModule], providers: [{ provide: 'X', useValue: 'local' }, S] })
class FeatureModule {}

console.log(ctx.get(S).x);
```

### Answer

`local`

### Why

The injector looks up a token in the host module's own providers first and
only then walks its imports, so a local provider shadows an imported one with
the same token without any warning.

### Verified-output

```text
local
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3

## nestjs-L4-01-di-internals-q11

```yaml
id: nestjs-L4-01-di-internals-q11
skill: nestjs
level: L4
lesson: nestjs-L4-01-di-internals
format: what-breaks
difficulty: 4
tags: [durable-providers, memory, multi-tenancy]
source: https://docs.nestjs.com/fundamentals/injection-scopes
last-verified: 2026-09-26
status: verified
```

### Stem

The per-tenant strategy from q01 goes live on a B2C product where every user
is their own tenant, 2 million of them. What goes wrong over time?

### Scenario

```ts
const tenants = new Map<string, ContextId>();
// attach(): create and cache one ContextId per x-tenant-id, forever
```

### Options

- A) Nothing, since durable sub-trees are garbage-collected after each request
- B) Memory grows with each tenant, as every sub-tree and its instances stay
- C) Requests fail once Nest's fixed cap of durable sub-trees is reached
- D) Nest falls back to per-request trees after the first 1,000 tenants

### Answer

B

### Why

Each tenant's context id stays in the map and keeps its whole durable
sub-tree alive, so memory grows with the tenant count; the docs warn "this
strategy is not ideal for applications with a large number of tenants".

### Why not

- A) The map holds references, so nothing becomes collectable.
- C) Nest imposes no cap on sub-trees.
- D) There is no automatic fallback.

## nestjs-L4-01-di-internals-q12

```yaml
id: nestjs-L4-01-di-internals-q12
skill: nestjs
level: L4
lesson: nestjs-L4-01-di-internals
format: mcq
difficulty: 4
tags: [request-scope, async-local-storage, performance]
source: https://docs.nestjs.com/fundamentals/injection-scopes
last-verified: 2026-09-26
status: verified
```

### Stem

A logger is request-scoped only to print the current user id, and it has
made half the controllers request-scoped. What do the docs suggest instead?

### Options

- A) An `AsyncLocalStorage` store, so every provider can stay a singleton
- B) Marking the logger `durable: true`, so it is shared by every request
- C) Making the logger transient, so each consumer gets a private instance
- D) Passing the user id through every method signature instead of DI

### Answer

A

### Why

"Many providers are request-scoped only to read a value that belongs to the
current request … For that, a per-request store based on
`AsyncLocalStorage` keeps every provider a singleton and works the same way
in HTTP handlers, microservice message handlers, and queue jobs."

### Why not

- B) Durable trees group requests; per-user values still differ per request.
- C) A transient logger is created at bootstrap and cannot see requests.
- D) It works, but it is the churn ALS exists to avoid, not the docs' advice.
