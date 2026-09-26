---
lesson: go-L3-06-sync-primitives
title: sync primitives
skill: go
track: concurrency
level: L3
status: verified
version-pin: "Go 1.23+"
question-count: 12
updated: 2026-09-26
---

## go-L3-06-sync-primitives-q01
```yaml
id: go-L3-06-sync-primitives-q01
format: debug-snippet
difficulty: 3
tags: [waitgroup, add-before-start, race]
source: https://pkg.go.dev/sync#WaitGroup.Add
last-verified: 2026-09-26
status: verified
```

### Stem

This fan-out intermittently exits before any work is done. What is the bug?

### Code

```go
var wg sync.WaitGroup
for _, t := range tasks {
	go func() {
		wg.Add(1)
		defer wg.Done()
		process(t)
	}()
}
wg.Wait()
```

### Options

- A) `wg.Wait()` must also be called in a goroutine
- B) `wg.Add(1)` runs inside the goroutines, so `wg.Wait()` can observe a
  zero counter and return before any goroutine has registered itself
- C) The closure captures `t` incorrectly, so all goroutines process the last
  task
- D) `defer wg.Done()` runs at goroutine start, immediately canceling the Add
### Answer

B

### Why

The WaitGroup docs require that Add calls with a positive delta "must happen
before a Wait" — meaning before Wait can observe the counter, not inside a
goroutine racing against it. If the scheduler runs `main` straight to
`Wait()` before any goroutine starts, the counter is 0 and Wait returns.
Move `wg.Add(1)` (or `wg.Add(len(tasks))`) before the `go` statement.

### Why not

- A) Wait blocks the current goroutine by design; that is its job.
- C) Since Go 1.22 each iteration has a fresh `t`; and even before, that bug
  caused wrong *data*, not early exit.
- D) `defer` postpones Done to goroutine exit; the ordering bug is between
  Add and Wait, not Add and Done.
## go-L3-06-sync-primitives-q02
```yaml
id: go-L3-06-sync-primitives-q02
format: mcq
difficulty: 3
tags: [mutex, reentrancy, deadlock]
source: https://pkg.go.dev/sync#Mutex
last-verified: 2026-09-26
status: verified
```

### Stem

A method holding `mu.Lock()` calls a helper that also calls `mu.Lock()` on
the same mutex, from the same goroutine. What happens?

### Options

- A) The second Lock spins briefly, then succeeds with a scheduler warning
- B) The second Lock succeeds because the same goroutine already owns it
- C) The goroutine deadlocks: Go's `sync.Mutex` is not reentrant and does not
  track ownership
- D) The second Lock panics with "recursive lock"
### Answer

C

### Why

`sync.Mutex` has no concept of an owning goroutine — the docs say "A locked
Mutex is not associated with a particular goroutine" — so Lock simply blocks
until the mutex is free, and it is not free. The idiom is to split locked/unlocked method variants
(`get` vs `Get`) so lock acquisition happens exactly once per call path.

### Why not

- A) Spinning happens under contention, but the holder can never release —
  the wait is forever.
- B) Reentrancy is Java/C# `synchronized` behavior; importing that mental
  model is exactly how this deadlock gets written.
- D) There is no ownership metadata to detect recursion; it just blocks. (The
  runtime may report "all goroutines are asleep" only if *every* goroutine
  ends up blocked.)
## go-L3-06-sync-primitives-q03
```yaml
id: go-L3-06-sync-primitives-q03
format: predict-output
difficulty: 3
tags: [sync-once, initialization]
source: https://pkg.go.dev/sync#Once
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```go
package main

import (
	"fmt"
	"sync"
)

