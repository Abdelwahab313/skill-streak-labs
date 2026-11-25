# Multi-Channel Messaging Platform: Node.js angle

Shared notes: [README.md](README.md)

## How to test the design here

- Node note: JavaScript in one process runs on one thread, so "concurrent" tests interleave only at `await` points. Put a random `await setTimeout(Math.random() * 3)` between every read and write to surface races (import it from `node:timers/promises`; the global `setTimeout` needs a callback and can't be awaited), fire callers with `Promise.all`, and use `worker_threads` or several processes against the shared store (Redis/Postgres) for real parallelism. Run with `node --test`; the `TestXxx` names below are labels, written as `test('no duplicate delivery on redelivery', ...)` titles in `node:test`.
- TypeScript prototype: `fanout.ts` + `sender.ts` with an in-memory queue and a fake provider (configurable 429 rate, latency, invalid tokens).
  - `TestNoDuplicateDeliveryOnRedelivery`: redeliver every job twice; the fake provider receives each (user, channel) once.
  - `TestCancelStopsUnsentJobs`: cancel after 30% fan-out; the provider sees no sends after the cancel point (allow in-flight).
  - `TestTransactionalNotStarvedByBulk`: enqueue 1 M bulk + 100 OTP; OTP p99 latency stays under target.
  - `TestProviderRateRespected`: provider limit 100/s; measured send rate ≤ 100/s over a 10 s window while 50 concurrent async senders compete for tokens.
  - `TestInvalidTokenPruned`: provider returns unregistered; the device is marked invalid and never retried.
  - `TestFrequencyCapAtomic`: 20 concurrent marketing pushes to one user; exactly 5 are sent.
