# Short Links Service: Node.js angle

Shared notes: [README.md](README.md)

## How to test the design here

- Node note: JavaScript in one process runs on one thread, so "concurrent" tests interleave only at `await` points. Put a random `await setTimeout(Math.random() * 3)` between every read and write to surface races (import it from `node:timers/promises`; the global `setTimeout` needs a callback and can't be awaited), fire callers with `Promise.all`, and use `worker_threads` or several processes against the shared store (Redis/Postgres) for real parallelism. Run with `node --test`; the `TestXxx` names below are labels, written as `test('no duplicate codes', ...)` titles in `node:test`.
- TypeScript prototype: `codegen.ts` module with range-leased counter + base62.
  - `TestNoDuplicateCodes`: 50 concurrent creators (`Promise.all`, random awaits between leasing a range and using it) × 10 K creates, assert all codes unique; repeat with 4 `worker_threads` sharing one lease store.
  - `TestRandomCodeCollisionRetry`: inject a forced collision and assert the retry path is taken and the insert succeeds.

- Stampede drill: expire one hot key under 2 K rps; count DB queries for that key (should be 1 per process with in-flight promise coalescing — a `Map<code, Promise>` — not hundreds).
