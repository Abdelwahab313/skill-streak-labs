# The Validator Slows Down at Peak

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [app/](app/)

_Incident Drill · performance · 14 min_

## Symptom
`/validate` p99 goes from 9 ms to over a second once traffic passes ~300 RPS per pod. Something wasteful on the hot path scales badly.

## Reading the numbers (task 1)
CPU on the event loop. CPU% grows exactly with load: 30% at 100 RPS is 3 ms of CPU per request, so one vCPU saturates near 330 RPS, and at 350 RPS the queue never drains. p50 never drops below that 3 ms service time, and event-loop delay p99 tracks p99 minus the service time: requests are waiting for the one JS thread, not for I/O. GC is a side effect, not the cause: `average mu = 0.91` means about 9% of time in scavenges, driven by the garbage the per-request work creates. Unrelated endpoints slow down because every handler shares that thread.

## Likely root causes
1. **Per-request rebuild of static data.** Building a big `Set`/`Map` (a 50k-entry blocklist), re-reading a file with `readFileSync`, or compiling a JSON schema (Ajv `compile`) inside the handler. Pure synchronous CPU on the one event-loop thread, plus garbage that GC must collect.
2. **`new RegExp(pattern)` per call.** Usually cheap thanks to V8's cache, but it still allocates; with a pathological pattern (nested quantifiers) one input can block the loop for seconds (ReDoS).
3. **Sync APIs on the hot path.** `fs.*Sync`, `crypto.pbkdf2Sync`/`scryptSync`, `zlib.*Sync`, `JSON.parse` of huge bodies, `structuredClone` of big objects.
4. **O(n²) work** over the payload (`array.includes` inside a loop over the same array).
5. **Unbounded concurrency to a dependency** — ruled out here: no network calls.

Why everything slows: Node runs all JS on one thread. While one request burns 2–3 ms of CPU, every other request (including `/healthz`) waits in the queue. Event-loop delay rising in step with p99 is the signature.

## How to reproduce and test it here
- **Deterministic CI test:** inject a counting `DomainSource`; 100 validations must call `list()` at most once. Fails on the buggy code with 100 calls.
- **Coarse budget:** 1,000 validations with a 50k list must take < 250 ms of synchronous time (buggy measured 2,828 ms on the dev Mac; the fixed version passes). Generous margin so it isn't flaky.
- **Profile:** `node --cpu-prof bench.ts` → top self-time frames are `Set` construction, `Array.prototype.map` and `String.prototype.toLowerCase` inside `validate`.
- **Load:** `npx autocannon -c 50 -d 20 -m POST -b '<payload>' http://127.0.0.1:3000/validate` at increasing rates, with `monitorEventLoopDelay()` from `node:perf_hooks` exported as a metric.

## Fix
- Build the blocklist `Set` and compile all patterns once, in the constructor (or lazily once). For hot reload, rebuild off the request path and swap a reference atomically (single-threaded assignment is atomic).
- Never call `*Sync` APIs from a request handler; read the file at boot.
- If some CPU work is unavoidable (hashing, big parse), move it to a `worker_threads` pool (e.g. piscina) so the loop stays responsive.
- Lock it with the counting test plus a benchmark in CI.

## Debugging approach to narrate in the interview
1. p50 pinned near the per-request CPU cost while p99 climbs, CPU% proportional to RPS up to one full core, event-loop delay climbing in step with p99: the loop is saturated by synchronous work.
2. Unrelated endpoints slowing too confirms it is the shared loop, not one handler's I/O.
3. `--cpu-prof` (or `0x`, clinic flame) under load; the top self-time frame names the culprit.
4. Fix, re-run the same load profile, compare p99 and event-loop delay.

## Interview follow-ups
- Why does p99 move before p50? Queueing: near saturation, wait time grows nonlinearly (M/M/1, Little's law).
- Cluster module vs worker threads? Cluster = more processes, more loops, for throughput. Worker threads = offload CPU-heavy tasks without blocking the loop.
- How do you protect the service from overload? Concurrency limit, shed with 503 + `Retry-After`, timeouts; liveness probes that don't fail just because the loop is busy (use readiness for that).
- Measure in prod? `monitorEventLoopDelay` histogram, `eventLoopUtilization()`, continuous profiling; histograms, never averages.
- ReDoS defence? Avoid nested quantifiers, cap input length before matching, or use a linear-time engine (`re2` binding).

## Verification
- Planted bug: `validate()` calls `disposable.list()` and builds a ~50k-entry `Set` on every request, and builds a `RegExp` per rule per call (hypotheses 1 and 2).
- `node --test` passes on `app/` (5 tests) and `tsc --noEmit` is clean (2026-10-27).
- `app/solution.test.ts.txt` copied to `app/zz_repro.test.ts` fails on the buggy code (`blocklist loaded 100 times for 100 requests`; `1,000 validations took 2828 ms`). With the Set and regexes built once in a scratch copy, all 7 tests pass.
- repro verified failing: yes
