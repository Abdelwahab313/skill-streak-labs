# Spans Without a Parent

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [app/](app/)

_Incident Drill · observability · 22 min_

## Symptom
Order creation shows as a clean parent span, but the email-send and audit-log work dispatched afterwards show up as detached root spans. The trace context is not propagated.

## Likely root causes
1. **Work queued in one async context, run in another.** `AsyncLocalStorage` follows the async call chain: a callback runs in the context of the code that *scheduled it*. The `Dispatcher` pushes tasks into an array, and a `setInterval` created in its constructor (at boot, no active span) drains it. So every task runs with `getStore() === undefined` and `startActiveSpan` makes a new root. `db.insert_order` is fine because it is awaited inside the request's `als.run`.
2. **Hand-rolled pools/emitters.** Connection pools, custom thenables, `EventEmitter` listeners registered at startup, and some older callback libraries also break the chain. OTel's docs call this out for user-land queuing.
3. **Async hop through a real queue without injecting headers.** BullMQ/SQS/Kafka publish without `propagation.inject(context.active(), carrier)`, and the consumer never calls `extract`.
4. **No context manager registered.** OTel JS without `AsyncLocalStorageContextManager` (the Node SDK registers one) means `context.active()` is always root.
5. **Explicit new root.** `tracer.startActiveSpan(name, { root: true }, ...)` in the worker.

## How to reproduce and test it here
`node:test` with the in-memory `Tracer` (or OTel's `InMemorySpanExporter` + `SimpleSpanProcessor`).

- `background spans stay in the request trace`: `createOrder`, `await bg.idle()`, then assert `email.send` and `audit.write` share `orders.create`'s `traceId` and have its `spanId` as `parentId`. Buggy: `trace t-0005, want t-0002`.
- Queue hop: publish to an in-memory queue with a `Record<string, string>` carrier holding a W3C `traceparent`, consume elsewhere, assert the consumer span's trace id matches.
- The request must not wait: assert `createOrder` resolves before a slow mailer finishes (mailer awaits a deferred you resolve after).

## Fix
- Capture the context when work is **enqueued**: `this.queue.push({ name, task: AsyncResource.bind(task) })` (or `const run = AsyncLocalStorage.snapshot()` and later `run(task, signal)`). With OTel: `context.bind(context.active(), task)`.
- Keep the task's own timeout signal; don't reuse the request's abort signal, since the response has already been sent.
- For truly async/queued consumers, inject `traceparent` at publish and extract at consume; consider a new root with a **span link** to the origin.
- Verified 2026-10-27: `AsyncResource.bind(task)` in `go()` in a scratch copy passes the repro and the 3 existing tests.

## Debugging approach to narrate in the interview
1. Orphan span trace id ≠ order trace id: context lost, not an exporter problem.
2. Log `tracer.activeSpan()?.traceId` at `bg.go(...)` and at the start of the task: defined at enqueue, `undefined` at run.
3. Find what schedules the run: here a timer created at boot. Callbacks inherit the context of their *scheduler*, not of whoever filled the array.
4. Bind at enqueue; re-run the test.

## Interview follow-ups
- Child vs link for async work? Child when it is part of the same request's latency budget; link for decoupled, batched or long-delayed consumers.
- Why does `setImmediate(task)` from inside the request keep the context but a boot-time `setInterval` doesn't? Async context is captured when the callback is scheduled.
- AsyncLocalStorage cost? Small but non-zero per async hop; fine for tracing and request-scoped loggers, don't put large objects in it.
- Baggage vs span context? Baggage carries small key-values across hops; no PII.
- Sampling? Parent-based sampling so children follow the root's decision, otherwise traces end up partial.

## Verification
- Planted bug: `Dispatcher` stores tasks in an array and drains them from a `setInterval` created in its constructor, so tasks run in the boot-time async context with no active span (hypothesis 1).
- `node --test` passes on `app/` (3 tests) and `tsc --noEmit` is clean (2026-10-27).
- `app/solution.test.ts.txt` copied to `app/zz_repro.test.ts` fails on the buggy code (`email.send: trace t-0005, want request trace t-0002`).
- repro verified failing: yes