func main() {
	var once sync.Once
	for i := 0; i < 3; i++ {
		once.Do(func() { fmt.Println("init", i) })
	}
	fmt.Println("done")
}
```

### Options

- A) `init 2` then `done`
- B) `done` only — Do defers f until first concurrent use
- C) `init 0` then `done`
- D) `init 0`, `init 1`, `init 2`, then `done`
### Answer

C

### Why

`once.Do(f)` runs a function only on the first call *for that Once value* —
even though a different closure is passed each iteration; subsequent calls
return without invoking anything (and, under concurrency, block until the
first completes, which is the happens-before guarantee callers rely on).
First call sees `i == 0`.

### Why not

- A) Do does not "keep the latest" — it runs the *first* and ignores the
  rest.
- B) Do executes synchronously on the first call; nothing is deferred.
- D) That is what plain calls would do; Once's entire contract is the
  suppression of calls 2..n.
## go-L3-06-sync-primitives-q04
```yaml
id: go-L3-06-sync-primitives-q04
format: mcq
difficulty: 4
tags: [rwmutex, recursive-rlock, writer-blocking]
source: https://pkg.go.dev/sync#RWMutex
last-verified: 2026-09-26
status: verified
```

### Stem

Goroutine G holds `mu.RLock()` and, in a nested call, takes `mu.RLock()`
again. Meanwhile goroutine W is blocked in `mu.Lock()`. Why can this
deadlock?

### Options

- A) A blocked writer causes subsequent RLock calls to wait, so G's inner
  RLock waits on W, while W waits for G's outer RLock to release
- B) It cannot deadlock; read locks are always granted immediately
- C) Lock and RLock share a wait queue that is strictly FIFO for
  readers only: G's inner RLock is appended behind W's Lock entry,
  and FIFO ordering among the readers means it can never jump the
  queue ahead of the writer
- D) RWMutex counts at most one RLock per goroutine
### Answer

A

### Why

To prevent writer starvation, the docs specify: "If any goroutine calls
RWMutex.Lock while the lock is already held by one or more readers,
concurrent calls to RWMutex.RLock will block until the writer has acquired
(and released) the lock" — pending writers block *new* readers. G's nested RLock queues
behind W; W queues behind G. Circular wait. This is why the docs prohibit
recursive read locking.

### Why not

- B) True only when no writer is waiting — the "usually works, dies under
  load" failure profile that makes this bug expensive.
- C) The mechanism is the writer-pending gate, not reader FIFO ordering.
- D) Multiple RLocks per goroutine are mechanically allowed (it's a counter);
  the hazard is the interleaving with a writer, not a per-goroutine cap.
## go-L3-06-sync-primitives-q05
```yaml
id: go-L3-06-sync-primitives-q05
format: mcq
difficulty: 4
tags: [sync-map, use-cases, map-mutex]
source: https://pkg.go.dev/sync#Map
last-verified: 2026-09-26
status: verified
```

### Stem

For which workload do the sync.Map docs actually recommend it over an
ordinary `map` guarded by a mutex?

### Options

- A) A cache where a key is written once and read many times, or goroutines
  operating on disjoint key sets
- B) Any map accessed by more than one goroutine — the type exists to
  replace the map-plus-mutex pattern wholesale, its internal locking
  beating an external mutex in every concurrent workload
- C) Write-heavy maps with high key churn
- D) Maps needing atomic multi-key transactions
### Answer

A

### Why

The docs carve out exactly two cases: "(1) when the entry for a given key is
only ever written once but read many times, as in caches that only grow, or
(2) when multiple goroutines read, write, and overwrite entries for disjoint
sets of keys." In those, sync.Map's internal read-only fast path avoids the
shared mutex's cache-line contention. Otherwise a typed `map` + `Mutex` is
preferred — with type safety and usually better performance.

### Why not

- B) The common overreach: concurrent access alone argues for a mutex, not
  for sync.Map.
- C) Sustained writes force sync.Map onto its dirty-map slow path with
  amplified copying — its worst case.
- D) Neither structure offers multi-key atomicity; that needs a lock over the
  whole operation regardless.
## go-L3-06-sync-primitives-q06
```yaml
id: go-L3-06-sync-primitives-q06
format: what-breaks
difficulty: 4
tags: [copylocks, mutex-by-value, vet]
source: https://pkg.go.dev/sync#Mutex
last-verified: 2026-09-26
status: verified
```

### Stem

A struct embedding a mutex is passed by value.

### Scenario

```go
type Counter struct {
	mu sync.Mutex
	n  int
}

