# Gateway Throttling Service: Node.js angle

Shared notes: [README.md](README.md)

## How to test the design here

- Node note: JavaScript in one process runs on one thread, so "concurrent" tests interleave only at `await` points. Put a random `await setTimeout(Math.random() * 3)` between every read and write to surface races (import it from `node:timers/promises`; the global `setTimeout` needs a callback and can't be awaited), fire callers with `Promise.all`, and use `worker_threads` or several processes against the shared store (Redis/Postgres) for real parallelism. Run with `node --test`; the `TestXxx` names below are labels, written as `test('concurrent gateways never exceed the limit', ...)` titles in `node:test`.
- TypeScript prototype: `limiter.ts` with a `TokenBucket` against Redis via a Lua script (`ioredis` `defineCommand` or `eval`, local Docker Redis).
  - `TestConcurrentGatewaysNeverExceedLimit`: 20 simulated gateways (20 Redis clients, or 20 `worker_threads`) × 1000 requests on one key with a limit of 100/window; assert allowed ≤ 100 (+ documented slack for the leasing variant). A version that reads the count, then `await`s, then writes fails this even in one process; the Lua script makes read-modify-write atomic.
  - `TestWindowBoundaryBurst`: a fixed window allows 2× at the boundary (demonstrates the flaw); the token bucket stays within limit + burst capacity, and the sliding-window counter stays within limit + its documented approximation slack.
  - `TestRefillUsesServerClock`: inject a skewed gateway clock; the result must not change.
  - `TestRedisDownFailsOpen`: stop Redis; keyed requests are allowed and the fallback metric increments, while per-IP limits still reject a flood.
