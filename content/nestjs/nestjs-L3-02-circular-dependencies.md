---
lesson: nestjs-L3-02-circular-dependencies
title: Circular deps & ModuleRef
skill: nestjs
track: core-architecture
level: L3
status: verified
version-pin: "NestJS 12.x (Node 22)"
question-count: 12
updated: 2026-09-26
---

## nestjs-L3-02-circular-dependencies-q01

```yaml
id: nestjs-L3-02-circular-dependencies-q01
skill: nestjs
level: L3
lesson: nestjs-L3-02-circular-dependencies
format: debug-snippet
difficulty: 3
tags: [circular-dependencies, forward-ref, providers]
source: https://docs.nestjs.com/fundamentals/circular-dependency
last-verified: 2026-09-26
status: verified
```

### Stem

`A` injects `B` and `B` injects `A`, both in the same module. Boot fails as
shown. What does Nest ask you to do?

### Code

```text
A circular dependency has been detected inside "A". Please, make sure that
each side of a bidirectional relationships are decorated with "forwardRef()".
```

### Options

- A) Mark one of the two classes `Scope.TRANSIENT` to break the shared cycle
- B) Wrap each side's injection in `@Inject(forwardRef(() => Other))`
- C) Move one of the two classes into a separate module that exports it
- D) Pass `{ strict: false }` so Nest searches every module for the other

### Answer

B

### Why

Nest cannot build either class first when each needs the other in its
constructor; `forwardRef()` on both sides lets it reference a class that is
not instantiated yet. The docs pair this with an alternative: refactor one
side to fetch the other through `ModuleRef`.

### Why not

- A) Transient scope still needs the other instance at construction time.
- C) A cycle across modules is still a cycle; it just adds a module cycle.
- D) `strict` is a `ModuleRef.get()` option, not a way to resolve a cycle.

## nestjs-L3-02-circular-dependencies-q02

```yaml
id: nestjs-L3-02-circular-dependencies-q02
skill: nestjs
level: L3
lesson: nestjs-L3-02-circular-dependencies
format: mcq
difficulty: 4
trap: true
tags: [circular-dependencies, forward-ref, instantiation-order]
source: https://docs.nestjs.com/fundamentals/circular-dependency
last-verified: 2026-09-26
status: verified
```

### Stem

`CatsService` and `CommonService` inject each other through `forwardRef()`.
`CatsService`'s constructor logs `commonService.name`, a field initialised
to `'common'`. What can it log?

### Options

- A) Always `'common'`, since `forwardRef()` defers the constructor call
- B) Nothing; Nest refuses to boot while a constructor reads a forward ref
- C) Always `'common'`, because Nest builds classes in `providers` order
- D) `undefined`, because the other instance may not be constructed yet

### Answer

D

### Why

To break the cycle Nest hands one side an instance whose constructor has not
run yet: methods exist on its prototype, fields do not (real run:
`cats sees c.name=undefined`, while `common sees cats.name=cats`). The docs
warn that "the order of instantiation is indeterminate", so keep constructors
free of calls into the other side.

### Why not

- A) The constructor call is not deferred; only the reference is.
- B) Nest boots fine; the read just sees an unconstructed object.
- C) The order is documented as indeterminate.

## nestjs-L3-02-circular-dependencies-q03

