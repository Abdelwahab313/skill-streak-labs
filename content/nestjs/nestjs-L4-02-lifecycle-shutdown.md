---
lesson: nestjs-L4-02-lifecycle-shutdown
title: Lifecycle hooks & shutdown
skill: nestjs
track: core-architecture
level: L4
status: verified
version-pin: "NestJS 12.x (Node 22)"
question-count: 12
updated: 2026-09-26
---

## nestjs-L4-02-lifecycle-shutdown-q01

```yaml
id: nestjs-L4-02-lifecycle-shutdown-q01
skill: nestjs
level: L4
lesson: nestjs-L4-02-lifecycle-shutdown
format: order-steps
difficulty: 4
tags: [lifecycle-hooks, shutdown, sigterm]
source: https://docs.nestjs.com/fundamentals/lifecycle-events
last-verified: 2026-09-26
status: verified
```

### Stem

`enableShutdownHooks()` is on and the process receives `SIGTERM`. Put the
shutdown sequence in order.

### Steps

- A) Every `beforeApplicationShutdown(signal)` hook runs
- B) The HTTP server stops and existing connections close
- C) Every `onModuleDestroy()` hook runs
- D) Every `onApplicationShutdown(signal)` hook runs
- E) Nest's signal listener starts `app.close()`

### Answer

E, C, A, B, D

### Why

`beforeApplicationShutdown()` is "called after all `onModuleDestroy()`
handlers have completed (Promises resolved or rejected); once complete
(Promises resolved or rejected), all existing connections will be closed",
and `onApplicationShutdown()` is "called after connections close, as
the last step of `app.close()`" (real run: the three hooks logged in that
order).

## nestjs-L4-02-lifecycle-shutdown-q02

```yaml
id: nestjs-L4-02-lifecycle-shutdown-q02
skill: nestjs
level: L4
lesson: nestjs-L4-02-lifecycle-shutdown
format: predict-output
difficulty: 4
tags: [lifecycle-hooks, module-order, bootstrap]
source: https://docs.nestjs.com/fundamentals/lifecycle-events
last-verified: 2026-09-26
status: verified
```

### Stem

`AModule` (root) imports `BModule`, which imports `CModule`; each module has
one provider that logs `init:<X>` in `onModuleInit` and `boot:<X>` in
`onApplicationBootstrap`. What is printed after bootstrap?

### Code

```ts
const app = await NestFactory.createApplicationContext(AModule);
console.log(log.join(' '));
```

### Answer

`init:C init:B init:A boot:C boot:B boot:A`

### Why

Nest runs the init hooks "module by module, ordered by each module's distance
from the root module in the import graph: the most deeply imported modules …
go first, and the root module goes last", and `onApplicationBootstrap()` only
starts once every module is initialised.

### Verified-output

```text
init:C init:B init:A boot:C boot:B boot:A
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3

## nestjs-L4-02-lifecycle-shutdown-q03

```yaml
id: nestjs-L4-02-lifecycle-shutdown-q03
skill: nestjs
level: L4
lesson: nestjs-L4-02-lifecycle-shutdown
format: predict-output
difficulty: 4
variant-of: nestjs-L4-02-lifecycle-shutdown-q02
tags: [lifecycle-hooks, shutdown, module-order]
source: https://docs.nestjs.com/fundamentals/lifecycle-events
last-verified: 2026-09-26
status: verified
```

### Stem

Same three modules, now each provider also logs `destroy:<X>` and
`before:<X>`. After `await app.close()`, what are the first four entries?

### Code

```ts
await app.close();
console.log(log.slice(0, 4).join(' '));
```

### Answer

`destroy:A destroy:B destroy:C before:A`

### Why

"The shutdown hooks run in the reverse order", root first, and each hook type
finishes across every module before the next type starts: all
`onModuleDestroy()` calls, then all `beforeApplicationShutdown()` calls.

### Verified-output

```text
destroy:A destroy:B destroy:C before:A
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3

## nestjs-L4-02-lifecycle-shutdown-q04

```yaml
id: nestjs-L4-02-lifecycle-shutdown-q04
skill: nestjs
level: L4
lesson: nestjs-L4-02-lifecycle-shutdown
format: mcq
difficulty: 5
trap: true
min-version: "NestJS 12"
tags: [lifecycle-hooks, upgrades, dependency-order]
source: https://docs.nestjs.com/migration-guide
last-verified: 2026-09-26
status: verified
```

### Stem

One module has `providers: [X, Y]`, and `X` injects `Y`. Both log in
`onModuleInit`. On 11.2.6 the log was `init:X init:Y`. What does 12.1.0 log?

### Options

- A) `init:X init:Y`, since hooks still follow the `providers` array order
- B) `init:Y init:X`, since hooks now run by component hierarchy level
- C) `init:X init:Y`, since a dependent's hook must see its own state first
- D) `init:X` only, since `Y`'s hook is skipped when `X` already injects it

### Answer

B

### Why

