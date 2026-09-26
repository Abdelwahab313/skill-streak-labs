---
lesson: go-L4-01-memory-model
title: Go memory model
skill: go
track: internals-performance
level: L4
status: verified
version-pin: "Go 1.23+"
question-count: 12
updated: 2026-09-26
---

## go-L4-01-memory-model-q01
```yaml
id: go-L4-01-memory-model-q01
skill: go
level: L4
lesson: go-L4-01-memory-model
format: mcq
difficulty: 4
tags: [happens-before, data-races]
source: https://go.dev/ref/mem
last-verified: 2026-09-26
status: verified
```

### Stem

Goroutine A writes a variable; goroutine B reads it with no
synchronization between the two operations. What does the Go memory model
guarantee about what B observes?

### Options

- A) B sees writes in the order A performed them, possibly late
- B) B sees the old value until the next GC safepoint publishes the
  write: the runtime batches cross-goroutine visibility at
  safepoints, so the staleness window is bounded by the current GC
  cycle and closes at the next stop-the-world
- C) Nothing useful — without a happens-before edge, B may see the old
  value, the new value, or (for multiword values) a corrupted mix
- D) B sees the new value after a bounded propagation delay
### Answer

C

### Why

The memory model only constrains executions through happens-before edges
built from synchronization (channel operations, sync primitives,
atomics). An unsynchronized concurrent read/write pair is a data race;
racy programs get no sequential-consistency guarantee, and races on
multiword values like interfaces, strings and slices can corrupt the
value outright.

### Why not

- A) Per-location ordering without synchronization is exactly what
  compilers and CPUs are allowed to break (reordering, caching in
  registers).
- B) GC safepoints are unrelated to memory visibility semantics.
- D) No propagation-delay bound exists anywhere in the model.
## go-L4-01-memory-model-q02
```yaml
id: go-L4-01-memory-model-q02
skill: go
level: L4
lesson: go-L4-01-memory-model
format: predict-output
difficulty: 4
tags: [channel-happens-before, visibility]
source: https://go.dev/ref/mem
last-verified: 2026-09-26
status: verified
```

### Stem

Is this program's output guaranteed, and what is it?

### Code

```go
package main

import "fmt"

var (
	a  string
	ch = make(chan struct{})
)

func setup() {
	a = "hello, world"
	ch <- struct{}{}
}

func main() {
	go setup()
	<-ch
	fmt.Println(a)
}
```

### Answer

Yes — it always prints `hello, world`

### Why

Within `setup`, the write to `a` is sequenced before the channel send;
the memory model guarantees a send on a channel happens before the
corresponding receive completes. Chaining those edges, the write to `a`
happens before the `Println` in `main`, so the read must observe
"hello, world". Remove the channel and the program becomes racy with no
guaranteed output at all.

## go-L4-01-memory-model-q03
```yaml
id: go-L4-01-memory-model-q03
skill: go
level: L4
lesson: go-L4-01-memory-model
format: mcq
difficulty: 5
tags: [buffered-channels, happens-before]
source: https://go.dev/ref/mem
last-verified: 2026-09-26
status: verified
```

### Stem

A buffered channel with capacity `C` is used as a counting semaphore
(send to acquire, receive to release). Which happens-before rule makes
this safe?

### Options

- A) The k-th receive on a channel with capacity C happens before the
  (k+C)-th send from that channel completes
- B) Every send happens before every later send in program order
- C) Buffered channels provide no ordering; only unbuffered ones do,
  because a rendezvous is required to pair sender and receiver in
  time — a buffered send returns before any receiver runs, leaving
  nothing to synchronize with
- D) A send on a buffered channel happens before the send returns
### Answer

A

### Why

That is the memory model's rule for buffered channels: "The kth receive
from a channel with capacity C is synchronized before the completion of the
k+Cth send on that channel." It means the (k+C)-th sender cannot proceed until the k-th
value has been received — with C slots, at most C holders exist at once,
and whatever the releasing goroutine did before its receive is visible
to the sender it unblocks.

### Why not

- B) Sends from different goroutines have no program order between them.
- C) Buffered channels order fewer pairs than unbuffered ones, not zero —
  the semaphore rule is precisely their guarantee.
- D) A send trivially precedes its own return; that orders nothing across
  goroutines.
