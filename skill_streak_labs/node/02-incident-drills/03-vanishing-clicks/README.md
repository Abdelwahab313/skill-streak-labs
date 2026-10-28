# Vanishing Clicks

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [app/](app/)

_Incident Drill · distributed · 22 min_

## Symptom
The click-tracking endpoint undercounts, and the process sometimes crashes under load.

## Likely root causes
1. **Flush clears the live map after an `await`.** `await sink.write(this.counts); this.counts.clear()` — the sink serialises the batch synchronously, then awaits I/O. Every `inc()` that runs during that await lands in the same map and is wiped by `clear()`. The slower the sink, the bigger the loss, which is why it only shows under load. Node has no data races between threads, but it has lost updates across `await`.
2. **Floating promise in the timer.** `setInterval(() => { this.flush(); })` drops the returned promise. A sink rejection becomes an `unhandledRejection`; since Node 15 the default mode is `throw`, so the process exits with code 1 and every buffered click is lost too.
3. **Read-modify-write against an async store.** `const n = await redis.get(k); await redis.set(k, n + 1)` loses updates when requests interleave. Smell: get-then-set instead of `INCRBY` / `UPDATE ... SET n = n + $1`.
4. **Bounded queue that drops silently.** `if (queue.length >= MAX) return;` with no metric.
5. **No flush on shutdown**, or `stop()` not awaited before `process.exit`.

## How to reproduce and test it here
`node:test`, no timing luck needed:

- `clicks that arrive during an in-flight flush are not lost`: 5 incs, start `flush()` without awaiting, 100 more incs, await it, flush again. Assert the sink total is 105 (buggy: 5).
- `a failed periodic flush neither escapes as an unhandled rejection nor loses clicks`: a sink that rejects once, `start(5)`, wait 40 ms, `stop()`. Capture `process.on('unhandledRejection')`; assert none fired and the sink total equals the clicks.
- Load level: start `server()`, fire N `fetch` POSTs with `Promise.all` in batches while flushing, assert stored == N.

## Fix
- Swap, don't clear: `const batch = this.counts; this.counts = new Map(); await sink.write(batch)`.
- On sink failure, merge the batch back (or hand it to a retry buffer with a size cap and a `dropped` metric).
- Never leave a promise floating in a timer: `this.flush().catch((err) => log.warn(...))`. Prefer a self-scheduling loop (`setTimeout` after the previous flush settles) so flushes can't overlap.
- In the DB: atomic `UPDATE ... SET n = n + $1`, or append-only rows aggregated later.
- Graceful shutdown: on SIGTERM, stop accepting, `await counter.stop()`, then exit.

## Debugging approach to narrate in the interview
1. Restart logs: an `Error` stack ending in `Node.js v22…` and exit code 1 is an uncaught exception or unhandled rejection. The frame `Counter.flush` points at the timer.
2. Compare request count (LB/CDN logs) to stored count; plot the gap against sink latency, not just against RPS.
3. Read every `await` between "count it" and "persist it" and ask: what runs here, and what does it touch?
4. Check every path for silent drops (swallowed errors, bounded queues).

## Interview follow-ups
- "Node is single-threaded, so there are no races"? Wrong: there are no data races, but logical races happen at every `await`.
- `unhandledRejection` default? `throw` since Node 15; don't "fix" with a global handler that swallows everything.
- At 1M clicks/s? Aggregate locally, flush to Kafka or Redis `INCRBY`, accept a bounded loss window, or write a local WAL.
- Exactly-once? Event ids + dedup downstream, or HyperLogLog for uniques.
- Loss window after the fix? At most one flush interval of clicks per instance on a hard crash (SIGKILL/OOM); state it in the SLO.

## Verification
- Planted bugs: `flush()` clears the live map after awaiting the sink (hypothesis 1), and `start()` drops the flush promise so a sink rejection is unhandled (hypothesis 2).
- `node --test` passes on `app/` (3 tests) and `tsc --noEmit` is clean (2026-10-27).
- `app/solution.test.ts.txt` copied to `app/zz_repro.test.ts`: both tests fail on the buggy code (total 5 vs 105; `failureType: 'unhandledRejection'`). With swap + merge-back + `.catch` applied in a scratch copy, all 5 tests pass.
- repro verified failing: yes
