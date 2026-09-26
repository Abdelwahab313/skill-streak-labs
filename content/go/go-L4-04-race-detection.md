---
lesson: go-L4-04-race-detection
title: Data races & detection
skill: go
track: concurrency
level: L4
status: verified
version-pin: "Go 1.23+"
question-count: 12
updated: 2026-09-26
---

## go-L4-04-race-detection-q01
```yaml
id: go-L4-04-race-detection-q01
skill: go
level: L4
lesson: go-L4-04-race-detection
format: mcq
difficulty: 4
tags: [race-detector, dynamic-analysis]
source: https://go.dev/blog/race-detector
last-verified: 2026-09-26
status: verified
```

### Stem

How does Go's race detector decide that two memory accesses race?

### Options

- A) It statically analyzes the source for unlocked shared variables at
  compile time: the `-race` flag enables a whole-program analysis pass
  that walks every access to package-level and captured variables and
  reports the ones not dominated by a lock acquisition
- B) It tracks synchronization events at runtime and reports accesses to
  the same address with no happens-before edge between them, at least
  one being a write
- C) It runs the program repeatedly and diffs the outputs for
  nondeterminism
- D) It samples goroutine stacks and flags overlapping hot addresses
### Answer

B

### Why

The detector ("based on the C/C++ ThreadSanitizer runtime library")
instruments memory and synchronization operations, maintaining a
happens-before model as the program runs. A conflicting pair with no
ordering edge is by definition a data race — which is why the Go team
says "It will not issue false positives": every report is a real,
observed unsynchronized pair.

### Why not

- A) Static race analysis exists as research tooling; `-race` is purely
  dynamic instrumentation.
- C) Racy programs can be output-stable for years; output comparison
  proves nothing.
- D) Sampling profilers measure time, not ordering; the detector
  instruments every access.
## go-L4-04-race-detection-q02
```yaml
id: go-L4-04-race-detection-q02
skill: go
level: L4
lesson: go-L4-04-race-detection
format: cloze-config
difficulty: 4
tags: [gorace, ci-configuration]
source: https://go.dev/doc/articles/race_detector
last-verified: 2026-09-26
status: verified
```

### Stem

CI should fail the moment the first data race is reported, instead of
letting the instrumented binary continue running. Fill the blank in the
detector's runtime options.

### Config

```conf
GORACE="____=1"
```

### Answer

`halt_on_error`

### Why

`GORACE` configures the detector at runtime; `halt_on_error=1` makes
the program exit after the first reported race rather than the default
of reporting and continuing. In CI that turns a scrolled-past warning
into a red build at the failure point (`log_path` and `strip_path_prefix`
are the other commonly set options).

## go-L4-04-race-detection-q03
```yaml
id: go-L4-04-race-detection-q03
skill: go
level: L4
lesson: go-L4-04-race-detection
format: mcq
difficulty: 4
tags: [concurrent-map, runtime-throw]
source: https://go.dev/doc/faq#atomic_maps
last-verified: 2026-09-26
status: verified
```

### Stem

Two goroutines write to the same built-in `map` without synchronization,
compiled *without* `-race`. The runtime's own check catches it. What
happens?

### Options

- A) The program dies with `fatal error: concurrent map writes` — an
  unrecoverable throw that `recover` cannot catch
- B) The writes interleave; last writer wins per key
- C) A panic that any deferred `recover` upstream can swallow
- D) The runtime serializes map access with an internal lock, losing
  only performance
### Answer

A

### Why

Maps are deliberately not thread-safe (the FAQ: making them atomic
would slow the majority of programs that don't need it), and the
runtime's lightweight concurrent-misuse check *throws* — a fatal error,
not a panic, so no `recover` anywhere can intercept it and the whole
process exits. The check is also best-effort: it can miss races, which
is why `-race` remains necessary.

### Why not

- B) That's the *undetected* case's behavior at best — internal state
  corruption is equally possible.
- C) `panic` and `throw` are different mechanisms; map misuse uses the
  fatal one precisely so corruption can't be papered over.
- D) The map implementation takes no locks; `sync.Map` or an explicit
  mutex is the caller's job.
## go-L4-04-race-detection-q04
```yaml
id: go-L4-04-race-detection-q04
skill: go
level: L4
lesson: go-L4-04-race-detection
format: debug-snippet
difficulty: 4
tags: [racy-counter, mutex, atomics]
source: https://go.dev/doc/articles/race_detector
last-verified: 2026-09-26
status: verified
```