## go-L4-01-memory-model-q04
```yaml
id: go-L4-01-memory-model-q04
skill: go
level: L4
lesson: go-L4-01-memory-model
format: fill-blank
difficulty: 4
tags: [sync-once, lazy-init]
source: https://pkg.go.dev/sync#Once
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so `conf` is initialized exactly once, with every caller —
including concurrent ones — guaranteed to see the fully written `conf`
after the call returns.

### Code

```go
var (
	conf *Config
	once sync.Once
)

func getConfig() *Config {
	once.____(func() { conf = load() })
	return conf
}
```

### Answer

`Do`

### Why

`once.Do(f)` guarantees f has *completed* before any `Do` call returns —
the memory model gives a happens-before edge from the completion of f to
every return of `Do`. That edge is the whole point: a hand-rolled boolean
flag gives at most one execution but no visibility guarantee for the
data f wrote.

## go-L4-01-memory-model-q05
```yaml
id: go-L4-01-memory-model-q05
skill: go
level: L4
lesson: go-L4-01-memory-model
format: debug-snippet
difficulty: 4
tags: [busy-wait, compiler-optimizations, data-races]
source: https://go.dev/ref/mem
last-verified: 2026-09-26
status: verified
```

### Stem

This program is not guaranteed to terminate, even after `setup` runs —
and if it does terminate, it may print an empty string. What is the
correct fix?

### Code

```go
var done bool
var msg string

func setup() {
	msg = "ready"
	done = true
}

func main() {
	go setup()
	for !done {
	}
	fmt.Println(msg)
}
```

### Options

- A) Add `runtime.Gosched()` inside the spin loop so the scheduler can
  run `setup`: the yield forces the runtime to re-read `done` from
  memory on each pass, and once `setup` completes the loop observes
  the flag and exits with `msg` in place
- B) Replace the flag with a synchronizing primitive — e.g. a channel the
  main goroutine receives from, or `done` as an `atomic.Bool`
- C) Move `done = true` above the `msg` assignment
- D) Declare `done` as `volatile bool`
### Answer

B

### Why

This is the memory model's own broken example: without a happens-before
edge, the compiler may observe that `main` never writes `done` and hoist
the load out of the loop (spinning forever), and even an observed
`done == true` would not order the write to `msg` before the read. A
channel receive or an atomic store/load pair creates the edge that fixes
both problems at once.

### Why not

- A) `Gosched` may get `setup` scheduled, but yields create no
  happens-before edge — the loop can still read a stale `done` and `msg`
  visibility is still unordered.
- C) Reordering the writes makes the race window worse — `done` could be
  observed before `msg` is written even on friendly hardware.
- D) Go has no `volatile`; the model deliberately routes this need to
  channels, sync, and sync/atomic.
## go-L4-01-memory-model-q06
```yaml
id: go-L4-01-memory-model-q06
skill: go
level: L4
lesson: go-L4-01-memory-model
format: what-breaks
difficulty: 5
tags: [double-checked-locking, visibility]
source: https://go.dev/ref/mem
last-verified: 2026-09-26
status: verified
```

### Stem

A cache implements lazy initialization with double-checked locking: an
unsynchronized read of a `ready bool`, and only on `false` does it take
the mutex, initialize `value`, and set `ready = true` under the lock.
What breaks?

### Scenario

Fast path: `if ready { return value }` with no lock, no atomics. The
slow path is fully mutex-protected.

### Options

- A) The mutex deadlocks when two goroutines hit the slow path at once
- B) A goroutine on the fast path can observe `ready == true` yet read a
  stale or partially visible `value` — observing one write does not
  order the others
- C) Nothing — the mutex on the write side is enough to publish both
  writes together: releasing the lock flushes them as one unit, so
  any goroutine that later sees `ready == true` necessarily sees the
  fully initialized `value` as well
- D) It works on amd64 but only fails on ARM, so CI never catches it
### Answer

B

### Why

The memory model warns about exactly this shape (its `twoprint` example):
the unsynchronized fast-path read races with the writes, and "there is no
guarantee that, in doprint, observing the write to done implies observing
the write to a" — there is no happens-before edge into the lock-free
reader. The fix is to
make the flag atomic (`atomic.Bool` store after the value write, load on
the fast path) or use `sync.Once`, which is this pattern done right.

### Why not

- A) Two slow-path goroutines serialize correctly; the broken party is
  the lock-free reader.
- C) Mutex edges connect *unlock to later lock*; a reader that never
  locks receives no edge from anyone.
- D) Races are illegal on every architecture — the compiler may break
  this on amd64 too (hoisting, reordering). Weak hardware just catches
  it more often.
## go-L4-01-memory-model-q07
```yaml
id: go-L4-01-memory-model-q07
skill: go
level: L4
lesson: go-L4-01-memory-model
format: predict-output
difficulty: 4
tags: [waitgroup, mutex, happens-before]
source: https://pkg.go.dev/sync#WaitGroup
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
)

