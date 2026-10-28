# Failing Gracefully: Breakers, Bulkheads, Backpressure
_Field Note · Distributed Systems, Reliability · ~40 min_

## Mental model

Overload and slow dependencies don't fail politely. They turn latency into queued work, and queued work into exhausted threads, connections and memory, which spreads the failure to callers that had nothing to do with the original problem. Each resilience pattern stops one stage of that spread:
- **Timeouts** bound how long you wait.
- **Retries with budgets** recover from transient blips without multiplying load.
- **Circuit breakers** stop calling something known to be broken.
- **Bulkheads** stop one dependency from consuming everyone's capacity.
- **Backpressure and load shedding** make overload visible and refuse excess work early, instead of hiding it in an unbounded queue.

The governing equation is Little's law: in-flight work = arrival rate × time in system. When latency rises at a constant rate, concurrency rises with it.

```
  200 rps x 50 ms  = 10 in flight      pool of 50: fine
  200 rps x 5 s    = 1000 in flight    pool of 50: exhausted -> every route queued -> outage

  request ─▶ [shed? admission ctrl] ─▶ [bulkhead: sem(dep A)=10] ─▶ [breaker A] ─▶ [timeout 300ms] ─▶ A
                                    └▶ [bulkhead: sem(dep B)=10] ─▶ [breaker B] ─▶ [timeout 200ms] ─▶ B
                                         retry: only idempotent, backoff+jitter, budget <=10% extra
```

## Mechanics

1. **Timeouts.**
   - Every remote call gets a connect timeout and an overall deadline. The default in many clients is "forever": Go's `http.Client{}` has no timeout unless you set one.
   - Derive the timeout from the downstream's p99.9 plus margin, not a round number.
   - Propagate the deadline (`context.WithTimeout` in Go, `grpc-timeout` header) so callees stop working on requests nobody waits for.
   - Each hop's deadline must be shorter than its caller's remaining budget.
2. **Retries.**
   - Only retry errors that might succeed: connection resets, 503, 429 with `Retry-After`, timeouts on idempotent calls.
   - Never retry 4xx validation errors.
   - Never blindly retry non-idempotent writes; use an idempotency key.
   - Exponential backoff with full jitter: `sleep = random(0, min(cap, base·2^attempt))`. Jitter de-synchronises clients that failed together.
   - **Retry amplification:** if each of 3 layers retries 3 times, the bottom service sees up to 4³ = 64 calls per user request. Retry at one layer, usually the edge or the client nearest the failure.
   - **Retry budgets:** allow retries only while retries < ~10% of recent requests (gRPC and Finagle have this built in). This caps extra load during an outage.
3. **Circuit breaker.** A state machine per dependency (or per host):
   - *Closed*: calls pass. Track outcomes over a rolling window (count- or time-based). Trip when the failure rate is above a threshold (e.g. 50%) and volume is above a minimum (e.g. 20 calls), so a single error at 3 a.m. doesn't trip it. Count slow calls (> threshold) as failures; slowness is the usual failure mode.
   - *Open*: fail fast with an error or fallback for a cool-down period (e.g. 30 s). The downstream gets room to recover, and callers stop burning threads.
   - *Half-open*: let a few probe calls through. Success closes the breaker, failure re-opens it.
   - Libraries: Go `sony/gobreaker`, Java resilience4j. Envoy has connection-limit "circuit breaking" plus outlier detection, which ejects bad hosts.
4. **Bulkheads.**
   - Partition capacity so a failure in one area can't drain the rest: a semaphore or worker pool per dependency, separate connection pools, separate thread pools for interactive and batch work, or separate deployments/cells per tenant tier.
   - Size them with Little's law at normal latency plus headroom.
   - When the bulkhead is full, reject immediately rather than queueing.
5. **Backpressure.**
   - Bounded queues everywhere: channel capacity, worker queue, HTTP server max concurrent requests, Kafka consumer max in-flight.
   - When full, either block the producer (in-process pipelines, TCP flow control, Kafka consumers pausing partitions) or reject (`429` / `503` with `Retry-After` at service boundaries).
   - An unbounded queue just converts overload into latency, then memory, then a crash. By then every queued request has already timed out at its client, so all that work is wasted.