func (c Counter) Inc() { // value receiver
	c.mu.Lock()
	defer c.mu.Unlock()
	c.n++
}
```

Two goroutines call `Inc()` on the same `Counter` variable. What breaks?

### Options

- A) The copies share lock state, so it works but is slow
- B) The second Lock panics: mutexes may not be copied, and the
  runtime stamps each Mutex with the address where it was first
  locked, so a Lock through a copied struct detects the mismatch and
  aborts with a copylocks panic at the call site
- C) Each call locks a *copy* of the mutex, so there is no mutual exclusion
  at all — `c.n++` races and increments are lost (and mutate the copy anyway)
- D) The compiler rejects value receivers on types containing a Mutex
### Answer

C

### Why

A value receiver copies the whole struct — including the `Mutex`'s internal
state — at every call. Each goroutine locks its private copy (always
unlocked), giving zero exclusion; worse, `c.n++` updates the copy, so the
original never changes. `go vet`'s copylocks check flags this. The fix is a
pointer receiver — "a Mutex must not be copied after first use."

### Why not

- A) Copies are independent by definition of value semantics; nothing is
  shared.
- B) Copying is a silent correctness bug, not a runtime-detected one; only
  vet sees it statically.
- D) It is legal Go; the compiler never enforces vet's copylocks analysis.
## go-L3-06-sync-primitives-q07
```yaml
id: go-L3-06-sync-primitives-q07
format: mcq
difficulty: 4
tags: [sync-pool, gc-eviction, object-reuse]
source: https://pkg.go.dev/sync#Pool
last-verified: 2026-09-26
status: verified
```

### Stem

A service Puts database buffers into a `sync.Pool` to reuse them. What may
the runtime do with those pooled objects?

### Options

- A) Evict only when memory pressure exceeds GOMEMLIMIT
- B) Compact them into a per-P freelist that survives process
  restarts: the pool's shards are written out during shutdown, so a
  warm restart begins with the previous run's buffers already pooled
  and `New` is rarely invoked again
- C) Keep them alive until the pool itself becomes unreachable
- D) Remove any of them at any time without notification — in practice around
  garbage collections — so the pool must never hold the only reference to
  state you cannot recreate
### Answer

D

### Why

The contract is explicit: "Any item stored in the Pool may be removed
automatically at any time without notification." The implementation drops
pool contents across GC cycles (a victim cache gives items roughly two GCs).
Pool is therefore a *cache of interchangeable scratch memory* — correct code
must behave identically if Get always called New. Free lists with lifetime
guarantees need to be built explicitly.

### Why not

- A) Eviction is GC-coupled and unconditional, not gated on the soft memory
  limit.
- B) Per-P sharding is real (that is why Pool scales), but no Go runtime
  structure survives a restart.
- C) That would pin arbitrary memory forever; the pool exists to shed it.
## go-L3-06-sync-primitives-q08
```yaml
id: go-L3-06-sync-primitives-q08
format: predict-output
difficulty: 3
tags: [trylock, mutex]
source: https://pkg.go.dev/sync#Mutex.TryLock
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```go
package main

import (
	"fmt"
	"sync"
)

func main() {
	var mu sync.Mutex
	mu.Lock()
	fmt.Println(mu.TryLock())
	mu.Unlock()
	fmt.Println(mu.TryLock())
}
```

### Options

- A) `false` then `false`
- B) `false` then `true`
- C) `true` then `true`
- D) It deadlocks on the first TryLock
### Answer

B

### Why

`TryLock` attempts the acquisition and reports success without blocking:
held mutex → `false`; free mutex → `true` (and the mutex is now held —
note the program ends without unlocking, which is fine at exit). The docs
pointedly add that good designs rarely need TryLock; its main legitimate use
is opportunistic work-skipping, not lock-ordering workarounds.

### Why not

- A) After `Unlock` the mutex is free; nothing prevents the second
  acquisition.
- C) The first call runs while `main` itself holds the lock; ownership is not
  tracked, so even the same goroutine gets `false`.
- D) Not blocking is TryLock's entire reason to exist.
## go-L3-06-sync-primitives-q09
```yaml
id: go-L3-06-sync-primitives-q09
format: fill-blank
difficulty: 4
tags: [once-value, lazy-initialization]
source: https://pkg.go.dev/sync#OnceValue
last-verified: 2026-09-26
status: verified
```

### Stem

Replace the hand-rolled `sync.Once` + package variable with the Go 1.21
helper: `loadConfig` must run at most once, on first use, and every caller
gets its result. Complete the line:

### Code

```go
var getConfig = sync.____(loadConfig)

// callers: cfg := getConfig()
```

### Answer

`OnceValue`

Accepted variants: `OnceValue` (for `loadConfig func() *Config`);
`OnceValues` is the two-result variant (e.g. `func() (*Config, error)`).

### Why

`sync.OnceValue(f)` returns a function that invokes `f` once and caches the
single return value for all subsequent calls, collapsing the
Once-plus-global-plus-getter boilerplate into one declaration. If `f` panics,
the returned function panics with the same value on every call — a poisoned
initialization stays failed rather than retrying inconsistently.