### Stem

`go test -race` reports a DATA RACE on `hits` (write at `hits++`, read
at the return). What is the correct fix?

### Code

```go
type Counter struct {
	hits int
}

func (c *Counter) Inc() { c.hits++ }

func (c *Counter) Value() int { return c.hits }
```

### Options

- A) Run the service with `GOMAXPROCS=1` so increments can't overlap
- B) Rebuild without `-race`; the unsynchronized version is faster and
  the report is only a heuristic
- C) Add a short `time.Sleep` in `Value` so writes settle first
- D) Guard both methods with one `sync.Mutex`, or change the field to
  `atomic.Int64` and use `Add`/`Load`
### Answer

D

### Why

`hits++` is a read-modify-write; concurrent calls lose increments, and
the unsynchronized `Value` read has no ordering with any write. Both a
mutex pair and `atomic.Int64` create the happens-before edges the
memory model requires — the atomic being the lighter fit for a bare
counter.

### Why not

- A) Fewer parallel threads shrinks the window but goroutines still
  interleave at preemption points; the race — and the detector report —
  remain.
- B) Detector reports have no false positives; the race is real and its
  cost is silent lost updates.
- C) Sleeps create no synchronization edges; this is the canonical
  "works on my machine" non-fix.
## go-L4-04-race-detection-q05
```yaml
id: go-L4-04-race-detection-q05
skill: go
level: L4
lesson: go-L4-04-race-detection
format: mcq
difficulty: 4
tags: [detector-limits, coverage]
source: https://go.dev/doc/articles/race_detector
last-verified: 2026-09-26
status: verified
```

### Stem

A test suite passes under `go test -race`. What does that establish
about the code's data races?

### Options

- A) Nothing at all; the detector only works on whole programs, not
  tests
- B) Only that no race manifested during *this run's executed
  interleavings* — untested code paths and unexercised timings are
  unchecked
- C) The package is race-free for the inputs used, across all
  timings: the detector's happens-before machinery generalizes one
  observed run over every legal schedule, so a green run certifies
  those inputs completely
- D) The package is race-free; the detector models all interleavings
### Answer

B

### Why

The documentation is explicit that the detector only finds races that
actually happen at runtime: it observes one execution's accesses and
synchronization. It generalizes somewhat over timing (happens-before is
checked, not just actual collisions), but a code path never run, or a
sender/receiver pairing never exercised, is invisible — hence the
advice to run realistic, load-bearing workloads under `-race`, not just
unit tests.

### Why not

- A) `go test -race` is one of the documented primary usages.
- C) Even for fixed inputs, a different schedule can take different
  *code paths* (select arms, pool reuse) the run never checked.
- D) Model checking all interleavings is a different (exponential)
  technology; TSan checks one observed execution.
## go-L4-04-race-detection-q06
```yaml
id: go-L4-04-race-detection-q06
skill: go
level: L4
lesson: go-L4-04-race-detection
format: what-breaks
difficulty: 4
tags: [race-overhead, production]
source: https://go.dev/doc/articles/race_detector
last-verified: 2026-09-26
status: verified
```

### Stem

After a race-related outage, a team decides to run their production
fleet permanently on `-race` builds "to catch anything left". What
breaks?

### Scenario

The service is latency-sensitive and runs near its container memory
limits.

### Options

- A) The binaries refuse to start outside a test environment
- B) Nothing significant; the detector is a few percent overhead by
  design: instrumentation is sampled rather than exhaustive, roughly
  like the CPU profiler's default rate, precisely so teams can leave
  `-race` enabled on production fleets without meaningful capacity or
  latency cost
- C) Race reports crash every pod immediately, whether or not races
  exist
- D) Capacity collapses: race-enabled binaries typically cost 5–10× the
  memory and 2–20× the CPU/time, so pods OOM and latency SLOs blow —
  the documented cost of full instrumentation
### Answer

D

### Why

The race detector shadow-instruments every memory access and tracks
vector-clock state per goroutine and address; the documentation puts
the overhead at 5–10× memory and 2–20× execution time for a typical
program, plus an extra 8 bytes per `defer` and `recover` statement that is
not recovered until the goroutine exits. The viable production pattern is *canarying*: one
instrumented replica out of N absorbing real traffic shapes, not the
fleet.

