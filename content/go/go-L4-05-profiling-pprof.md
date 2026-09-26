---
lesson: go-L4-05-profiling-pprof
title: Profiling with pprof
skill: go
track: internals-performance
level: L4
status: verified
version-pin: "Go 1.23+"
question-count: 12
updated: 2026-09-26
---

## go-L4-05-profiling-pprof-q01
```yaml
id: go-L4-05-profiling-pprof-q01
skill: go
level: L4
lesson: go-L4-05-profiling-pprof
format: mcq
difficulty: 4
tags: [cpu-profile, sampling]
source: https://go.dev/blog/pprof
last-verified: 2026-09-26
status: verified
```

### Stem

How does Go's CPU profiler measure where time goes?

### Options

- A) The scheduler logs every context switch with a timestamp
- B) Sampling: roughly 100 times per second it records the stack of the
  currently executing goroutines, so hot functions accumulate samples
- C) Hardware performance counters attribute exact cycle counts per
  instruction
- D) Instrumentation: the compiler inserts timers at every function
  entry and exit
### Answer

B

### Why

The profiler interrupts execution about 100 Hz (profiling signal per
OS thread running Go code) and records the current stack; a function's
share of samples estimates its share of CPU time. Sampling is why the
overhead is small enough for production and why very short runs or
rarely-hot code produce noisy profiles — statistics, not a ledger.

### Why not

- A) Context-switch logging is the execution tracer's territory
  (`go tool trace`), which answers "when/why", not "how much".
- C) pprof can *consume* perf data, but the built-in profiler is
  signal-based sampling, not PMU counters.
- D) Entry/exit instrumentation is how coverage and some tracers work;
  it would distort hot small functions badly.
## go-L4-05-profiling-pprof-q02
```yaml
id: go-L4-05-profiling-pprof-q02
skill: go
level: L4
lesson: go-L4-05-profiling-pprof
format: command-recall
difficulty: 4
tags: [net-http-pprof, live-profiling]
source: https://pkg.go.dev/net/http/pprof
last-verified: 2026-09-26
status: verified
```

### Stem

A service exposes the pprof handlers on localhost:6060. What is the
command to capture a 30-second CPU profile from it and drop into the
interactive analyzer?

### Answer

`go tool pprof http://localhost:6060/debug/pprof/profile?seconds=30`

Accepted variants: quoted URL; `-seconds 30` flag instead of the query
parameter; `-http=:8080` added to open the web UI instead of the CLI.

### Why

The `net/http/pprof` package documents exactly this usage: the
`/debug/pprof/profile` endpoint streams a CPU profile for `seconds`
(default 30), and `go tool pprof` fetches, saves, and opens it. The
other endpoints (`heap`, `goroutine`, `block`, `mutex`, `allocs`) hang
off the same prefix.

## go-L4-05-profiling-pprof-q03
```yaml
id: go-L4-05-profiling-pprof-q03
skill: go
level: L4
lesson: go-L4-05-profiling-pprof
format: fill-blank
difficulty: 4
tags: [net-http-pprof, blank-import]
source: https://pkg.go.dev/net/http/pprof
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so the service registers the profiling endpoints on the
default mux purely as an import side effect.

### Code

```go
import (
	"net/http"
	_ "net/http/____"
)

