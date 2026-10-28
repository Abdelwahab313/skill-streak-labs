# The Validator Slows Down at Peak

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [app/](app/)

_Incident Drill · performance · 14 min_

## Symptom
`/validate` p99 goes from 6 ms to seconds once traffic nears ~800 RPS per instance, while CPU stays around 35% of 4 vCPU and goroutines pile up.

## Reading the numbers (task 1)
Both, with contention dominant. CPU flattens at ~35% (about 1.4 of 4 cores) while latency and goroutine count explode: requests are waiting, not working, so adding cores would not help and adding instances does. One call costs ~1.2 ms in production, and if every call runs inside one critical section, the instance tops out at 1 / 1.2 ms ≈ 833 RPS. The knee between 700 and 850 RPS lines up with that ceiling: at 850 arrivals exceed capacity and the queue grows without bound. Below the ceiling it behaves like a single-server queue: p50 and p99 both climb as utilisation rises (ρ = 0.6 at 500 RPS, 0.84 at 700). The waste matters too: the gctrace (GC took 9% of CPU, heap churning 61→30 MB every ~0.2 s) shows heavy allocation per call, and that per-call work is exactly what makes the critical section 1.2 ms long.

## Likely root causes
1. **Recompiling per request.** `regexp.MustCompile`, JSON schema compilation, or template parsing inside the handler. This is CPU-bound and shows as GC + compile frames in pprof.
2. **Global lock on the hot path.** A `sync.Mutex` around a shared validator or cache serialises requests, so queueing delay explodes past saturation (p99, not p50, blows up).
3. **Expensive allocation per request.** Building a big lookup map or slice each call, reading a file or config from disk, or `ioutil.ReadAll` of large bodies leads to GC pressure that grows with RPS.
4. **New HTTP/DB client per request.** No connection reuse, so each request pays a TCP/TLS handshake and runs out of ephemeral ports.
5. **Unbounded goroutine fan-out or an O(n²) check** (e.g., a duplicate check with nested loops over the payload).

## How to reproduce and test it here
Go `testing`, stdlib only.

- `TestValidate_HotPathAllocationBudget` (the shipped `app/solution_test.go.txt`): `testing.AllocsPerRun(200, ...)` on a valid payload must stay at or under 10. Buggy: 353 allocations per call. Fixed: 0. This is the CI-enforceable test; a benchmark alone needs someone to read it.
- `BenchmarkValidateParallel` (same file) with `b.RunParallel` and `-cpu 1,4`: buggy ≈ 12 µs/op at both, because every call queues on one mutex; fixed ≈ 460 ns/op at `-cpu 1` and ≈ 150 ns/op at `-cpu 4` (measured 2026-10-28, Apple M-series).
- Profile: `go test -run xxx -bench . -cpuprofile cpu.out -mutexprofile mu.out`, then `go tool pprof`. Expect `regexp.compile` at the top of CPU and `(*Validator).Validate` in the mutex profile.
- Live service: the `net/http/pprof` endpoints for CPU, mutex and goroutine profiles under load.

## Fix
- Compile each rule's pattern once, in `NewValidator`, and store the `*regexp.Regexp` next to the rule. A compiled `Regexp` is safe for concurrent use.
- Remove the global lock from `Validate`. The rules are read-only after construction, so they need no lock, but `stats` is written on every call: dropping the mutex as-is creates a data race on the map (`-race` flags it, and concurrent map writes can crash the process). Replace the map with two `atomic.Int64` counters (`validated`, `rejected`) and build the map in `Stats()`, or keep a small mutex around the counter update only.
- For hot-reloading rules, swap an immutable compiled rule set through `atomic.Pointer[ruleSet]`.
- Lock it with the allocation-budget test plus the parallel benchmark tracked with `benchstat`.

## Debugging approach to narrate in the interview
1. Compare CPU with latency. Latency exploding while CPU sits well below 100% means requests wait on something (a lock, a pool, a queue). Latency exploding at ~100% CPU means the work itself is too expensive.
2. Check CPU %, GC share (`GODEBUG=gctrace=1`), and goroutine count across the load steps.
3. Take a CPU profile and a mutex profile under load. The top frame usually names the culprit.
4. Fix, re-bench, and compare with `benchstat`.

## Interview follow-ups
- Why does latency blow up so suddenly? Queueing: for a single server, mean response time is service time / (1 − ρ), so it doubles from ρ = 0.5 to 0.75 and goes to infinity as ρ → 1. Little's law (L = λW) ties the goroutine count to arrival rate × latency.
- `sync.Pool` caveats? Objects can be dropped at any GC, and you must reset state before reuse.
- How do you protect the service from overload? Concurrency limits, load shedding with 503 + Retry-After, and timeouts.
- Measure in prod safely? Continuous profiling (pprof sampling), histograms, never averages.
- Why histograms over summaries? Histograms are aggregatable across instances; summaries' quantiles are not.

## Verification
- Planted bug: `regexp.MustCompile` runs on every request inside a mutex that serialises all calls (hypotheses 1 and 2); 353 allocations per call measured on the buggy version, 0 after compiling once (2026-10-28).
- `go vet` and `go test` pass on `app/` (2026-10-27).
- `app/solution_test.go.txt` copied to a `_test.go` file fails on the buggy code.
- repro verified failing: yes