```yaml
id: nestjs-L3-02-circular-dependencies-q03
skill: nestjs
level: L3
lesson: nestjs-L3-02-circular-dependencies
format: fill-blank
difficulty: 3
tags: [circular-dependencies, forward-ref, inject-decorator]
source: https://docs.nestjs.com/fundamentals/circular-dependency
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so Nest can reference `CommonService` before it is defined.

### Code

```ts
@Injectable()
export class CatsService {
  constructor(
    @Inject(____(() => CommonService))
    private commonService: CommonService,
  ) {}
}
```

### Answer

`forwardRef`

### Why

`forwardRef()` from `@nestjs/common` wraps the class in a function that Nest
calls later, after both classes are defined; the same call on the other side
completes the pair.

## nestjs-L3-02-circular-dependencies-q04

```yaml
id: nestjs-L3-02-circular-dependencies-q04
skill: nestjs
level: L3
lesson: nestjs-L3-02-circular-dependencies
format: what-breaks
difficulty: 4
trap: true
min-version: "NestJS 12"
tags: [circular-dependencies, esm, module-imports]
source: https://docs.nestjs.com/fundamentals/circular-dependency
last-verified: 2026-09-26
status: verified
```

### Stem

In a NestJS 12 ESM project, `a.module.ts` and `b.module.ts` import each
other's class and list it in `imports` with no `forwardRef()`. What happens
when `main.ts` loads `AModule`?

### Scenario

```ts
// a.module.ts
import { BModule } from './b.module.js';
@Module({ imports: [BModule] }) export class AModule {}
// b.module.ts
import { AModule } from './a.module.js';
@Module({ imports: [AModule] }) export class BModule {}
```

### Options

- A) Loading throws `ReferenceError: Cannot access 'AModule' before initialization`
- B) Nest boots and silently drops the `imports` entry that pointed back at `AModule`
- C) Nest boots, since the module scanner detects and resolves the cycle itself
- D) Nest reports that the module at index [0] of `BModule` imports is undefined

### Answer

A

### Why

Under ESM, `b.module.js` evaluates while `a.module.js` is still mid-load, so
reading `AModule` hits the temporal dead zone before Nest runs (real run:
`ReferenceError: Cannot access 'AModule' before initialization`). Wrapping
both sides in `forwardRef(() => …)` delays the read, and the same files then
booted.

### Why not

- B) The error is thrown by the JavaScript engine before Nest sees metadata.
- C) Nest never gets control; the class binding is unreadable.
- D) Nest can only report an `undefined` import if the read succeeds; under
  ESM the read itself throws first.

## nestjs-L3-02-circular-dependencies-q05

```yaml
id: nestjs-L3-02-circular-dependencies-q05
skill: nestjs
level: L3
lesson: nestjs-L3-02-circular-dependencies
format: debug-snippet
difficulty: 4
trap: true
min-version: "NestJS 12"
tags: [circular-dependencies, esm, decorator-metadata]
source: https://docs.nestjs.com/recipes/swc
last-verified: 2026-09-26
status: verified
```

### Stem

In an ESM project, `cats.service.ts` and `common.service.ts` import each
other and both sides use `forwardRef()` exactly as documented. Loading still
fails with `ReferenceError: Cannot access 'CatsService' before initialization`.
What fixes it?

### Code

```ts
// common.service.ts
import { CatsService } from './cats.service.js';
@Injectable()
export class CommonService {
  constructor(
    @Inject(forwardRef(() => CatsService))
    private catsService: CatsService,
  ) {}
}
```

### Options

- A) Change the value import to `import type` so no runtime binding is read
- B) Swap the order of the two classes in the module's `providers` array
- C) Annotate the parameter `WrapperType<CatsService>` (`type WrapperType<T> = T`)
- D) Add `forwardRef()` around both classes in the module's `providers` list as well

### Answer

C

### Why

With `emitDecoratorMetadata`, the parameter's type annotation compiles to
`design:paramtypes` metadata that reads `CatsService` at class-definition
time, which is the TDZ read. A type alias erases to `Object` in the
metadata, while `forwardRef()` still supplies the real token (real run with
`WrapperType<>` on both sides: `cats->common`).

### Why not

- A) `forwardRef(() => CatsService)` needs the value import at runtime.
- B) The error is thrown while the file loads, before `providers` is read.
- D) The TDZ read is in the emitted metadata, not in the `providers` array.

## nestjs-L3-02-circular-dependencies-q06

```yaml
id: nestjs-L3-02-circular-dependencies-q06
skill: nestjs
level: L3
lesson: nestjs-L3-02-circular-dependencies
format: predict-output
difficulty: 3
trap: true
tags: [module-ref, get, strict-mode]
source: https://docs.nestjs.com/fundamentals/module-ref
last-verified: 2026-09-26
status: verified
```

### Stem

`AppModule` imports `OtherModule`, which provides and exports `Service`.
What does `CatsService` (provided in `AppModule`) log on init?

### Code

```ts
onModuleInit() {
  try { this.moduleRef.get(Service); console.log('found'); }
  catch (e) { console.log(e.message); }
}
```

### Options

- A) `found`, because `AppModule` imports the module that exports `Service`
- B) `Nest could not find Service element (this provider does not exist in the current context)`
- C) `found`, since `ModuleRef.get()` searches every module by default
- D) `Service is marked as a scoped provider … can't be used in combination with "get()" method.`