func main() {
	go http.ListenAndServe("localhost:6060", nil)
	// ...
}
```

### Answer

`pprof`

### Why

`net/http/pprof`'s `init` registers its handlers under `/debug/pprof/`
on `http.DefaultServeMux`; the blank import is the documented one-line
enablement, and passing `nil` to ListenAndServe serves that default
mux. On a non-default mux you wire `pprof.Index` and friends up
explicitly instead.

## go-L4-05-profiling-pprof-q04
```yaml
id: go-L4-05-profiling-pprof-q04
skill: go
level: L4
lesson: go-L4-05-profiling-pprof
format: mcq
difficulty: 4
tags: [heap-profile, inuse-alloc]
source: https://pkg.go.dev/runtime/pprof#Profile
last-verified: 2026-09-26
status: verified
```

### Stem

You suspect a slow memory leak. Analyzing a heap profile, which sample
index do you read, and why?

### Options

- A) `inuse_space` — bytes currently live; a leak shows as growth here
  across snapshots, while `alloc_space` also counts memory long since
  freed
- B) `alloc_objects` — leaks are always many small objects
- C) `alloc_space` — total bytes ever allocated is the leak by
  definition: memory that was allocated and never came back shows up
  as the cumulative total climbing, so the functions at the top of
  that view are the ones leaking
- D) Whichever is default; the indices are different renderings of the
  same numbers
### Answer

A

### Why

Heap profiles carry both in-use (live at snapshot) and cumulative
allocation counts, in objects and bytes. Leak hunting compares live
heap over time — `inuse_space` (pprof's default for the heap profile) —
ideally by diffing two snapshots (`-base` / `-diff_base`).
`alloc_space` is the churn view: it finds allocation-rate hotspots that
drive GC cost even when everything is freed promptly.

### Why not

- B) Leaks can equally be a few huge buffers; object counts answer a
  different question.
- C) A busy, healthy server allocates terabytes cumulatively; almost
  none of it is leaked.
- D) The indices are genuinely different measurements from the same
  samples, and choosing wrong sends the investigation to the wrong
  functions.
## go-L4-05-profiling-pprof-q05
```yaml
id: go-L4-05-profiling-pprof-q05
skill: go
level: L4
lesson: go-L4-05-profiling-pprof
format: what-breaks
difficulty: 4
tags: [pprof-exposure, security]
source: https://pkg.go.dev/net/http/pprof
last-verified: 2026-09-26
status: verified
```

### Stem

A team blank-imports `net/http/pprof` in a service whose main API
listens on `0.0.0.0:8080` using `http.DefaultServeMux`. What breaks?

### Scenario

The service fronts the public internet; no auth middleware wraps the
default mux.

### Options

- A) The profiling endpoints are now public: anyone can pull heap and
  goroutine dumps (internal addresses, config, code structure) and
  trigger expensive 30-second CPU profiles at will — an information
  leak plus a cheap DoS lever
- B) The import fails at runtime because the mux already has routes
- C) Profiles come out empty when requested over a public interface
- D) Nothing — pprof handlers refuse non-loopback connections by
  default: each `/debug/pprof/` handler checks the request's
  `RemoteAddr` and answers 403 Forbidden unless it comes from
  127.0.0.1 or ::1, so public clients never reach the heap,
  goroutine, or CPU endpoints, and exposing them on the shared
  listener is safe without any extra auth middleware or a separate
  private port
### Answer

A

### Why

The blank import registers on `http.DefaultServeMux` unconditionally;
if that mux is what the public listener serves, `/debug/pprof/` ships
with it. The package docs' own setup starts a separate server on
`localhost:6060` rather than reusing the public listener. Goroutine dumps include full stacks with argument
pointers and reveal internals; concurrent profile requests burn real
CPU. The standard remedy: dedicated localhost-only port, or explicit
registration behind auth.

### Why not

- B) Route registration happens once in `init`; there is no conflict or
  runtime failure.
- C) Profiles serialize the runtime's view; the network interface is
  irrelevant to their content.
- D) The handlers do no source-address filtering; the loopback in every
  example is a convention the operator must enforce.
## go-L4-05-profiling-pprof-q06
```yaml
id: go-L4-05-profiling-pprof-q06
skill: go
level: L4
lesson: go-L4-05-profiling-pprof
format: debug-snippet
difficulty: 4
tags: [runtime-pprof, cpu-profile-lifecycle]
source: https://pkg.go.dev/runtime/pprof
last-verified: 2026-09-26
status: verified
```

### Stem

This CLI writes `cpu.prof`, but `go tool pprof` reports the file is
empty/unparsable. What is the fix?

### Code

```go
func main() {
	f, err := os.Create("cpu.prof")
	if err != nil {
		log.Fatal(err)
	}
	pprof.StartCPUProfile(f)
	runPipeline()
}
```

### Options

- A) Pass the filename, not an `*os.File`, to StartCPUProfile
- B) Open the file with `os.OpenFile` and `O_SYNC` so writes hit disk:
  the profiler's output sits in the OS page cache, and without
  synchronous writes the process exits before the kernel persists it
- C) Stop the profiler before exit: `defer pprof.StopCPUProfile()`
  right after starting it (and close the file) — Stop is what flushes
  the profile
- D) Call `runtime.GC()` before exiting to flush profiler buffers
### Answer

C

### Why

The CPU profile is buffered and streamed; `StopCPUProfile` flushes
pending samples and finalizes the proto output. Exiting without it —
including via `log.Fatal` or `os.Exit` paths, which skip defers —
leaves a truncated file. The runtime/pprof docs' own example is
Start + `defer pprof.StopCPUProfile()`; error-checking Start matters
too (it fails if profiling is already enabled).

### Why not

- A) The API deliberately takes an `io.Writer`; there is no
  filename-taking variant in runtime/pprof.
- B) Sync affects durability of *written* bytes; the missing bytes were
  never written.
- D) GC flushes nothing for the CPU profiler; that folklore belongs to
  heap-profile accuracy.
## go-L4-05-profiling-pprof-q07
```yaml
id: go-L4-05-profiling-pprof-q07
skill: go
level: L4
lesson: go-L4-05-profiling-pprof
format: mcq
difficulty: 4
tags: [pprof-top, flat-cum]
source: https://go.dev/blog/pprof
last-verified: 2026-09-26
status: verified
```

### Stem

In `pprof`'s `top` output, a function shows tiny `flat` but huge `cum`.
What does that combination tell you?

### Options

- A) The profile is corrupt; flat can never be less than cum
- B) It allocates heavily but computes little
- C) It's inlined, so its time was credited to its caller
- D) It spends almost no time in its own body; the cost is in functions
  it calls — it's an orchestrator, and the hot leaf is below it
### Answer

D

### Why

`flat` is time attributed to the function's own instructions; `cum`
(cumulative) includes everything transitively called from it. A
low-flat/high-cum entry — `main`, request handlers, `runPipeline` —
marks the *path* to the cost, and the next move is descending the call
graph (`list`, `peek`, the flame graph) to the high-flat leaf worth
optimizing.

### Why not

- A) flat ≤ cum by definition; equality is the leaf-function case.
- B) Allocation lives in the heap profile; CPU `top` only knows time
  (allocation-heavy code shows as `mallocgc` time in *cum*, still via
  callees).
- C) Inlining folds a callee's samples into the caller's *flat* —
  the opposite direction of this signature.
## go-L4-05-profiling-pprof-q08
```yaml
id: go-L4-05-profiling-pprof-q08
skill: go
level: L4
lesson: go-L4-05-profiling-pprof
format: command-recall
difficulty: 4
tags: [benchmark-profiling, go-test]
source: https://pkg.go.dev/cmd/go#hdr-Testing_flags
last-verified: 2026-09-26
status: verified
```

### Stem

What is the command to run a benchmark and write a CPU profile of it to
`cpu.out`?

### Answer

`go test -bench=. -cpuprofile=cpu.out`

Accepted variants: a specific `-bench=Name` pattern; `cpu.out` by any
name; adding `-run=^$` to skip tests; `-memprofile=mem.out` is the heap
sibling.

### Why

`-cpuprofile` makes `go test` profile the benchmark execution and also
keeps the test binary (needed by older pprof versions for symbols;
modern profiles embed enough to analyze with
`go tool pprof cpu.out` directly). Benchmark-driven profiles are the
tight loop for optimization: reproducible workload, before/after
comparison via `benchstat`.

## go-L4-05-profiling-pprof-q09
```yaml
id: go-L4-05-profiling-pprof-q09
skill: go
level: L4
lesson: go-L4-05-profiling-pprof
format: fill-blank
difficulty: 4
tags: [goroutine-profile, leak-diagnosis]
source: https://pkg.go.dev/runtime/pprof#Lookup
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank to dump every goroutine's stack to stdout — the fastest
way to see what ten thousand leaked goroutines are all blocked on.

