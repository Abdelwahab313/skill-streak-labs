# Failing Gracefully: Breakers, Bulkheads, Backpressure: Go angle

Shared notes: [NOTES.md](NOTES.md)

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

## Notes on the shared text

- Every remote call gets a connect timeout and an overall deadline. The default in many clients is "forever": Go's `http.Client{}` has no timeout unless you set one.
- Propagate the deadline (`context.WithTimeout` in Go, `grpc-timeout` header) so callees stop working on requests nobody waits for.
- Libraries: Go `sony/gobreaker`, Java resilience4j. Envoy has connection-limit "circuit breaking" plus outlier detection, which ejects bad hosts.
- Treat the open-state error (`gobreaker.ErrOpenState`) as non-retryable, or the retry loop just spins against an open breaker.
- 1. **Timeouts per dependency, from their p99s.** Recommendations gets maybe 150 ms and is optional. Pricing and Inventory get their own budgets, all inside the checkout request's overall deadline, propagated through context.

## Further reading

- `sony/gobreaker` godoc: https://pkg.go.dev/github.com/sony/gobreaker

## Core ideas to own

- Timeouts on every remote call. Propagate the deadline (Go `context`) so the callee stops working once the caller has given up. Callee timeout must be shorter than caller timeout.

## How to test your understanding here

2. Hands-on: write a Go program with two fake dependencies, A (inject 2 s latency) and B (healthy, 10 ms).
   - One shared worker pool of 10 serving both: B's success rate within its 200 ms timeout collapses.
   - Per-dependency semaphores of 5 each: B stays near 100%.
   - In a scratch module (the labs module is stdlib only), add `github.com/sony/gobreaker/v2` around A with `Interval` set: after the trip, calls to A fail in under a microsecond instead of 2 s.