### Answer

B

### Why

By default `get()` looks only at providers registered in the *current*
module, and imported exports do not count; `get(Service, { strict: false })`
searches the whole app (real run: the error above, then `svc` with
`strict: false`).

### Why not

- A) Import visibility applies to constructor injection, not to `get()`.
- C) That is `{ strict: false }` behavior, not the default.
- D) `Service` is a default-scoped singleton; that error is for scoped ones.

### Verified-output

```text
Nest could not find Service element (this provider does not exist in the current context)
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3

## nestjs-L3-02-circular-dependencies-q07

```yaml
id: nestjs-L3-02-circular-dependencies-q07
skill: nestjs
level: L3
lesson: nestjs-L3-02-circular-dependencies
format: predict-output
difficulty: 3
tags: [module-ref, create, dynamic-instantiation]
source: https://docs.nestjs.com/fundamentals/module-ref
last-verified: 2026-09-26
status: verified
```

### Stem

`CatsFactory` is `@Injectable()`, injects `Dep` (whose `v` is `'dep'`), and
is not listed in any `providers`. What does the last line print?

### Code

```ts
const a = await moduleRef.create(CatsFactory);
const b = await moduleRef.create(CatsFactory);
console.log(a.d.v, a === b);
```

### Answer

`dep false`

### Why

`create()` instantiates a class that "wasn't previously registered as a
provider", resolving its constructor dependencies from the module; each call
builds a new instance, and the result is not registered afterwards (a later
`moduleRef.get(CatsFactory)` threw "could not find").

### Verified-output

```text
dep false
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3

## nestjs-L3-02-circular-dependencies-q08

```yaml
id: nestjs-L3-02-circular-dependencies-q08
skill: nestjs
level: L3
lesson: nestjs-L3-02-circular-dependencies
format: predict-output
difficulty: 4
tags: [module-ref, context-id, request-provider]
source: https://docs.nestjs.com/fundamentals/module-ref
last-verified: 2026-09-26
status: verified
```

### Stem

A queue worker resolves a request-scoped `TenantCtx`, which injects
`@Inject(REQUEST) req`. What does the last line print?

### Code

```ts
const id1 = ContextIdFactory.create();
const c1 = await moduleRef.resolve(TenantCtx, id1);

const id2 = ContextIdFactory.create();
moduleRef.registerRequestByContextId({ user: 'job-7' }, id2);
const c2 = await moduleRef.resolve(TenantCtx, id2);

console.log(c1.req, JSON.stringify(c2.req));
```

### Answer

`undefined {"user":"job-7"}`

### Why

Sub-trees made with `ContextIdFactory.create()` are not tied to an HTTP
request, so their `REQUEST` provider is `undefined`;
`registerRequestByContextId()` supplies the object that sub-tree should
inject, which is how non-HTTP code feeds request-scoped providers.

### Verified-output