### Code

```go
pprof.Lookup("____").WriteTo(os.Stdout, 2)
```

### Answer

`goroutine`

### Why

`Lookup` fetches a named built-in profile — `goroutine`, `heap`,
`allocs`, `threadcreate`, `block`, `mutex`. For the goroutine profile,
debug level 2 prints full unaggregated stacks in panic format
(level 1 aggregates identical stacks with counts — often more readable
for leaks: one stack, count 10,000). Over HTTP the same data is
`/debug/pprof/goroutine?debug=2`.

## go-L4-05-profiling-pprof-q10
```yaml
id: go-L4-05-profiling-pprof-q10
skill: go
level: L4
lesson: go-L4-05-profiling-pprof
format: fill-blank
difficulty: 5
tags: [block-profile, contention]
source: https://pkg.go.dev/runtime#SetBlockProfileRate
last-verified: 2026-09-26
status: verified
```

### Stem

The block profile at `/debug/pprof/block` is empty even though the
service clearly stalls on channel operations. Fill the blank to turn
the profile on (sampling every blocking event).

### Code

```go
runtime.____(1)
```

### Answer

`SetBlockProfileRate`

### Why

Block profiling is off by default because it costs overhead; the
profile stays empty until `SetBlockProfileRate(rate)` enables it —
rate 1 records every event that blocks (a goroutine waiting on
channels, mutexes, conditions), larger rates sample one event per
`rate` nanoseconds blocked. Its sibling for lock *holders* is
`runtime.SetMutexProfileFraction`, gating `/debug/pprof/mutex`.

