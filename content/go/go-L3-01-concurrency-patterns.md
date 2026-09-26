---
lesson: go-L3-01-concurrency-patterns
title: Concurrency patterns
skill: go
track: concurrency
level: L3
status: verified
version-pin: "Go 1.23+"
question-count: 12
updated: 2026-09-26
---

## go-L3-01-concurrency-patterns-q01
```yaml
id: go-L3-01-concurrency-patterns-q01
format: mcq
difficulty: 3
tags: [goroutine-leak, pipelines, channels]
source: https://go.dev/blog/pipelines
last-verified: 2026-09-26
status: verified
```

### Stem

A pipeline stage sends results on an unbuffered channel. The downstream
consumer returns early after reading only the first value. What happens to the
stage's goroutine?

### Options

- A) The runtime detects it is unreachable and garbage-collects it
- B) It blocks on the send forever and is never reclaimed
- C) The send fails with a runtime panic
- D) The send returns the zero value and the goroutine exits
### Answer

B

### Why

A send on an unbuffered channel blocks until a receiver is ready. With the
consumer gone, no receive ever happens, so the goroutine blocks indefinitely —
a leak. Goroutines are not garbage collected; they must exit on their own,
which is why pipeline stages need an explicit cancellation path (a done
channel or context).

### Why not

- A) Applies the GC mental model to goroutines; the runtime never collects a
  live (blocked) goroutine, even if nothing will ever unblock it.
- C) Confuses this with sending on a *closed* channel, which does panic.
- D) Confuses send semantics with *receive* from a closed channel, which
  yields the zero value.
## go-L3-01-concurrency-patterns-q02
```yaml
id: go-L3-01-concurrency-patterns-q02
format: debug-snippet
difficulty: 4
tags: [fan-in, waitgroup, deadlock]
source: https://go.dev/blog/pipelines
last-verified: 2026-09-26
status: verified
```

### Stem

This fan-in `merge` deadlocks when the inputs carry more values than the
consumer immediately drains. What is the bug?

### Code

```go
func merge(cs ...<-chan int) <-chan int {
	out := make(chan int)
	var wg sync.WaitGroup
	for _, c := range cs {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for v := range c {
				out <- v
			}
		}()
	}
	wg.Wait()
	close(out)
	return out
}
```

### Options

- A) `wg.Add(1)` must be called inside the goroutine, before `defer wg.Done()`
- B) The goroutines capture the loop variable `c`, so all of them read from
  the last channel while the earlier inputs are never drained — every
  closure shares the one `c`, the loop finishes before the goroutines get
  scheduled, and each forwarder ends up ranging over whichever channel
  `c` held last
- C) `close(out)` panics because the forwarding goroutines are still sending
- D) `wg.Wait()` and `close(out)` run synchronously, so `merge` never returns
  until all forwarding goroutines finish — but they block sending to `out`,
  which has no receiver yet
### Answer

D

### Why

The caller only starts receiving from `out` after `merge` returns, but `merge`
blocks in `wg.Wait()` until the forwarders finish — and the forwarders block
sending on the unreceived `out`. Circular wait, deadlock. The fix from the
pipelines pattern: move `wg.Wait(); close(out)` into its own goroutine so
`merge` returns `out` immediately.

### Why not

- A) Backwards: `Add` must happen before the goroutine starts, otherwise
  `Wait` can pass before the goroutine registers itself.
- B) That was the pre-Go 1.22 loop-variable trap; since Go 1.22 each
  iteration has its own `c`, and here `c` is used correctly anyway.
- C) Close-while-sending *would* panic on the send only after close — but
  execution never reaches `close(out)`; it is stuck in `wg.Wait()`.
## go-L3-01-concurrency-patterns-q03
```yaml
id: go-L3-01-concurrency-patterns-q03
format: predict-output
difficulty: 3
tags: [select, non-blocking, channels]
source: https://go.dev/ref/spec#Select_statements
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```go
package main

import "fmt"