```text
undefined {"user":"job-7"}
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3

## nestjs-L3-02-circular-dependencies-q09

```yaml
id: nestjs-L3-02-circular-dependencies-q09
skill: nestjs
level: L3
lesson: nestjs-L3-02-circular-dependencies
format: mcq
difficulty: 4
tags: [module-ref, context-id, request-scope]
source: https://docs.nestjs.com/fundamentals/module-ref
last-verified: 2026-09-26
status: verified
```

### Stem

Request-scoped `CatsService` must lazily resolve request-scoped
`CatsRepository` so both share the current request's instances. Which
context id does it pass to `moduleRef.resolve(CatsRepository, id)`?

### Options

- A) `ContextIdFactory.create()`, giving the lookup a fresh context of its own
- B) None; `resolve()` without an id reuses the current request's sub-tree
- C) `this.request.id`, the id Express assigns to each incoming request
- D) `ContextIdFactory.getByRequest(this.request)` from the injected request

### Answer

D

### Why

"To share the same DI container sub-tree, you must obtain the current context
identifier": `getByRequest()` returns the id Nest attached to the injected
`REQUEST` object, so `resolve()` returns the request's existing instance.

### Why not

- A) A new context id builds a separate sub-tree with its own instances.
- B) `resolve()` without an id creates a new sub-tree on every call.
- C) Express assigns no such id, and Nest keys sub-trees by its own object.

## nestjs-L3-02-circular-dependencies-q10

```yaml
id: nestjs-L3-02-circular-dependencies-q10
skill: nestjs
level: L3
lesson: nestjs-L3-02-circular-dependencies
format: predict-output
difficulty: 4
trap: true
tags: [module-ref, circular-dependencies, on-module-init]
source: https://docs.nestjs.com/fundamentals/module-ref
last-verified: 2026-09-26
status: verified
```

### Stem

To break a cycle, `A` fetches `B` through `ModuleRef` instead of injecting
it, while `B` still injects `A`. What does the last line print?

### Code

```ts
@Injectable() class A {
  b: B;
  constructor(moduleRef: ModuleRef) { this.b = moduleRef.get(B); }
}
@Injectable() class B { constructor(public a: A) {} }
@Module({ providers: [B, A] }) class AppModule {}

console.log(app.get(A).b === app.get(B));
```

### Answer

`false`

### Why

`B` needs `A` first, so when `A`'s constructor runs `B` is not built yet and
`get(B)` returns a placeholder that is never replaced. The docs fetch in
`onModuleInit()`, after every instance exists; moving the call there printed
`true`.

### Verified-output

```text
false
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3

## nestjs-L3-02-circular-dependencies-q11

```yaml
id: nestjs-L3-02-circular-dependencies-q11
skill: nestjs
level: L3
lesson: nestjs-L3-02-circular-dependencies
format: order-steps
difficulty: 3
tags: [module-ref, context-id, background-jobs]
source: https://docs.nestjs.com/fundamentals/module-ref
last-verified: 2026-09-26
status: verified
```

### Stem

A cron job must run request-scoped `AuditService` with a synthetic request
`{ user: 'cron' }`. Put the steps in order.

### Steps

- A) Register `{ user: 'cron' }` with `moduleRef.registerRequestByContextId(req, id)`
- B) Call the job's method on the resolved `AuditService`
- C) Create a context id with `ContextIdFactory.create()`
- D) Resolve it with `await moduleRef.resolve(AuditService, id)`

### Answer

C, A, D, B

### Why

The request object must be registered for the context id before the sub-tree
is resolved, because providers that inject `REQUEST` read it when they are
constructed. Real run resolving first: `req` stayed `undefined`, and a
second `resolve()` after registering returned the same cached instance.

## nestjs-L3-02-circular-dependencies-q12

```yaml
id: nestjs-L3-02-circular-dependencies-q12
skill: nestjs
level: L3
lesson: nestjs-L3-02-circular-dependencies
format: mcq
difficulty: 3
tags: [circular-dependencies, barrel-files, imports]
source: https://docs.nestjs.com/fundamentals/circular-dependency
last-verified: 2026-09-26
status: verified
```

### Stem

`cats/cats.controller.ts` imports `CatsService` from `'.'`, the barrel
`cats/index.ts` that re-exports every file in the folder. Why do the docs
warn against this?

### Options

- A) The barrel re-imports the controller's own folder and forms a cycle
- B) Barrels hide the provider from Nest's module scanner at startup time
- C) Nest resolves providers by file path, so the barrel path won't match
- D) Barrels force every re-exported provider into the request scope

### Answer

A

### Why

The docs warn that a circular dependency can also be caused by barrel files: `index.ts`
imports `cats.controller.ts`, which imports `index.ts`, so one side reads a
class binding before it is initialised. The docs say not to use a barrel to
import files within its own directory.

### Why not

- B) The scanner reads module metadata, not how files were imported.
- C) Nest resolves by token (the class), not by file path.
- D) Import style has no effect on injection scope.