## go-L4-05-profiling-pprof-q11
```yaml
id: go-L4-05-profiling-pprof-q11
skill: go
level: L4
lesson: go-L4-05-profiling-pprof
format: order-steps
difficulty: 4
tags: [optimization-workflow, memprofile]
source: https://go.dev/blog/pprof
last-verified: 2026-09-26
status: verified
```

### Stem

Order the steps of an allocation-optimization pass driven by profiling.

### Steps

- A) Open the profile and rank: `go tool pprof` on the memory profile,
  `top` by allocation space
- B) Capture a baseline: run the representative benchmark with
  `-benchmem -memprofile=mem.out`
- C) Change the code at the identified site (preallocate, reuse a
  buffer, drop the boxing)
- D) Re-run the same benchmark and compare allocs/op and ns/op against
  the baseline (benchstat) to confirm the win
- E) Localize the hotspot: `list <func>` to see the allocating lines

### Answer

B, A, E, C, D

### Why

Measure, locate, then edit: the baseline defines "better" before
anything changes; `top` names the function, `list` pins the line
(allocation profiles attribute exact call sites); and the closing
comparison on the *same* workload is what separates an optimization
from a plausible story. Skipping D — the most-skipped step — is how
regressions ship wearing an optimization's commit message.

## go-L4-05-profiling-pprof-q12
```yaml
id: go-L4-05-profiling-pprof-q12
skill: go
level: L4
lesson: go-L4-05-profiling-pprof
format: mcq
difficulty: 5
tags: [execution-tracer, latency]
source: https://go.dev/doc/diagnostics
last-verified: 2026-09-26
status: verified
```

### Stem

A service's CPU profile looks flat and unremarkable, yet p99 latency is
terrible. Which tool answers "where does the *wall time* of one slow
request go", and why can't pprof?

### Options

- A) A longer CPU profile: capture ten minutes instead of thirty
  seconds so the rare slow requests accumulate enough samples, and
  with enough duration the p99 events eventually dominate the
  profile and the culprit stack rises to the top
- B) `-race`, since unexplained latency implies a data race
- C) The heap profile, since latency is always allocation-driven
- D) The execution tracer (`go tool trace`): it records scheduling, GC,
  syscall and blocking events on a timeline, revealing waits — a CPU
  profile only aggregates time spent *running*
### Answer

D

### Why

Latency spent blocked — on channels, locks, GC assists, the scheduler's
run queue, syscalls — is invisible to a CPU sampler: a goroutine that
waits 200 ms burns no CPU. The diagnostics guide separates the two:
profiles aggregate costs, while the runtime execution tracer captures
scheduling, syscall and GC events, showing *when and why* goroutines
stopped running. The Go team's 2024 tracing post reports Go 1.21 cut the
tracer's CPU overhead to "1–2% for many applications", cheap enough for
production use.

### Why not

- A) Rare slow requests barely move an aggregate; and blocked time
  produces no samples regardless of duration.
- B) Races corrupt data; they don't generically explain tail latency,
  and the detector measures nothing about time.
- C) Allocation is one latency source among many; the premise fails
  when the wait is a mutex or a slow downstream.