func main() {
	var mu sync.Mutex
	var wg sync.WaitGroup
	n := 0
	for i := 0; i < 1000; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			mu.Lock()
			n++
			mu.Unlock()
		}()
	}
	wg.Wait()
	fmt.Println(n)
}
```

### Answer

Yes — it always prints `1000`

### Why

Two guarantees combine: the mutex serializes the increments (each
`Unlock` happens before the next `Lock` returns, so no update is lost),
and `wg.Wait` returns only after all `Done` calls, ordering every
increment before the final read. Drop the mutex and the count becomes
racy (typically < 1000); drop the Wait and the read races with the
increments.

## go-L4-01-memory-model-q08
```yaml
id: go-L4-01-memory-model-q08
skill: go
level: L4
lesson: go-L4-01-memory-model
format: fill-blank
difficulty: 4
tags: [sync-atomic, sequential-consistency]
source: https://go.dev/ref/mem
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so setting the shutdown flag is race-free and any
goroutine that subsequently observes `true` also observes all writes the
closer made before setting it.

### Code

```go
var shuttingDown atomic.Bool

func beginShutdown() {
	drainQueues()
	shuttingDown.____(true)
}
```

### Answer

`Store`

### Why

The memory model defines sync/atomic operations as behaving like
sequentially consistent operations (C++'s seq_cst): if the effect of an
atomic `Store` is observed by an atomic `Load`, the store happens before
that load — so everything sequenced before the store, like
`drainQueues`, is visible after it. A plain `bool` assignment would be a
data race carrying no such edge.

## go-L4-01-memory-model-q09
```yaml
id: go-L4-01-memory-model-q09
skill: go
level: L4
lesson: go-L4-01-memory-model
format: mcq
difficulty: 4
tags: [mutex, happens-before]
source: https://go.dev/ref/mem
last-verified: 2026-09-26
status: verified
```

### Stem

Goroutine A updates a struct under `mu.Lock()` / `mu.Unlock()`. Goroutine
B later locks the same mutex and reads the struct. Which memory-model
rule makes A's writes visible to B?

### Options

- A) `Lock` issues a full memory barrier that flushes all CPU caches
- B) Writes become visible when A's goroutine is next descheduled
- C) The runtime copies mutex-protected memory into the acquiring
  goroutine's stack
- D) For calls n < m, the n-th `Unlock` happens before the m-th `Lock`
  returns
### Answer

D

### Why

The model states the mutex rule as an ordering of Unlock/Lock call
pairs: A's writes are sequenced before its Unlock, that Unlock happens
before B's Lock returns, and B's reads are sequenced after — a chain,
not a hardware claim. This phrasing matters because it only helps
goroutines that actually acquire the lock; lock-free readers get
nothing.

### Why not

- A) Barriers are an implementation technique; the model never promises
  cache flushes, and "flush everything" is not how modern coherency
  works anyway.
- B) Scheduling events are not synchronization points in the model.
- C) No copying mechanism exists; goroutines share the same memory.
## go-L4-01-memory-model-q10
```yaml
id: go-L4-01-memory-model-q10
skill: go
level: L4
lesson: go-L4-01-memory-model
format: mcq
difficulty: 5
tags: [interface-values, torn-writes, data-races]
source: https://go.dev/ref/mem
last-verified: 2026-09-26
status: verified
```

### Stem

Two goroutines assign different concrete types to the same shared
`interface{}` variable while a third reads it, all unsynchronized. Beyond
"stale data", what specifically can the reader observe?

### Options

- A) A nil interface, which the runtime substitutes when it detects the
  race
