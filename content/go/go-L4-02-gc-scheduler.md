---
lesson: go-L4-02-gc-scheduler
title: GC & scheduler
skill: go
track: internals-performance
level: L4
status: verified
version-pin: "Go 1.23+"
question-count: 12
updated: 2026-09-26
---

## go-L4-02-gc-scheduler-q01
```yaml
id: go-L4-02-gc-scheduler-q01
skill: go
level: L4
lesson: go-L4-02-gc-scheduler
format: mcq
difficulty: 4
tags: [gc-design, mark-sweep]
source: https://go.dev/doc/gc-guide
last-verified: 2026-09-26
status: verified
```

### Stem

Which set of properties describes Go's garbage collector?

### Options

- A) Generational copying collector with a nursery and tenured space
- B) Reference counting with a cycle detector
- C) Concurrent mark-sweep, non-generational, non-compacting
- D) Stop-the-world mark-compact triggered on allocation failure
### Answer

C

### Why

The GC guide calls Go's collector a mark-sweep GC and says "Go has a
non-moving GC"; the header of the runtime's `mgc.go` adds that it runs
concurrently with mutator threads and "is non-generational and
non-compacting". Not compacting is a real tradeoff: no bump allocation,
with fragmentation kept down by size-segregated allocation areas.

### Why not

- A) The JVM/.NET default design; Go's collector has no generations and
  never copies objects.
- B) Python's scheme; Go traces reachability instead of counting.
- D) Go's cycles are paced by heap growth (GOGC), run mostly concurrent,
  and STW phases are brief bookkeeping, not the whole collection.