func main() {
	ch := make(chan int)
	select {
	case v := <-ch:
		fmt.Println("got", v)
	default:
		fmt.Println("no message")
	}
	fmt.Println("end")
}
```

### Options

- A) `got 0` then `end`
- B) `end` only
- C) It deadlocks: `all goroutines are asleep`
- D) `no message` then `end`
### Answer

D

### Why

A `select` with a `default` case is non-blocking: if no communication case can
proceed immediately, the default runs. `ch` is unbuffered with no sender, so
the receive cannot proceed and `default` fires. This is the standard
poll/try-receive pattern.

### Why not

- A) A zero value comes from receiving on a *closed* channel, not from a
  channel with no sender.
- B) `select` always executes one of its arms; it never silently skips.
- C) Would be true for a bare `<-ch` or a `select` *without* `default` — the
  default clause is exactly what prevents blocking.
## go-L3-01-concurrency-patterns-q04
```yaml
id: go-L3-01-concurrency-patterns-q04
format: mcq
difficulty: 3
tags: [channel-ownership, close, pipelines]
source: https://go.dev/blog/pipelines
last-verified: 2026-09-26
status: verified
```

### Stem

In a multi-stage pipeline, which goroutine should close a data channel?

### Options

- A) The stage that sends on the channel, once all its sends are done
- B) The `main` goroutine, after all stages return
- C) The stage that receives from the channel, once it has read everything
- D) Whichever stage finishes first, guarded by `sync.Once`
### Answer

A

### Why

The pipeline convention is sender-owns-close: a stage closes its outbound
channel when all its send operations are done. Receivers then observe
termination via `range` or the `, ok` form. A receiver closing would race with
in-flight sends — sending on a closed channel panics.

### Why not

- B) `main` cannot know when senders are done without duplicating the
  synchronization the sending stage already has.
- C) Receiver-close is the classic panic factory: any sender still running
  panics with "send on closed channel".
- D) `sync.Once` prevents the double-close panic but not the
  send-after-close panic; it treats the symptom, not the ownership problem.
## go-L3-01-concurrency-patterns-q05
```yaml
id: go-L3-01-concurrency-patterns-q05
format: what-breaks
difficulty: 4
tags: [semaphore, backpressure, bounded-concurrency]
source: https://go.dev/blog/pipelines
last-verified: 2026-09-26
status: verified
```

### Stem

A service bounds concurrent uploads with a buffered-channel semaphore.

### Scenario

The acquire is moved *inside* the spawned goroutine:

```go
sem := make(chan struct{}, 10)
for _, job := range jobs {
	go func() {
		sem <- struct{}{}        // was: acquired before `go`
		defer func() { <-sem }()
		upload(job)
	}()
}
```

Under a burst of 100k jobs, what breaks?

### Options

- A) The semaphore channel overflows and panics once 10 tokens are held
- B) 100k goroutines are created immediately; concurrency of `upload` is
  still 10, but memory for goroutine stacks spikes unboundedly
- C) More than 10 uploads run concurrently because the semaphore no longer
  applies
- D) Nothing changes; acquire placement inside or outside the goroutine is
  equivalent
### Answer

B

### Why

The semaphore still caps *running* uploads at 10 — each goroutine blocks on
`sem <-` until a token frees. But the loop no longer applies backpressure: it
spawns one goroutine per job instantly, so a burst allocates 100k goroutine
stacks (~2 KiB minimum each, before growth) that sit blocked. Acquiring
before `go` makes the loop itself block, bounding both concurrency and
outstanding goroutines.

### Why not

- A) A full buffered channel blocks senders; channels never panic on
  "overflow".
- C) The token protocol is intact — sends on a full `sem` still block — so
  `upload` concurrency stays at 10.
- D) Placement decides *who* blocks: the spawning loop (backpressure) versus
  a fresh goroutine per job (unbounded queueing).
## go-L3-01-concurrency-patterns-q06
```yaml
id: go-L3-01-concurrency-patterns-q06
format: predict-output
difficulty: 4
tags: [done-channel, select, cancellation]
source: https://go.dev/blog/pipelines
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
	"time"
)

