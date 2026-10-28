# Workers That Outlive the Pool

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [app/](app/)

_Incident Drill · distributed · 20 min_

## Symptom
The background-job worker pool leaks workers on every restart/reload. The lifecycle is wrong.

## Likely root causes
1. **Timers never cleared.** Each worker is a `setInterval` poller; `stop()` aborts the `AbortController` but never calls `clearInterval`. Ref'd intervals keep the old pool in memory, keep polling, and keep the event loop alive, so the process can't exit on SIGTERM. Smell: `setInterval` handles pushed into an array that nothing iterates.
2. **Workers ignore the stop signal.** The poll loop doesn't check `signal.aborted` before taking a job, so a stopped pool keeps dequeuing from the **shared** queue and runs jobs with an already-aborted signal: instant `AbortError`, and the job is gone.
3. **`stop()` doesn't wait.** It is `async` but resolves immediately, so in-flight jobs are killed (or keep running) after "shutdown".
4. **Reload builds a new pool without draining the old one** — the old one is still alive because of #1.
5. **Event listeners/sockets left behind**: `process.on('message')`, `emitter.on(...)` per start, or keep-alive agents never `destroy()`ed. Shows as `MaxListenersExceededWarning`.

## How to reproduce and test it here
- `stop releases every worker timer`: a counting `TestScheduler`; start 8 workers, `stop()`, assert 0 live timers (buggy: 8).
- `reloads do not accumulate workers`: 20 reloads with 4 workers; assert 4 live timers (buggy: 84).
- `a stopped pool does not take jobs off the shared queue`: stop, push a job, wait a few poll intervals; assert it is still queued and nothing failed.
- Without injection: compare `process.getActiveResourcesInfo()` before/after (counts ref'd `Timeout`s, sockets, servers). The test scheduler `dispose()`s in `t.after` so a leaking implementation can't hang the test file.
- Shutdown deadline: a job that ignores its signal; `stop({ timeoutMs: 100 })` must return within budget and report the abandoned job.

## Fix
- `stop()`: set state to stopping, `clearInterval` every worker timer, `abort()` the controller, then `await` in-flight jobs with a deadline (`Promise.race([Promise.allSettled(inFlight), timeout])`).
- Check `signal.aborted` before dequeuing; better, use a self-scheduling `async` loop per worker (`while (!signal.aborted) { const job = await queue.take(signal); ... }`) instead of intervals.
- Make `start()` idempotent (`idle → running → stopping → stopped`).
- Durable queue semantics: don't delete a job until it is acked; on shutdown, un-taken jobs stay queued, and leased-but-unfinished jobs return after a visibility timeout. Never let a stopped pool consume.
- SIGTERM handling: stop accepting work, `await service.shutdown()`, close servers and DB pools, then exit; nothing ref'd should remain.
- Verified 2026-10-27: clearing timers in `stop()` plus an `aborted` check before dequeue passes all 7 tests in a scratch copy (it does not yet wait for in-flight jobs).

## Debugging approach to narrate in the interview
1. Measure: active handles/timers grow by `workers` per reload; `why-is-node-running` (or `process.getActiveResourcesInfo()`) lists what keeps the process alive at shutdown.
2. Heap snapshot diff between two reloads: retained `Pool` instances held by `Timeout` objects.
3. Map each leaked resource to its missing teardown (clearInterval, removeListener, socket destroy).
4. Write the counting test, then fix.

## Interview follow-ups
- What keeps a Node process alive? Ref'd handles: timers, sockets, servers, child processes, open file watchers. `unref()` opts a handle out.
- Graceful vs hard shutdown? Drain in-flight work within a budget under k8s `terminationGracePeriodSeconds`, then abort and requeue the rest.
- Jobs lost on crash? Durable queue + ack after completion (BullMQ/SQS visibility timeout), so unacked jobs reappear.
- `AbortController` contract? Aborting signals intent; the work must observe `signal` (pass it to `fetch`, check `aborted` between steps).
- k8s shutdown sequence? SIGTERM, readiness false, LB drains, app stops intake and drains workers, SIGKILL after the grace period.

## Verification
- Planted bug: `stop()` aborts the controller but never clears the worker intervals, and `poll()` never checks `signal.aborted`, so every reload leaks `size` timers and old workers drain the shared queue with an aborted signal (hypotheses 1–4).
- `node --test` passes on `app/` (4 tests) and `tsc --noEmit` is clean (2026-10-27).
- `app/solution.test.ts.txt` copied to `app/zz_repro.test.ts`: all 3 tests fail on the buggy code (8 timers live after stop; 84 after 20 reloads; job consumed by a stopped pool).
- repro verified failing: yes