## go-L4-02-gc-scheduler-q02
```yaml
id: go-L4-02-gc-scheduler-q02
skill: go
level: L4
lesson: go-L4-02-gc-scheduler
format: cloze-config
difficulty: 4
tags: [gogc, environment]
source: https://pkg.go.dev/runtime#hdr-Environment_Variables
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank to disable the garbage collector entirely for this batch
process (it exits before memory matters, and a memory limit is not set).

### Config

```conf
GOGC=____
```

### Answer

`off`

### Why

The runtime documentation defines `GOGC=off` as disabling collection
outright (equivalent to `debug.SetGCPercent(-1)`). For short-lived batch
tools this trades unbounded heap growth for zero GC CPU; with `GOMEMLIMIT`
set, the limit still forces cycles.

## go-L4-02-gc-scheduler-q03
```yaml
id: go-L4-02-gc-scheduler-q03
skill: go
level: L4
lesson: go-L4-02-gc-scheduler
format: mcq
difficulty: 4
tags: [gogc, heap-target, pacing]
source: https://go.dev/doc/gc-guide
last-verified: 2026-09-26
status: verified
```

### Stem

With the default `GOGC=100` and a live heap of 512 MiB after the last
cycle, roughly when does the next GC cycle run?

### Options

- A) When the total heap reaches about 1 GiB — new allocations equal to
  100% of the live heap
- B) Every 100 milliseconds, on a timer
- C) When 100 MiB of new memory has been allocated
- D) When the OS signals memory pressure
### Answer

A

### Why

GOGC sets the target heap growth as a percentage of the live (reachable)
heap at the end of the previous cycle: target ≈ live + live×GOGC/100
(plus stacks/globals in the precise formula). At 100, the heap roughly
doubles between cycles — raising GOGC trades memory for less frequent
GC; lowering it trades CPU for a tighter heap.

### Why not

- B) The only time-based trigger is the 2-minute forced cycle when no
  cycle has run otherwise; regular pacing is allocation-driven.
- C) GOGC is proportional to live heap, not an absolute byte budget.
- D) Go doesn't react to OS pressure signals; `GOMEMLIMIT` is the
  operator's knob for a byte ceiling.
## go-L4-02-gc-scheduler-q04
```yaml
id: go-L4-02-gc-scheduler-q04
skill: go
level: L4
lesson: go-L4-02-gc-scheduler
format: cloze-config
difficulty: 4
tags: [gomemlimit, containers]
source: https://go.dev/doc/gc-guide
last-verified: 2026-09-26
status: verified
```

### Stem

A service runs in a container with a 4 GiB memory cap and keeps getting
OOM-killed near the limit while GOGC-paced cycles lag behind. Fill the
blank to give the runtime a soft memory ceiling below the cap.

### Config

```conf
GOMEMLIMIT=____
```

### Answer

`3500MiB` (accepted: any value sensibly below 4 GiB with a valid unit
suffix — e.g. `3GiB`, `3584MiB`)

### Why

`GOMEMLIMIT` (Go 1.19+) sets a soft limit on the runtime's *total*
memory — heap plus stacks plus runtime overhead, units in `B`/`KiB`/
`MiB`/`GiB`/`TiB`. As usage approaches it, the GC runs more often to
stay under. It is soft: the guide recommends leaving headroom (and it
caps GC CPU at 50% rather than death-spiraling), so a margin under the
container cap is the intended deployment pattern with GOGC left on or
off as workload dictates.

## go-L4-02-gc-scheduler-q05
```yaml
id: go-L4-02-gc-scheduler-q05
skill: go
level: L4
lesson: go-L4-02-gc-scheduler
format: mcq
difficulty: 4
tags: [gomaxprocs, scheduler, threads]
source: https://pkg.go.dev/runtime#GOMAXPROCS
last-verified: 2026-09-26
status: verified
```

### Stem

`GOMAXPROCS` is 8, yet the process shows 40 OS threads. What does
GOMAXPROCS actually limit?

### Options

- A) The total number of OS threads the runtime may create
- B) The number of threads *simultaneously executing user-level Go
  code* — threads blocked in syscalls or cgo don't count against it
- C) The number of runnable goroutines
- D) The number of CPU cores the OS scheduler may use for the
  process: the runtime installs an affinity mask over the first 8
  cores at startup, and the extra threads simply time-share within
  that mask
### Answer

B

### Why

The runtime docs define GOMAXPROCS as the limit on threads executing
Go code simultaneously (the number of Ps in scheduler terms); threads
parked in blocking syscalls, cgo calls, or idle in the thread pool
exist on top of that. That's why syscall-heavy programs legitimately
run many more threads than GOMAXPROCS.

### Why not

- A) The separate total-thread ceiling is `debug.SetMaxThreads`
  (default 10 000).
- C) Goroutines are unlimited and multiplexed; millions can be runnable.
- D) CPU affinity is an OS concern; Go sets no core masks.
## go-L4-02-gc-scheduler-q06
```yaml
id: go-L4-02-gc-scheduler-q06
skill: go
level: L4
lesson: go-L4-02-gc-scheduler
format: what-breaks
difficulty: 5
tags: [thread-exhaustion, blocking-syscalls]
source: https://pkg.go.dev/runtime/debug#SetMaxThreads
last-verified: 2026-09-26
status: verified
```

### Stem

A crawler spawns one goroutine per URL and each does DNS resolution
through a blocking C resolver (cgo). Traffic spikes to ~15,000
simultaneous lookups. What breaks?

### Scenario

GOMAXPROCS is 16; goroutines are "cheap", so nobody bounded the
concurrency.

### Options

- A) Nothing — the netpoller multiplexes the lookups over a few threads
- B) The scheduler preempts the blocked goroutines and recycles their
  threads: since Go 1.14, asynchronous preemption lets sysmon signal
  any thread stuck too long, park its goroutine, and hand the freed
  thread to another lookup, keeping the thread count near GOMAXPROCS
- C) The process crashes: each blocked cgo/syscall pins its own OS
  thread, and crossing the runtime's default 10,000-thread ceiling is a
  fatal error, not a recoverable one
- D) Lookups queue politely at GOMAXPROCS = 16 concurrent calls
### Answer

C

### Why

Goroutines are cheap only while they block on *Go-visible* things
(channels, netpoller-backed I/O). A goroutine inside cgo or a blocking
syscall occupies a real OS thread; the runtime hands off the P and
spins up more threads for the rest. `debug.SetMaxThreads` documents the
default limit of 10,000 and that exceeding it terminates the process —
so unbounded goroutine fan-out over blocking calls is a crash, not a
slowdown. A semaphore bounding concurrent lookups (or the pure-Go
resolver, which uses the netpoller) is the fix.

### Why not

- A) The netpoller only covers Go's own network I/O; cgo calls bypass
  it entirely.
- B) Preemption can't reclaim a thread that is inside foreign code —
  there's no Go safepoint to stop at.
- D) GOMAXPROCS gates Go code execution, not syscall-blocked threads.
## go-L4-02-gc-scheduler-q07
```yaml
id: go-L4-02-gc-scheduler-q07
skill: go
level: L4
lesson: go-L4-02-gc-scheduler
format: fill-blank
difficulty: 4
tags: [runtime-debug, gc-percent]
source: https://pkg.go.dev/runtime/debug#SetGCPercent
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank to disable the garbage collector from inside the program
(the runtime equivalent of `GOGC=off`).