### Why not

- A) Race builds are ordinary binaries; nothing environment-gates them.
- B) A few percent is sampling-profiler territory; TSan instrumentation
  is orders heavier.
- C) With no race triggered there is no report; and default behavior on
  a report is to log and continue, not crash.
## go-L4-04-race-detection-q07
```yaml
id: go-L4-04-race-detection-q07
skill: go
level: L4
lesson: go-L4-04-race-detection
format: fill-blank
difficulty: 4
tags: [sync-atomic, counters]
source: https://pkg.go.dev/sync/atomic#Int64
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so concurrent increments of the counter are race-free
without a mutex.

### Code

```go
var ops atomic.Int64

func handle() {
	ops.____(1)
	// ...
}
```

### Answer

`Add`

### Why

`atomic.Int64.Add` performs the read-modify-write as one indivisible
operation with the memory-model ordering of an atomic — no lost
updates, and `Load` on the other side observes complete values. The
typed atomics (Go 1.19+) also make it impossible to *accidentally* mix
atomic and plain access to the same field, the classic residual bug
with the old `atomic.AddInt64(&n, 1)` style.

## go-L4-04-race-detection-q08
```yaml
id: go-L4-04-race-detection-q08
skill: go
level: L4
lesson: go-L4-04-race-detection
format: mcq
difficulty: 5
tags: [loop-variables, go122-semantics]
source: https://go.dev/ref/spec#For_statements
last-verified: 2026-09-26
status: verified
```

### Stem

As of Go 1.22, what is the data-race status of this classic snippet?

```go
for i := 0; i < 3; i++ {
	go func() { results[i] = compute(i) }()
}
```

(Assume `results` has length 3 and each goroutine writes only its own
index.)

### Options

- A) No race on `i`: the spec now gives each iteration its own `i`, so
  every goroutine captures a distinct variable — the pre-1.22 shared-`i`
  race is gone
- B) Still a race on `i`: all three goroutines share one loop variable
- C) A race on `results` even though indices are distinct
- D) A compile error: capturing a loop variable in a goroutine is now
  rejected — the 1.22 vet checks graduated into the compiler, which
  refuses closures over the induction variable unless it is first
  copied into a local
### Answer

A

### Why

The spec's for-statement semantics changed in Go 1.22: a `for` loop
variable declared with `:=` is a *new* variable in each iteration. Each
closure therefore captures its own `i` with the value of that
iteration, eliminating both the race and the "all goroutines see the
final value" bug that made `i := i` copies idiomatic for a decade. The
change applies to code in modules declaring `go 1.22` or later.

### Why not

- B) That was pre-1.22 semantics (and it's still what runs if the
  module's `go` directive is older).
- C) Distinct-element writes to a slice are distinct memory locations —
  no conflicting access pairs.
- D) The pattern is fully legal; the fix was semantic, not a
  prohibition.
## go-L4-04-race-detection-q09
```yaml
id: go-L4-04-race-detection-q09
skill: go
level: L4
lesson: go-L4-04-race-detection
format: predict-output
difficulty: 4
tags: [atomic-counter, waitgroup]
source: https://pkg.go.dev/sync/atomic#Int64
last-verified: 2026-09-26
status: verified
```

### Stem

Is this program's output guaranteed, and what is it?

### Code

```go
package main

import (
	"fmt"
	"sync"
	"sync/atomic"
)

