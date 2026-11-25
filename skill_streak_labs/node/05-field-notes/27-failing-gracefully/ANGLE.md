# Failing Gracefully: Breakers, Bulkheads, Backpressure: Node.js angle

Shared notes: [NOTES.md](NOTES.md)

## Node.js angle
- Every outbound call gets `signal: AbortSignal.timeout(ms)`; pass the request's signal down so work stops when the client is gone (`req.on('close')` / framework abort hooks).
- `Promise.all(items.map(callDependency))` is a fan-out with no bulkhead. Cap concurrency per dependency with a semaphore (as in the lab) or a limiter such as `p-limit`.
- Overload in Node shows up as event-loop delay before CPU hits 100%. Shed load early by checking `perf_hooks.eventLoopUtilization()` or `monitorEventLoopDelay()`, and return 503 with `Retry-After`.
- Do not let a readiness probe call Redis or Postgres; a shared-dependency blip then pulls every pod out of the load balancer.

## Hands-on lab
`node lab/resilience.ts`: one file, zero deps, no infra. Fake dependencies are `setTimeout` promises that honour an `AbortSignal`: A takes 2 s, B takes 10 ms.

Experiment 1, shared pool:
- One semaphore of 10 slots serves both dependencies.
- Fire ~100 rps at each for 5 s. A's calls wait up to 3 s (the old config); B's calls have a 200 ms budget that includes waiting for a slot.
- Expected: B's success rate collapses, because A's slow calls hold the slots.

Experiment 2, bulkheads: a semaphore of 5 for A that rejects immediately when full, and a separate 5 for B. Expected: B stays near 100%.

Experiment 3, breaker: a hand-rolled closed/open/half-open breaker around A with a 200 ms timeout. It trips at >= 20 calls and >= 50% failures and stays open 5 s. Expected: open after ~20 calls, then rejections in microseconds. In production use `opossum` or `cockatiel`.

Experiment 4, retry amplification:
- Three nested layers, each making 1 call + 3 retries, against a downstream that always fails. Expected count for one call: 64.
- 100 top-level calls with and without a shared retry budget (10 tokens, refilled 0.1 per request, 1 per retry).

Output (Node 22.22.3, macOS, 2026-10-27; ~18 s). Request totals and timings in experiments 1–3 vary a little between runs; the shape does not:

```
Experiment 1, one shared pool of 10 (A: 2 s latency, 3 s timeout), 5 s at 100 rps each:
    B success 9/472 (1.9%)
Experiment 2, bulkheads: A gets 5 slots and is rejected when full, B gets its own 5:
    B success 473/473 (100.0%)
Experiment 3, circuit breaker on A (200 ms timeout, trips at >=20 calls and >=50% failures):
    call 19: timeout in 201 ms
    breaker closed -> open
    call 20: timeout in 202 ms
    call 21: rejected (open) in 53 us
    call 22: rejected (open) in 14 us
    call 23: rejected (open) in 9 us
    call 24: rejected (open) in 8 us
    call 25: rejected (open) in 8 us
Experiment 4, retry amplification:
    3 layers x (1 + 3 retries), 1 top-level call: downstream calls = 64
    100 top-level calls: without budget 6400 downstream calls, with 10% retry budget 119
```

## Notes on the shared text

- Every remote call gets a connect timeout and an overall deadline. The default in many clients is "forever" or close to it: Node's `fetch` has no overall request deadline unless you pass `signal: AbortSignal.timeout(ms)` (undici, which backs `fetch`, only applies `headersTimeout` and `bodyTimeout`, both 300 s by default).
- Propagate the deadline (an `AbortSignal` passed down the call chain in Node, combined with `AbortSignal.any([...])`, available since Node 20.3; `grpc-timeout` header) so callees stop working on requests nobody waits for.
- Libraries: Node `opossum` (v10) or `cockatiel` (v4, which also composes retry, timeout and bulkhead policies), Java resilience4j, Go `sony/gobreaker`. Envoy has connection-limit "circuit breaking" plus outlier detection, which ejects bad hosts.
- Treat the open-state error (opossum rejects with an `EOPENBREAKER` code; cockatiel throws `BrokenCircuitError`) as non-retryable, or the retry loop just spins against an open breaker.
- 1. **Timeouts per dependency, from their p99s.** Recommendations gets maybe 150 ms and is optional. Pricing and Inventory get their own budgets, all inside the checkout request's overall deadline, propagated as an `AbortSignal`.

## Further reading

- `opossum` README (Node circuit breaker), npm package `opossum`; `cockatiel` README for composed policies

## Core ideas to own

- Timeouts on every remote call. Propagate the deadline (an `AbortSignal` in Node) so the callee stops working once the caller has given up. Callee timeout must be shorter than caller timeout.

## How to test your understanding here

2. Hands-on: run `node lab/resilience.ts`, which has two fake dependencies, A (inject 2 s latency) and B (healthy, 10 ms).
   - One shared worker pool of 10 serving both: B's success rate within its 200 ms timeout collapses.
   - Per-dependency semaphores of 5 each: B stays near 100%.
   - Wrap A in a circuit breaker (hand-rolled in the lab; `opossum` or `cockatiel` in production): after the trip, calls to A fail in microseconds instead of 2 s.