### Code

```go
import "runtime/debug"

func init() {
	debug.____(-1)
}
```

### Answer

`SetGCPercent`

### Why

`debug.SetGCPercent(-1)` disables collection (unless GOMEMLIMIT forces
it) and returns the previous setting, so it can be restored — handy for
benchmarks that must exclude GC noise or a latency-critical section
that re-enables GC afterwards. It's the programmatic twin of the GOGC
environment variable.

## go-L4-02-gc-scheduler-q08
```yaml
id: go-L4-02-gc-scheduler-q08
skill: go
level: L4
lesson: go-L4-02-gc-scheduler
format: predict-output
difficulty: 4
tags: [gomaxprocs, runtime-api]
source: https://pkg.go.dev/runtime#GOMAXPROCS
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print, regardless of the machine it runs on?

### Code

```go
package main

import (
	"fmt"
	"runtime"
)

func main() {
	runtime.GOMAXPROCS(4)
	fmt.Println(runtime.GOMAXPROCS(0))
}
```

### Answer

`4`

### Why

`GOMAXPROCS(n)` sets the limit and returns the *previous* value; an
argument < 1 changes nothing and just reports the current setting. So
the second call is the standard query idiom and returns the 4 installed
by the first — machine-independent, unlike the default (which tracks
the available CPUs).

## go-L4-02-gc-scheduler-q09
```yaml
id: go-L4-02-gc-scheduler-q09
skill: go
level: L4
lesson: go-L4-02-gc-scheduler
format: mcq
difficulty: 4
tags: [preemption, tight-loops]
source: https://go.dev/doc/go1.14#runtime
last-verified: 2026-09-26
status: verified
```

### Stem

A goroutine spins in a tight numeric loop with no function calls. How
does the modern runtime (Go 1.14+) stop it from monopolizing its P?

### Options

- A) The compiler inserts a yield check on every loop iteration: each
  backward branch compiles with a scheduler poll, so even a call-free
  numeric loop tests a preemption flag once per pass and parks itself
  when the runtime raises it
- B) The OS scheduler time-slices it away, which is enough by itself
- C) It can't — loops without calls run to completion, starving the P
- D) Asynchronous preemption: the runtime signals the thread and
  suspends the goroutine at the next safe instruction, no function-call
  preemption point needed
### Answer

D

### Why

Go 1.14 made goroutines "asynchronously preemptible": sysmon notices a
goroutine running too long (~10 ms) and sends a signal (SIGURG on
Unix); the handler suspends the goroutine at an async-safe point. Before
1.14, preemption piggybacked on function-prologue stack checks, so a
call-free loop really could wedge GC and scheduler — an infamous class
of hangs.

### Why not

- A) Per-iteration checks were the rejected design — measurable
  slowdown in hot loops; signals moved the cost off the fast path.
- B) The OS can deschedule the *thread*, but the runtime still needs
  the goroutine at a safepoint for GC and STW — OS slicing alone can't
  provide that.
- C) True for pre-1.14 runtimes; precisely what changed.
## go-L4-02-gc-scheduler-q10
```yaml
id: go-L4-02-gc-scheduler-q10
skill: go
level: L4
lesson: go-L4-02-gc-scheduler
format: order-steps
difficulty: 4
tags: [gc-phases, stop-the-world]
source: https://go.dev/doc/gc-guide
last-verified: 2026-09-26
status: verified
```

### Stem

Order the phases of one Go GC cycle.

### Steps

- A) Concurrent marking — GC workers and assists trace the object graph
  while the program runs, write barrier on
- B) Mark setup — brief stop-the-world to enable the write barrier
- C) Concurrent sweep — freed spans are reclaimed lazily as the program
  allocates
- D) Mark termination — brief stop-the-world to finish marking and turn
  the write barrier off

### Answer

B, A, D, C

### Why

The cycle is: short STW to flip on the write barrier, long concurrent
mark (the bulk of the work, paced by allocation assists), a second
short STW to terminate marking, then sweeping proceeds concurrently
and incrementally. The two STW pauses are bookkeeping, typically well
under a millisecond — the "pause time" cost of Go's GC — while
mark-phase CPU (capped around 25% + assists) is the throughput cost.

## go-L4-02-gc-scheduler-q11
```yaml
id: go-L4-02-gc-scheduler-q11
skill: go
level: L4
lesson: go-L4-02-gc-scheduler
format: debug-snippet
difficulty: 4
tags: [memory-retention, slices, gc-reachability]
source: https://go.dev/blog/slices-intro
last-verified: 2026-09-26
status: verified
```

### Stem

Heap profiles show this service holding gigabytes even though each
request "only keeps the header". What is the fix?

### Code

```go
func readHeader(path string) ([]byte, error) {
	data, err := os.ReadFile(path) // files are ~500 MB
	if err != nil {
		return nil, err
	}
	return data[:64], nil // keep just the header
}
```

### Options

- A) Set `data = nil` before returning the slice
- B) Copy the header out (`bytes.Clone(data[:64])` or
  `append([]byte(nil), data[:64]...)`) so the 500 MB backing array
  becomes unreachable
- C) Return `data[0:64:64]` — the full slice expression caps capacity
  at 64, and once no slice can reach past that cap the collector is
  free to reclaim the tail of the backing array while the header
  stays live
- D) Call `runtime.GC()` after each request to force reclamation
### Answer

B

### Why

A slice is a view: `data[:64]` still points into the 500 MB backing
array, and Go's GC is not compacting and traces whole objects — one
live reference keeps the entire array alive. Copying 64 bytes into a
fresh allocation drops the last reference to the big array. The slices
blog post calls this "gotcha" out for exactly this file-reading shape.

### Why not

- A) The local variable dies at return anyway; the escaping 64-byte
  slice is what pins the array.
- C) A full slice expression limits `cap` for append semantics; the
  slice still references the same array, so nothing is freed.
- D) GC frequency isn't the issue — the array is *reachable*; a forced
  cycle re-marks it live.
## go-L4-02-gc-scheduler-q12
```yaml
id: go-L4-02-gc-scheduler-q12
skill: go
level: L4
lesson: go-L4-02-gc-scheduler
format: mcq
difficulty: 5
tags: [gc-assists, latency, pacing]
source: https://go.dev/doc/gc-guide
last-verified: 2026-09-26
status: verified
```

### Stem

During GC cycles, p99 latency of an allocation-heavy service degrades —
but the flame graph shows request goroutines themselves doing GC mark
work. What mechanism is that?

### Options

- A) Sweep debt from the *previous* cycle billed to new goroutines
- B) A profiler artifact — GC samples get misattributed to whatever
  goroutine is running
- C) The write barrier, which scans the whole heap on every pointer
  store during marking
- D) Mark assists: when allocation outpaces the pacer's plan, allocating
  goroutines are drafted to do marking proportional to their allocation
### Answer

D

### Why

The GC guide describes assists as the pacer's back-pressure valve: if
the heap is on track to blow past the goal before marking finishes,
goroutines that allocate must pay a marking tax proportional to what
they allocate. It converts "GC is behind" into latency on the
allocating request paths — and it's why *reducing allocation rate* (or
raising GOGC/GOMEMLIMIT headroom) fixes tail latency where adding CPU
often doesn't.

### Why not

- A) Sweeping is also billed incrementally to allocation, but it's
  cheap span accounting; heavy in-request *mark* work is the assist
  signature.
- B) Assist frames are genuinely on the goroutine's stack —
  `runtime.gcAssistAlloc` in a request's profile is real work, not
  attribution error.
- C) The write barrier is a small per-pointer-write hook, never a heap
  scan.