6. **Load shedding and admission control.**
   - Reject early and cheaply, before expensive work.
   - Prioritise: shed batch and background traffic first, keep checkout and login.
   - Adaptive concurrency limits (Netflix `concurrency-limits`, Envoy adaptive concurrency) adjust the allowed in-flight count from observed latency, the way TCP congestion control does (AIMD / gradient).
   - Under overload, prefer LIFO or drop requests whose deadline has already passed (CoDel-style queue management), because old requests are probably abandoned.
7. **Fallbacks.** Serve stale cache, a default ("recommendations unavailable"), or a degraded feature. Only where wrong-but-available is acceptable. Never fall back on balances, inventory decrements or auth decisions. Fallbacks need monitoring, or you run degraded for weeks without noticing.
8. **Health checks and resilience.**
   - Readiness should reflect whether *this* instance can serve.
   - If readiness fails because a shared downstream is down, the LB pulls every instance and you get a total outage instead of partial errors.
   - Liveness should only detect a wedged process.
9. **Ordering of wrappers** (outermost first): load shedding → bulkhead → retry (with budget) → circuit breaker → timeout (per attempt) → call.
   - Retry goes *outside* the breaker, which is also resilience4j's default order (`Retry(CircuitBreaker(...))`). The breaker then records every attempt, so it trips on real failure volume, and once it opens, the remaining retries fail fast with an open-state error instead of reaching the dependency.
   - Treat the open-state error (`gobreaker.ErrOpenState`) as non-retryable, or the retry loop just spins against an open breaker.
   - With the breaker outside retry, it sees one failure per exhausted retry loop: it trips 3–4× later, and every loop still sends all its attempts to the struggling dependency.

## Trade-offs

| Pattern | Protects | Cost / risk | Tuning knob |
|---|---|---|---|
| Timeout | Caller threads | Too short means false failures; too long means pileups | Downstream p99.9 + margin |
| Retry + backoff + jitter | Transient errors | Load amplification, duplicate writes | Max attempts, budget %, idempotency |
| Circuit breaker | Caller + struggling callee | Fails fast even for requests that might succeed | Failure threshold, min volume, open duration |
| Bulkhead | Other dependencies / tenants | Unused reserved capacity | Pool size per partition |
| Bounded queue + reject | Memory, latency | Visible errors | Queue length, reject policy |
| Adaptive concurrency | Service under overload | Complexity, oscillation | Algorithm (gradient, AIMD) |
| Fallback | User experience | Silent degradation, wrong data | Where it's allowed |

## Failure modes in production

- **One slow dependency takes down the whole API** → shared HTTP client pool and worker pool; Little's law exhausted them → per-dependency bulkheads + timeouts.
- **Downstream recovers, then falls over again immediately** → all clients retry at once when it comes back; no jitter, no half-open limit → jittered backoff, half-open probes, retry budget.
- **Database outage multiplies into 64× load** → retries at the client, the BFF and the service → retry at one layer, budgets elsewhere.
- **Latency climbs to 30 s, then OOM** → unbounded in-memory queue in a worker → bounded queue, reject with 503, drop requests past their deadline.
- **All pods marked unready during a Redis blip** → readiness probe pinged Redis → readiness checks the process only; Redis failures handled per request with a breaker/fallback.
- **Breaker never trips** → min-volume threshold too high for a low-traffic dependency, or slow calls not counted → count slow calls; set thresholds per dependency.
- **Duplicate emails after retries** → retried a non-idempotent POST on timeout → idempotency keys, or no retry on ambiguous failures.

## Worked interview answer

*"Our checkout calls Pricing, Inventory and a Recommendations service. Last week Recommendations got slow and checkout went down. How do you prevent that?"*

"The root cause is that a non-critical dependency could consume shared capacity. With Recommendations at 5 seconds instead of 50 ms, Little's law says in-flight calls go up 100×. The shared HTTP client and worker pool filled, and Pricing and Inventory calls queued behind it.