## go-L3-06-sync-primitives-q10
```yaml
id: go-L3-06-sync-primitives-q10
format: debug-snippet
difficulty: 4
tags: [rwmutex, read-lock-write, concurrent-map-write]
source: https://pkg.go.dev/sync#RWMutex.RLock
last-verified: 2026-09-26
status: verified
```

### Stem

This "guarded" cache crashes under load with
`fatal error: concurrent map writes`. Why does the lock not protect it?

### Code

```go
var (
	mu    sync.RWMutex
	cache = map[string]string{}
)

func lookup(key string) string {
	mu.RLock()
	defer mu.RUnlock()
	v, ok := cache[key]
	if !ok {
		v = compute(key)
		cache[key] = v // ← crash
	}
	return v
}
```

### Options

- A) The map must be created with `make` and a size hint to be lock-safe
- B) Map writes require `sync.Map`; an RWMutex cannot protect a
  built-in map because the runtime's concurrent-write detector does
  not know about user-level locks and trips on any guarded write too
- C) `defer mu.RUnlock()` releases the lock before the write executes
- D) `RLock` admits many goroutines simultaneously, so two of them can write
  the map at once — a write requires the exclusive `Lock`
### Answer

D

### Why

A read lock guarantees only that no *writer* holds the mutex — any number of
readers proceed concurrently, and this code performs a write on the reader
path. Two concurrent misses both reach `cache[key] = v`, and the runtime's
concurrent-write detector kills the process (unrecoverably — it is a fatal
throw, not a panic). Fix: upgrade the path — release RLock, take `Lock`,
re-check the key, then write.

### Why not

- A) Allocation style has no bearing on concurrent-access safety.
- B) RWMutex protects maps fine when writes actually hold the write lock;
  sync.Map is an alternative, not a requirement.
- C) `defer` runs at function return, safely after the write; ordering is not
  the issue.
## go-L3-06-sync-primitives-q11
```yaml
id: go-L3-06-sync-primitives-q11
format: predict-output
difficulty: 4
tags: [atomic-value, type-consistency, panic]
source: https://pkg.go.dev/sync/atomic#Value
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program do?

### Code

```go
package main

import (
	"fmt"
	"sync/atomic"
)

func main() {
	var v atomic.Value
	v.Store("hello")
	fmt.Println(v.Load())
	v.Store(42)
	fmt.Println(v.Load())
}
```

### Options

- A) Prints `hello` then `42`
- B) Prints `hello` then `hello` — mismatched stores are ignored
- C) Fails to compile: atomic.Value is generic and needs a type argument
- D) Prints `hello`, then panics: `sync/atomic: store of inconsistently typed
  value into Value`
### Answer

D

### Why

`atomic.Value` requires every `Store` to use the same concrete type as the
first; storing `int` after `string` panics. The lock-free implementation
relies on the type word being written once. For typed atomics, Go 1.19+
provides `atomic.Int64`, `atomic.Pointer[T]`, etc., which make this class of
bug unrepresentable — the modern default.

### Why not

- A) Would require per-store type tracking that the fast path deliberately
  omits.
- B) Stores never fail silently; the API contract is enforced by panic.
- C) `atomic.Value` predates generics and takes `any`; `atomic.Pointer[T]` is
  the generic one.
## go-L3-06-sync-primitives-q12
```yaml
id: go-L3-06-sync-primitives-q12
format: mcq
difficulty: 3
tags: [waitgroup, negative-counter, panic]
source: https://pkg.go.dev/sync#WaitGroup
last-verified: 2026-09-26
status: verified
```

### Stem

Due to a retry path, a goroutine calls `wg.Done()` twice for a single
`wg.Add(1)`. What happens on the second call?

### Options

- A) The counter clamps at zero and `Wait` returns normally
- B) Panic: `sync: negative WaitGroup counter`
- C) Nothing — extra Done calls are idempotent
- D) `Wait` blocks forever to signal the imbalance
### Answer

B

### Why

The counter must never go negative; Done is `Add(-1)`, and Add panics the
moment the counter would drop below zero. Loud, immediate failure is the
design choice: a silently wrong counter would instead let `Wait` return
while work is still running — a corruption far harder to debug than a panic
with a stack trace pointing at the guilty Done.

### Why not

- A) Clamping would mask double-completion bugs and un-balance future reuse
  of the WaitGroup.
- C) Idempotent completion would require tracking which task each Done
  belongs to; a bare counter cannot.
- D) Blocked-forever is the symptom of the *opposite* imbalance (missing
  Done).