func main() {
	done := make(chan struct{})
	result := make(chan int)
	go func() {
		select {
		case result <- 42:
			fmt.Println("delivered")
		case <-done:
			fmt.Println("canceled")
		}
	}()
	close(done)
	time.Sleep(100 * time.Millisecond)
	fmt.Println("main done")
}
```

### Options

- A) Either `canceled` or `delivered`, then `main done`
- B) `delivered` then `main done`
- C) `canceled` then `main done`
- D) `main done` only
### Answer

C

### Why

`result` is unbuffered and nothing ever receives from it, so the
`result <- 42` case can never proceed. Once `done` is closed, a receive from
it can always proceed immediately — closing a channel is a broadcast that
reaches any number of waiting receivers. The `select` therefore takes the
`done` arm. This is exactly how the done-channel pattern unblocks would-be
leaked senders.

### Why not

- A) Would hold if `main` also received from `result`; only one case is ever
  runnable here, so there is no nondeterminism.
- B) Requires a receiver on `result`; there is none in the whole program.
- D) The goroutine has 100 ms to run after `close(done)`; the sleep exists
  precisely so its print wins the race in practice — and the select is
  unblocked deterministically.
## go-L3-01-concurrency-patterns-q07
```yaml
id: go-L3-01-concurrency-patterns-q07
format: fill-blank
difficulty: 3
tags: [fan-in, waitgroup, close]
source: https://go.dev/blog/pipelines
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the canonical fan-in closer: the output channel must be closed only
after every forwarding goroutine has finished.

### Code

```go
go func() {
	wg.Wait()
	____
}()
```

### Answer

`close(out)`

Accepted variants: `close(out)` (the channel identifier may differ if the
stem's merge function names it differently — the token is a single `close`
call on the output channel).

### Why

Running `wg.Wait()` followed by `close` in a separate goroutine lets the merge
function return the channel immediately while still guaranteeing close happens
after the last send — closing before all sends finish would panic, and never
closing leaks every downstream `range` loop.

## go-L3-01-concurrency-patterns-q08
```yaml
id: go-L3-01-concurrency-patterns-q08
format: mcq
difficulty: 4
tags: [first-response, buffered-channels, goroutine-leak]
source: https://go.dev/blog/concurrency-timeouts
last-verified: 2026-09-26
status: verified
```

### Stem

You query 3 replicas concurrently and take only the first response; the other
two goroutines will still try to send theirs later. How do you keep those two
goroutines from leaking?

### Options

- A) Use an unbuffered channel; the runtime discards sends with no receiver
- B) Make the results channel buffered with capacity 3 so late sends complete
  and the goroutines exit
- C) Close the results channel as soon as the first response arrives
- D) Call `runtime.Goexit()` in each sender after a timeout
### Answer

B

### Why

With capacity equal to the number of senders, every send succeeds even after
the winner is taken, so all three goroutines run to completion; the two unread
values are eventually garbage-collected with the channel. The "Timing out,
moving on" post's `Query` reaches the same goal with a non-blocking
`select`-send plus a buffer, so that no goroutine "will hang around". (A done
channel plus select is another valid design; among these options only
buffering works.)

### Why not

- A) No such semantics exist: an unbuffered send with no receiver blocks
  forever; nothing is "discarded".
- C) The losers then panic with "send on closed channel" — worse than a leak.
- D) The senders are blocked *in* the send; timeout code after the send never
  runs.
## go-L3-01-concurrency-patterns-q09
```yaml
id: go-L3-01-concurrency-patterns-q09
format: mcq
difficulty: 4
tags: [loop-variables, goroutines, go122]
source: https://go.dev/doc/go1.22
last-verified: 2026-09-26
status: verified
```

### Stem

Under Go 1.22+ semantics, what does this snippet do?

```go
var wg sync.WaitGroup
for i := 0; i < 3; i++ {
	wg.Add(1)
	go func() {
		defer wg.Done()
		fmt.Print(i, " ")
	}()
}
wg.Wait()
```

### Options

- A) Fails the race detector: the goroutines race on `i`
- B) Prints `3 3 3` because all goroutines share one `i`
- C) Does not compile: goroutine closures may not capture loop variables
- D) Prints `0`, `1`, `2` in some interleaved order
### Answer

D

### Why

Since Go 1.22, each `for` loop iteration declares a *new* instance of the
loop variable, so each closure captures its own `i` with values 0, 1, 2.
Scheduling order is unspecified, hence "some order". Before 1.22 all
iterations shared one variable and B described real behavior (a data race
that often printed `3 3 3`) — that is now historical.