The fixes, in order of impact:
1. **Timeouts per dependency, from their p99s.** Recommendations gets maybe 150 ms and is optional. Pricing and Inventory get their own budgets, all inside the checkout request's overall deadline, propagated through context.
2. **Bulkheads.** Separate connection pools or semaphores per dependency. Recommendations can use at most, say, 20 concurrent calls; beyond that it fails instantly.
3. **A circuit breaker on Recommendations** that counts slow calls as failures. When it's open, checkout renders without recommendations: a safe fallback, because it's decoration.
4. **Retries only on idempotent reads, with jittered backoff and a retry budget,** and only at one layer.
5. **Bounded queues and early rejection** at the checkout service edge, so if we're overloaded we return 503 quickly instead of timing out everything.

I'd also check the health probes don't call these dependencies.

Then I'd prove it: a load test with injected 5-second latency on Recommendations, asserting checkout's success rate and p99 stay within SLO, run in CI or a game day."

## Hands-on lab

Go program (single file), no external infra:

```go
// depA: slow (2s); depB: healthy (10ms)
func depA(ctx context.Context) error { return sleepCtx(ctx, 2*time.Second) }
func depB(ctx context.Context) error { return sleepCtx(ctx, 10*time.Millisecond) }

func sleepCtx(ctx context.Context, d time.Duration) error {
	select {
	case <-time.After(d):
		return nil
	case <-ctx.Done():
		return ctx.Err()
	}
}
```

Experiment 1, shared pool:
- One `chan struct{}` semaphore of capacity 10 used for both dependencies.
- Fire 100 rps at each for 10 s. Each request acquires the semaphore and calls with a 200 ms timeout (A's calls get a 3 s timeout to model the old config).
- Count B's successes within 200 ms, including waiting time for the semaphore.
- Expected: B's success rate collapses, because the semaphore is held by A's slow calls.

Experiment 2, bulkheads: separate semaphores of 5 for A and 5 for B, with A's calls rejected immediately when its semaphore is full. Expected: B stays near 100%.

Experiment 3, breaker: wrap A with `github.com/sony/gobreaker/v2` (v2.4.0; generic over the result type). Experiments 3 and 4 need that module, so run them in a scratch module (`go mod init cblab`); the labs module is stdlib only.

```go
cb := gobreaker.NewCircuitBreaker[struct{}](gobreaker.Settings{
	Name:         "A",
	Interval:     10 * time.Second, // window length; 0 means counts never reset while closed
	BucketPeriod: time.Second,      // roll the window in 1 s buckets instead of clearing it all at once
	Timeout:      5 * time.Second,  // open duration before half-open
	MaxRequests:  3,                // probes allowed in half-open
	ReadyToTrip: func(c gobreaker.Counts) bool {
		return c.Requests >= 20 && float64(c.TotalFailures)/float64(c.Requests) >= 0.5
	},
	OnStateChange: func(name string, from, to gobreaker.State) { log.Printf("%s: %s -> %s", name, from, to) },
})
_, err := cb.Execute(func() (struct{}, error) { return struct{}{}, depA(ctx) })
```

Set `Interval`: with the zero value, gobreaker never clears its counts in the closed state, so `ReadyToTrip` sees every failure since start-up rather than a rolling window. Use a 200 ms timeout so A's calls fail. Expected: after 20 calls the state goes `closed -> open`, and call 21 returns `gobreaker.ErrOpenState` in well under a microsecond (about 300 ns on an M-series Mac with Go 1.27).

Experiment 4, retry amplification:
- A counter in a fake downstream that always fails.
- Three nested layers, each retrying 3 times, for one top-level call. Expected count: 64.
- Add a shared retry budget (token bucket of retries = 10% of requests) and re-count.

## Further reading

- Michael Nygard, *Release It!* (2nd ed.), stability patterns chapter
- AWS Builders' Library, "Timeouts, retries, and backoff with jitter": https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/
- Google SRE Book, ch. 21 "Handling Overload" and ch. 22 "Addressing Cascading Failures": https://sre.google/sre-book/addressing-cascading-failures/
- Netflix `concurrency-limits` README (adaptive concurrency)
- `sony/gobreaker` godoc: https://pkg.go.dev/github.com/sony/gobreaker
