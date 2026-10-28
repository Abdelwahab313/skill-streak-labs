# The Validator Slows Down at Peak

_Incident Drill · performance · 14 min_

## Incident report

- **Ticket:** PERF-310, opened by the SRE on call after the signup funnel SLO burned 40% of its monthly budget in one afternoon.
- **Impact:** `/validate` is called on every keystroke pause in the signup form. When it is slow, the form feels frozen and signups drop.
- **Frequency:** fine at normal traffic. Breaks every time traffic nears ~800 RPS per instance, for example during TV ad slots.

## Evidence

Load test against one production instance (4 vCPU, `GOMAXPROCS=4`), replaying the same business-signup payload for every request:

```
rps    p50     p99     cpu    goroutines
100    1.2ms   6ms     5%     41
300    1.6ms   9ms     13%    47
500    2.4ms   15ms    21%    58
700    6ms     40ms    30%    104
850    410ms   1.9s    35%    1,940 (still climbing)
```

```
GODEBUG=gctrace=1 at 850 rps:
gc 2211 @412.3s 9%: 0.11+4.2+0.09 ms clock, ... 61->63->30 MB, 64 MB goal, 4 P
gc 2212 @412.5s 9%: 0.12+4.6+0.08 ms clock, ... 61->62->30 MB, 64 MB goal, 4 P
```

Adding instances helps linearly, so it is not a downstream dependency: `/validate` calls nothing over the network.

## System context

- `POST /validate` takes a flat JSON object of string fields and returns 200 or 422 with field errors. The consumer form sends 5 fields; the business form in the load test sends ~60, most with a pattern (IBAN, VAT id, address lines). In production one `Validate` call on that payload costs about 1.2 ms.
- `app/` is a trimmed copy with the 5 consumer rules in `DefaultRules`, so one local call costs ~12 µs. Reason about the shape of the numbers above, not their absolute size.
- Product edits the rules a few times a year.
- The validator also keeps counters that a debug endpoint exposes.
- Code: [`app/validate.go`](app/validate.go). Existing tests: [`app/app_test.go`](app/app_test.go) (all green).

## Your task (14 min)

1. From the numbers alone, say whether this looks like CPU saturation, contention, or both, and why.
2. Find the hot-path waste in the code.
3. Write a test that fails on the current code and would catch a regression in CI, not just a benchmark you have to read by eye.
4. Fix it, and show the before/after with a benchmark.

## How to run

From `skill_streak_labs/go/`:

```
go test ./02-incident-drills/04-validator-slows-at-peak/...
go test -run xxx -bench . -benchmem -cpu 1,4,8 ./02-incident-drills/04-validator-slows-at-peak/...
```

Profiles: add `-cpuprofile cpu.out -mutexprofile mu.out` to the bench run, then `go tool pprof cpu.out`.