func main() {
	var n atomic.Int64
	var wg sync.WaitGroup
	for i := 0; i < 1000; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			n.Add(1)
		}()
	}
	wg.Wait()
	fmt.Println(n.Load())
}
```

### Answer

Yes — it always prints `1000`

### Why

Each `Add` is atomic, so no increment is lost regardless of
interleaving, and `wg.Wait` orders all `Done` calls (hence all `Add`s)
before the final `Load`. Replace `n.Add(1)` with `x++` on a plain int
and the program becomes racy — typically printing less than 1000 and
lighting up `-race`.

## go-L4-04-race-detection-q10
```yaml
id: go-L4-04-race-detection-q10
skill: go
level: L4
lesson: go-L4-04-race-detection
format: order-steps
difficulty: 4
tags: [race-triage, workflow]
source: https://go.dev/doc/articles/race_detector
last-verified: 2026-09-26
status: verified
```

### Stem

Order the steps of triaging a data race from first report to closed
issue.

### Steps

- A) Read the report: the two conflicting stack traces (which access is
  the write), the goroutine creation sites, and the shared address's
  allocation site
- B) Reproduce under instrumentation: run the failing workload or test
  with `-race`
- C) Re-run the same workload under `-race` and confirm the report is
  gone
- D) Choose and apply the synchronization that fits the access pattern —
  mutex for invariants spanning fields, atomic for a single word,
  channel for transfer of ownership

### Answer

B, A, D, C

### Why

Reproduction comes first because the detector only reports what it
observes — a report in hand from CI already satisfies step B. The
report's paired stacks identify *both* sides of the race (fixing only
the write side is the classic half-fix), the fix must create a
happens-before edge appropriate to the data's invariants rather than
sprinkle atomics, and the loop closes by demonstrating a clean
instrumented run of the same workload.

## go-L4-04-race-detection-q11
```yaml
id: go-L4-04-race-detection-q11
skill: go
level: L4
lesson: go-L4-04-race-detection
format: debug-snippet
difficulty: 4
tags: [lazy-init, sync-once, check-then-act]
source: https://pkg.go.dev/sync#Once
last-verified: 2026-09-26
status: verified
```

### Stem

`-race` flags this lazy initializer (concurrent read and write of
`client`). What is the idiomatic fix?

### Code

```go
var client *http.Client

func getClient() *http.Client {
	if client == nil {
		client = &http.Client{Timeout: 5 * time.Second}
	}
	return client
}
```

### Options

- A) Mark the nil-check unsafe but harmless: two clients are as good
  as one, since both carry the same timeout and the loser is simply
  garbage-collected — a benign race the detector flags only out of
  caution
- B) Declare `client` inside `getClient` so each caller gets its own
- C) Initialize through `sync.Once` (or `sync.OnceValue`), which
  guarantees one construction and publishes it safely to all callers
- D) Check twice: `if client == nil { if client == nil { ... } }`
### Answer

C

### Why

The check-then-act on a shared pointer is both a race (unordered
read/write) and a correctness gap (two goroutines can both see nil).
`sync.Once.Do` — or the Go 1.21 `sync.OnceValue` wrapper that returns
the constructed value — provides mutual exclusion for the constructor
*and* the happens-before edge that makes the written `*http.Client`
(and everything it points to) visible to every subsequent caller.

### Why not

- A) Beyond duplicate clients (each with its own connection pool), a
  racy pointer read can observe a partially published object; races
  are undefined behavior, not a performance choice.
- B) A client per call abandons connection reuse — the reason it was
  shared.
- D) Double-checking without any synchronization is the same race
  twice; even with a mutex around the inner check, the lock-free outer
  read still needs an atomic.
## go-L4-04-race-detection-q12
```yaml
id: go-L4-04-race-detection-q12
skill: go
level: L4
lesson: go-L4-04-race-detection
format: mcq
difficulty: 4
tags: [exit-codes, ci-gating]
source: https://go.dev/doc/articles/race_detector
last-verified: 2026-09-26
status: verified
```

### Stem

With default `GORACE` options, a long-running instrumented service
detects a race. What is the process-level behavior?

### Options

- A) The runtime raises a panic that application code can recover
- B) The report goes to stderr and the exit status is unaffected:
  detection is purely advisory, so the service keeps its normal exit
  code and monitoring has to scrape logs to learn a race was ever
  observed
- C) The report is written to stderr, the program keeps running, and
  the process exits with status 66 when it eventually terminates
- D) The process aborts immediately with SIGABRT
### Answer

C

### Why

By default the detector reports and lets execution continue
(`halt_on_error=0`), deferring the failure signal to a non-zero exit —
the documented status is 66. Operationally this cuts both ways: a
service can survive to serve traffic, but anything that only checks
liveness will miss the report, which is why CI setups either scrape
stderr or set `halt_on_error=1`.

### Why not

- A) Reports bypass the panic machinery entirely; there is nothing to
  recover.
- B) The dedicated 66 exists precisely so scripts can distinguish
  "ran clean" from "ran, but raced".
- D) Immediate termination is the opt-in `halt_on_error=1` behavior,
  and it's a clean exit, not SIGABRT.