- B) A deterministic merge: the later write's type with the later
  write's value
- C) A torn value — the type word of one write paired with the data word
  of the other, which can crash the program (arbitrary memory
  interpretation)
- D) Only one of the two complete values; interface assignment is
  atomic in the runtime — the compiler emits a single 16-byte store
  for the (type, data) pair on 64-bit targets, so the reader always
  sees a matched pair from one writer or the other
### Answer

C

### Why

Interface values are two words (type, data), and the memory model warns
that races on multiword values — interfaces, strings, slices, maps —
can yield values corrupted from inconsistent halves of different writes.
A mismatched type/data pair means subsequent method calls interpret
memory as the wrong type: this is how a "mere" race escalates to memory
unsafety in Go.

### Why not

- A) There is no race-detection-and-nil-out mechanism at runtime
  (the race detector is a build-time instrumentation tool that reports,
  not repairs).
- B) "Later" is undefined without happens-before, and word-level tearing
  breaks even that hypothetical.
- D) The runtime does not make ordinary interface assignment atomic;
  that's what `atomic.Value`/`atomic.Pointer[T]` exist for.
## go-L4-01-memory-model-q11
```yaml
id: go-L4-01-memory-model-q11
skill: go
level: L4
lesson: go-L4-01-memory-model
format: debug-snippet
difficulty: 4
tags: [waitgroup, add-race]
source: https://pkg.go.dev/sync#WaitGroup.Add
last-verified: 2026-09-26
status: verified
```

### Stem

This fan-out sometimes exits before any worker runs, and under load
panics with `sync: WaitGroup misuse: Add called concurrently with Wait`.
What is the fix?

### Code

```go
var wg sync.WaitGroup
for _, job := range jobs {
	go func() {
		wg.Add(1)
		defer wg.Done()
		process(job)
	}()
}
wg.Wait()
```

### Options

- A) Call `wg.Add(1)` in the loop *before* the `go` statement, leaving
  only `Done` inside the goroutine
- B) Replace `wg.Add(1)` with `wg.Add(len(jobs))` inside each goroutine
- C) Buffer the goroutines through a channel so they start in order
- D) Add a `time.Sleep` before `wg.Wait()` so workers can register
### Answer

A

### Why

`Wait` can find the counter at zero and return before any spawned
goroutine has executed its `Add` — the WaitGroup docs require calls that
increment the counter to happen before the `Wait`. Moving `Add` to the
spawning goroutine sequences it before `Wait` in program order, closing
the window; `wg.Add(len(jobs))` once before the loop is the equivalent
bulk form.

### Why not

- B) Same race, now also over-counting by len(jobs) per goroutine —
  `Wait` would hang if it didn't panic first.
- C) Start *order* was never the problem; registration-vs-Wait ordering
  is.
- D) Sleeping shrinks the window without creating any ordering; it is
  the canonical flaky-test generator.
## go-L4-01-memory-model-q12
```yaml
id: go-L4-01-memory-model-q12
skill: go
level: L4
lesson: go-L4-01-memory-model
format: mcq
difficulty: 4
tags: [drf-sc, design-philosophy]
source: https://go.dev/ref/mem
last-verified: 2026-09-26
status: verified
```

### Stem

For programs that contain no data races, what does the Go memory model
promise about their behavior?

### Options

- A) Each goroutine's effects become visible within one scheduler quantum
- B) They behave identically to their single-threaded elimination
- C) They run deterministically, producing the same output every run
- D) They behave as if sequentially consistent — as some interleaving of
  each goroutine's operations in order
### Answer

D

### Why

Go adopts DRF-SC ("data-race-free programs execute in a sequentially
consistent manner"): if all cross-goroutine access is properly synchronized,
you may reason about the program as a simple interleaving, never about
compiler or CPU reordering. This is also why the document opens with
"If you must read the rest of this document to understand the behavior
of your program, you are being too clever" — synchronize, and the hard
part disappears.

### Why not

- A) No time bound exists; visibility is edge-based, not time-based.
- B) Concurrent programs have many valid interleavings; SC doesn't
  collapse them to one.
- C) Interleaving choice is still nondeterministic — select order,
  scheduling, map iteration; SC constrains *memory visibility*, not
  scheduling.