### Why not

- A) There is no sharing anymore, so no race; the vet "loopclosure" check was
  retired for 1.22+ code for the same reason.
- B) The pre-1.22 shared-variable behavior; the module's go directive at
  1.22+ changes the semantics.
- C) Capturing loop variables was always legal; only the semantics changed.
## go-L3-01-concurrency-patterns-q10
```yaml
id: go-L3-01-concurrency-patterns-q10
format: order-steps
difficulty: 3
tags: [worker-pool, channels, waitgroup]
source: https://go.dev/doc/effective_go#channels
last-verified: 2026-09-26
status: verified
```

### Stem

Order the steps to run a bounded worker pool that processes all jobs and
exits cleanly.

### Steps

- A) `close(jobs)` to signal no more work
- B) Start N worker goroutines, each `for job := range jobs { ... }`, with
  `wg.Add(N)` before starting
- C) Create the `jobs` channel
- D) Send all jobs into `jobs`
- E) `wg.Wait()` for the workers to drain and exit

### Answer

C, B, D, A, E

### Why

Workers must exist before (or while) jobs are sent so an unbuffered or small
channel doesn't block the producer forever; `close` comes only after the last
send (close-then-send panics), and it is what terminates each worker's
`range`; `Wait` last, so in-flight jobs finish. Sending before starting
workers (C, D, B, ...) deadlocks on an unbuffered channel.

## go-L3-01-concurrency-patterns-q11
```yaml
id: go-L3-01-concurrency-patterns-q11
format: mcq
difficulty: 4
tags: [time-tick, ticker, go123, resource-leak]
source: https://go.dev/doc/go1.23
last-verified: 2026-09-26
status: verified
```

### Stem

As of Go 1.23, what happens to a `time.Ticker` that becomes unreachable
without `Stop` ever being called?

### Options

- A) It becomes eligible for garbage collection immediately
- B) It is collected only after its next tick fires
- C) The runtime stops it but logs a leak warning
- D) It leaks for the lifetime of the process, as before
### Answer

A

### Why

Go 1.23 changed timer/ticker internals: `Timer`s and `Ticker`s that are no
longer referred to by the program become garbage-collectable right away, even
without `Stop`. This retired the long-standing "never use `time.Tick` in a
loop you leave" warning — for programs whose go directive is 1.23+, `Tick`
no longer leaks.

### Why not

- B) Ticks stop mattering once unreachable; collection is not gated on the
  timer firing.
- C) The runtime has no leak-warning facility for timers; it simply collects.
- D) The pre-1.23 behavior, still widely quoted from older docs and reviews —
  exactly the rot this question targets.
## go-L3-01-concurrency-patterns-q12
```yaml
id: go-L3-01-concurrency-patterns-q12
format: predict-output
difficulty: 4
tags: [nil-channel, select, channel-draining]
source: https://go.dev/ref/spec#Receive_operator
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```go
package main

import "fmt"

func main() {
	a := make(chan int, 1)
	a <- 7
	close(a)
	var b chan int // nil
	for a != nil {
		select {
		case v, ok := <-a:
			if !ok {
				a = nil
				continue
			}
			fmt.Println(v)
		case <-b:
			fmt.Println("b")
		}
	}
	fmt.Println("done")
}
```

### Options

- A) `7` then `0` repeatedly, forever
- B) `7`, `b`, then `done`
- C) `7` then `done`
- D) It deadlocks after printing `7`
### Answer

C

### Why

A receive from a nil channel blocks forever, so inside a `select` a nil
channel's case is simply never runnable — the idiomatic way to disable a case.
The loop reads the buffered `7`, then reads the closed-channel signal
(`ok == false`), sets `a = nil`, and the loop condition ends it. Setting a
drained channel to nil is the standard multi-source drain pattern.

### Why not

- A) Receiving zero values forever is what a closed channel gives a bare
  receive loop — the `, ok` check is exactly what prevents it.
- B) `b` is never non-nil; its case can never fire.
- D) Deadlock would need every case blocked *and* the loop still running; the
  `!ok` branch exits the loop before that can happen.