The v12 migration guide: "Lifecycle hooks are now called by component
hierarchy level. This can change the execution order of hooks such as
`onModuleInit`, `onApplicationBootstrap`, and the shutdown hooks" (real runs:
11.2.6 → `init:X init:Y`, 12.1.0 → `init:Y init:X`). Code that relied on the
old order needs review on upgrade.

### Why not

- A) That is the v11 behavior.
- C) The dependency, not the dependent, initialises first in v12.
- D) Every provider's hook is called once.

## nestjs-L4-02-lifecycle-shutdown-q05

```yaml
id: nestjs-L4-02-lifecycle-shutdown-q05
skill: nestjs
level: L4
lesson: nestjs-L4-02-lifecycle-shutdown
format: what-breaks
difficulty: 4
trap: true
tags: [shutdown, sigterm, enable-shutdown-hooks]
source: https://docs.nestjs.com/fundamentals/lifecycle-events
last-verified: 2026-09-26
status: verified
```

### Stem

A buffered metrics writer flushes in `onApplicationShutdown()`. `main.ts`
never calls `enableShutdownHooks()`. What happens on a rolling deploy that
sends `SIGTERM`?

### Scenario

```ts
const app = await NestFactory.create(AppModule);
await app.listen(3000);
```

### Options

- A) The flush runs, since Nest listens for `SIGTERM` in every app by default
- B) The flush runs, but only after the platform escalates to a `SIGKILL`
- C) The process ends with no hooks run, and the buffered metrics are lost
- D) The process ignores `SIGTERM` and keeps running until it is `SIGKILL`ed

### Answer

C

### Why

"Shutdown hook listeners consume system resources, so they are disabled by
default"; without them Node's default `SIGTERM` handling terminates the
process immediately (real run: output was only `ready`, exit by `SIGTERM`).
With `enableShutdownHooks()` the same run printed all three hooks.

### Why not

- A) Signal listeners are opt-in.
- B) `SIGKILL` cannot be handled at all.
- D) With no listener, `SIGTERM` terminates the process right away.

## nestjs-L4-02-lifecycle-shutdown-q06

```yaml
id: nestjs-L4-02-lifecycle-shutdown-q06
skill: nestjs
level: L4
lesson: nestjs-L4-02-lifecycle-shutdown
format: predict-output
difficulty: 3
variant-of: nestjs-L4-02-lifecycle-shutdown-q05
tags: [shutdown, sigterm, hook-arguments]
source: https://docs.nestjs.com/fundamentals/lifecycle-events
last-verified: 2026-09-26
status: verified
```

### Stem

With `app.enableShutdownHooks()`, the process gets `SIGTERM`. What three lines
does this provider print?

### Code

```ts
onModuleDestroy() { console.log('onModuleDestroy'); }
beforeApplicationShutdown(signal?: string) { console.log('beforeApplicationShutdown', signal); }
onApplicationShutdown(signal?: string) { console.log('onApplicationShutdown', signal); }
```

### Answer

`onModuleDestroy`, `beforeApplicationShutdown SIGTERM`,
`onApplicationShutdown SIGTERM`

### Why

`beforeApplicationShutdown()` and `onApplicationShutdown()` "receive the
corresponding signal as their first parameter (`onModuleDestroy()` takes no
arguments)"; log the signal from one of the later two.

### Verified-output

```text
onModuleDestroy
beforeApplicationShutdown SIGTERM
onApplicationShutdown SIGTERM
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3

## nestjs-L4-02-lifecycle-shutdown-q07

```yaml
id: nestjs-L4-02-lifecycle-shutdown-q07
skill: nestjs
level: L4
lesson: nestjs-L4-02-lifecycle-shutdown
format: mcq
difficulty: 4
tags: [shutdown, app-close, event-loop]
source: https://docs.nestjs.com/fundamentals/lifecycle-events
last-verified: 2026-09-26
status: verified
```

### Stem

A worker's provider starts `setInterval(poll, 1000)` in `onModuleInit`. A
script calls `await app.close()` and logs `closed`. What does the process do
next?

### Options

- A) It exits, since `app.close()` ends the Node.js process when it is done
- B) It exits after the interval's next tick, since Nest clears all timers
- C) It crashes, since the interval fires against a provider already closed
- D) It keeps running: `app.close()` leaves the interval's timer active

### Answer

D

### Why

"Calling `app.close()` doesn't terminate the Node.js process… If there are
active intervals, long-running background tasks, and so on, the process
won't exit on its own" (real run: `closed`, then still running after
3000 ms). Clear the interval in `onModuleDestroy()`.

### Why not

- A) `close()` runs the shutdown sequence only.
- B) Nest does not track or clear user timers.
- C) The callback still runs; nothing about the provider was destroyed.

## nestjs-L4-02-lifecycle-shutdown-q08

```yaml
id: nestjs-L4-02-lifecycle-shutdown-q08
skill: nestjs
level: L4
lesson: nestjs-L4-02-lifecycle-shutdown
format: mcq
difficulty: 4
trap: true
tags: [lifecycle-hooks, request-scope, connections]
source: https://docs.nestjs.com/fundamentals/lifecycle-events
last-verified: 2026-09-26
status: verified
```

### Stem

A request-scoped `TenantConn` opens its connection in `onModuleInit()`.
After several requests, what has happened?

### Options

- A) `onModuleInit()` ran once per request, right after each construction
- B) `onModuleInit()` never ran, so no connection was opened by that hook
- C) `onModuleInit()` ran once at bootstrap on a shared template instance
- D) `onModuleInit()` ran once per request, just before the route handler

### Answer

B

### Why

"The lifecycle hooks listed above are not triggered for request-scoped
classes"; they are created per request and garbage-collected afterwards
(real run: a request-scoped provider's `onModuleInit` log stayed empty after
a request). Do per-request setup in the constructor or a factory provider.

### Why not

- A) No hook is called for request-scoped instances at all.
- C) No instance of a request-scoped class exists at bootstrap.
- D) Nest adds no per-request hook call before handlers.

## nestjs-L4-02-lifecycle-shutdown-q09

```yaml
id: nestjs-L4-02-lifecycle-shutdown-q09
skill: nestjs
level: L4
lesson: nestjs-L4-02-lifecycle-shutdown
format: predict-output
difficulty: 4
tags: [lifecycle-hooks, async-init, bootstrap]
source: https://docs.nestjs.com/fundamentals/lifecycle-events
last-verified: 2026-09-26
status: verified
```

### Stem

`RootModule` imports `SlowModule`. What is printed after bootstrap?

### Code

```ts
// SlowModule's provider
async onModuleInit() { await sleep(200); log.push('slow-done'); }
// RootModule's provider
onModuleInit() { log.push('after-init'); }

await NestFactory.createApplicationContext(RootModule);
console.log(log.join(' '));
```

### Answer

`slow-done after-init`

### Why

"Each module's hooks are awaited before Nest moves on to the next module", and
the imported module goes before the root, so an async `onModuleInit` holds up
everything after it, including `listen()`.

### Verified-output

```text
slow-done after-init
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3

## nestjs-L4-02-lifecycle-shutdown-q10

```yaml
id: nestjs-L4-02-lifecycle-shutdown-q10
skill: nestjs
level: L4
lesson: nestjs-L4-02-lifecycle-shutdown
format: predict-output
difficulty: 4
tags: [lifecycle-hooks, error-handling, bootstrap]
source: https://docs.nestjs.com/fundamentals/lifecycle-events
last-verified: 2026-09-26
status: verified
```

### Stem

A provider's `onModuleInit()` throws `new Error('db unreachable')`. What does
`main.ts` print?

### Code

```ts
try {
  const app = await NestFactory.create(AppModule, { logger: false });
  await app.listen(0);
  console.log('listening');
} catch (e) { console.log('caught', e.message); }
```

### Answer

`caught db unreachable`

### Why

`onModuleInit()` runs when the app is initialised, here inside `listen()`,
which awaits the hooks and rejects with the hook's error, so bootstrap fails
before the port opens (real run: exit status 0 because the script caught it).

### Verified-output

```text
caught db unreachable
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3

## nestjs-L4-02-lifecycle-shutdown-q11

```yaml
id: nestjs-L4-02-lifecycle-shutdown-q11
skill: nestjs
level: L4
lesson: nestjs-L4-02-lifecycle-shutdown
format: fill-blank
difficulty: 3
tags: [shutdown, enable-shutdown-hooks, bootstrap]
source: https://docs.nestjs.com/fundamentals/lifecycle-events
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the call that makes `SIGTERM` run the shutdown hooks.

### Code

```ts
const app = await NestFactory.create(AppModule);
app.____();
await app.listen(process.env.PORT ?? 3000);
```

### Answer

`enableShutdownHooks`

### Why

It registers process signal listeners that call `app.close()`; the hooks run
on `app.close()` regardless, but signals reach them only through this opt-in.

## nestjs-L4-02-lifecycle-shutdown-q12

```yaml
id: nestjs-L4-02-lifecycle-shutdown-q12
skill: nestjs
level: L4
lesson: nestjs-L4-02-lifecycle-shutdown
format: mcq
difficulty: 4
tags: [shutdown, app-close, hook-arguments]
source: https://docs.nestjs.com/fundamentals/lifecycle-events
last-verified: 2026-09-26
status: verified
```

### Stem

An e2e suite's `afterAll` calls `await app.close()`, and a provider logs the
`signal` argument of `onApplicationShutdown(signal)`. What does it log?

### Options

- A) `undefined`, since no signal is involved when `close()` is called directly
- B) `'close'`, a synthetic signal name Nest passes when shutdown is programmatic
- C) `'SIGTERM'`, since `app.close()` simulates the default kill signal
- D) Nothing, since the hook runs only when the process gets a real signal

### Answer

A

### Why

The hooks run on "an explicit call to `app.close()`" as well as on signals,
and the signal parameter is only filled in when a signal started the shutdown
(real run with `app.close()`: `shutdown:A(undefined)`).

### Why not

- B) Nest passes no synthetic name.
- C) No signal is simulated.
- D) `app.close()` always runs the shutdown hooks.
