---
lesson: go-L2-05-channels-basics
title: Channels basics
skill: go
track: concurrency
level: L2
status: verified
version-pin: "Go 1.23+"
question-count: 12
updated: 2026-09-26
---

## go-L2-05-channels-basics-q01
```yaml
id: go-L2-05-channels-basics-q01
skill: go
level: L2
lesson: go-L2-05-channels-basics
format: mcq
difficulty: 2
tags: [unbuffered-channels, blocking]
source: https://go.dev/ref/spec#Send_statements
last-verified: 2026-09-26
status: verified
```

### Stem

A goroutine sends on an unbuffered channel. When does the send statement
complete?

### Options

- A) Immediately — the value is queued inside the channel
- B) At the next garbage-collection cycle
- C) When a receiver is ready and takes the value
- D) When the runtime's internal buffer flushes
### Answer

C

### Why

The spec says a send on an unbuffered channel proceeds only when a receiver
is ready: sender and receiver rendezvous, which is what makes an unbuffered
send a synchronization point, not just a data transfer.

### Why not

- A) That describes a *buffered* channel with free capacity.
- B) GC has nothing to do with channel operations — a confusion with
  finalizer timing.
- D) There is no hidden buffer; capacity zero means zero slots.
## go-L2-05-channels-basics-q02
```yaml
id: go-L2-05-channels-basics-q02
skill: go
level: L2
lesson: go-L2-05-channels-basics
format: predict-output
difficulty: 2
tags: [buffered-channels, len-cap]
source: https://go.dev/ref/spec#Length_and_capacity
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
	ch := make(chan int, 3)
	ch <- 1
	ch <- 2
	fmt.Println(len(ch), cap(ch))
}
```

### Answer

`2 3`

### Why

For a channel, `len` is the number of elements currently queued in the
buffer and `cap` is the buffer size it was made with. Two sends into a
three-slot buffer succeed without blocking, leaving `len(ch) == 2`.

## go-L2-05-channels-basics-q03
```yaml
id: go-L2-05-channels-basics-q03
skill: go
level: L2
lesson: go-L2-05-channels-basics
format: predict-output
difficulty: 3
tags: [closed-channels, comma-ok, zero-values]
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
	ch := make(chan int, 1)
	ch <- 7
	close(ch)
	a := <-ch
	b, ok := <-ch
	fmt.Println(a, b, ok)
}
```

### Answer

`7 0 false`

### Why

Closing a channel does not discard buffered values: the first receive drains
the queued 7. Once the buffer is empty, receives on a closed channel succeed
immediately with the element type's zero value, and the comma-ok form
reports `false` to distinguish "closed and drained" from a real zero.

## go-L2-05-channels-basics-q04
```yaml
id: go-L2-05-channels-basics-q04
skill: go
level: L2
lesson: go-L2-05-channels-basics
format: mcq
difficulty: 2
tags: [closed-channels, runtime-panics]
source: https://go.dev/ref/spec#Send_statements
last-verified: 2026-09-26
status: verified
```

### Stem

What happens when a goroutine sends on a channel that has already been
closed?

### Options

- A) The channel reopens and accepts the value
- B) The value is silently dropped
- C) The send blocks forever
- D) A run-time panic: send on closed channel
### Answer

D

### Why

The spec is explicit: a send on a closed channel proceeds by causing a
run-time panic. This is why the convention is that only the *sender* closes
a channel — receivers cannot know whether more sends are coming.

### Why not

- A) `close` is one-way; closing an already-closed channel also panics.
- B) Silent dropping would hide bugs; Go chose to fail loudly.
- C) Blocking forever is the behavior of a *nil* channel, not a closed one.
## go-L2-05-channels-basics-q05
```yaml
id: go-L2-05-channels-basics-q05
skill: go
level: L2
lesson: go-L2-05-channels-basics
format: debug-snippet
difficulty: 3
tags: [deadlock, unbuffered-channels]
source: https://go.dev/tour/concurrency/2
last-verified: 2026-09-26
status: verified
```

### Stem

This program dies with `fatal error: all goroutines are asleep - deadlock!`.
What is the fix?

### Code

```go
package main

import "fmt"

func main() {
	ch := make(chan int)
	ch <- 42
	fmt.Println(<-ch)
}
```

### Options

- A) Call `close(ch)` before sending so the channel is fully
  initialized: `make` only allocates the structure, and the close is
  what marks it ready for its first send-receive pair
- B) Move the send into its own goroutine: `go func() { ch <- 42 }()` — the
  unbuffered send needs a concurrent receiver
- C) Receive before sending: swap the two statements
- D) Declare the channel with `var ch chan int` instead of `make`
### Answer

B

### Why

`main` blocks on the unbuffered send and never reaches the receive on the
next line — with a single goroutine, sender and receiver can never
rendezvous. Running the send (or the receive) in another goroutine breaks
the self-wait; giving the channel a buffer (`make(chan int, 1)`) would too.

### Why not

- A) `make` already initialized it; closing before sending makes the send
  panic instead.
- C) The receive would then block first, deadlocking one line earlier.
- D) A `var`-declared channel is nil; sends on nil channels block forever —
  strictly worse.
## go-L2-05-channels-basics-q06
```yaml
id: go-L2-05-channels-basics-q06
skill: go
level: L2
lesson: go-L2-05-channels-basics
format: predict-output
difficulty: 2
tags: [range-channels, closed-channels]
source: https://go.dev/ref/spec#For_range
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
	ch := make(chan string, 2)
	ch <- "a"
	ch <- "b"
	close(ch)
	for s := range ch {
		fmt.Print(s)
	}
	fmt.Println()
}
```

### Answer

`ab`

### Why

`range` over a channel receives values until the channel is closed *and*
drained, then the loop ends normally. The two buffered values survive the
close, so the loop sees both and exits — no deadlock, no zero-value
iteration.

## go-L2-05-channels-basics-q07
```yaml
id: go-L2-05-channels-basics-q07
skill: go
level: L2
lesson: go-L2-05-channels-basics
format: mcq
difficulty: 3
tags: [nil-channels, blocking]
source: https://go.dev/ref/spec#Receive_operator
last-verified: 2026-09-26
status: verified
```

### Stem

What does receiving from a nil channel do?

### Options

- A) Panics immediately
- B) Returns the element type's zero value
- C) Blocks forever
- D) Fails to compile
### Answer

C

### Why

Per the spec, receiving from (and sending on) a nil channel blocks forever —
there is no peer that could ever complete the rendezvous. In a `select`,
this is actually useful: setting a channel variable to nil disables its
case.

### Why not

- A) Panic is the behavior of *close(nil)* and of sends on *closed*
  channels — adjacent rules, different triggers.
- B) Zero value with `ok == false` is what a receive from a *closed* channel
  returns.
- D) A nil channel is a valid value of any channel type; the compiler cannot
  reject it.
## go-L2-05-channels-basics-q08
```yaml
id: go-L2-05-channels-basics-q08
skill: go
level: L2
lesson: go-L2-05-channels-basics
format: fill-blank
difficulty: 2
tags: [channel-direction, function-signatures]
source: https://go.dev/ref/spec#Channel_types
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so `producer` can only *send* on the channel — receiving from
`ch` inside the function must be a compile error.

### Code

```go
func producer(ch ____ int) {
	for i := 0; i < 5; i++ {
		ch <- i
	}
	close(ch)
}
```

### Answer

`chan<-`

### Why

`chan<- int` is a send-only channel type: the arrow points *into* the
channel. A bidirectional `chan int` argument converts implicitly at the call
site, and the restriction is enforced at compile time inside the function.
(`<-chan int` is the receive-only mirror — and close on a receive-only
channel is also a compile error.)

## go-L2-05-channels-basics-q09
```yaml
id: go-L2-05-channels-basics-q09
skill: go
level: L2
lesson: go-L2-05-channels-basics
format: predict-output
difficulty: 2
tags: [select, default-case, non-blocking]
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
		fmt.Println("no value")
	}
}
```

### Answer

`no value`

### Why

`select` with a `default` case never blocks: since no sender exists, the
receive case cannot proceed, so the default runs immediately. This is the
idiomatic non-blocking receive (and, mirrored, non-blocking send).

## go-L2-05-channels-basics-q10
```yaml
id: go-L2-05-channels-basics-q10
skill: go
level: L2
lesson: go-L2-05-channels-basics
format: mcq
difficulty: 3
tags: [select, fairness]
source: https://go.dev/ref/spec#Select_statements
last-verified: 2026-09-26
status: verified
```

### Stem

Several cases of a `select` are ready to proceed at the same moment. Which
one runs?

### Options

- A) The case whose channel has waited longest
- B) All ready cases run, in goroutine-scheduler order
- C) The first ready case in source order
- D) One chosen at random, uniformly among the ready cases
### Answer

D

### Why

The spec mandates a uniform pseudo-random choice among the ready cases. The
randomness is deliberate: source-order priority would let a busy channel
starve the others, and programs that relied on ordering would break subtly.

### Why not

- A) No FIFO-by-wait-time guarantee exists across *cases* (queued
  goroutines on one channel are a different mechanism).
- B) `select` executes exactly one case per evaluation, never several.
- C) Source order is how `switch` cases are tried — the false carry-over.
## go-L2-05-channels-basics-q11
```yaml
id: go-L2-05-channels-basics-q11
skill: go
level: L2
lesson: go-L2-05-channels-basics
format: what-breaks
difficulty: 3
tags: [goroutine-leaks, range-channels, close]
source: https://go.dev/doc/effective_go#channels
last-verified: 2026-09-26
status: verified
```

### Stem

A worker goroutine consumes jobs with `for job := range jobs { ... }`. The
producer finishes its last send and simply returns, without closing `jobs`.
What breaks?

### Scenario

The producer goroutine exits normally after the final send; the program
keeps running other work for hours.

### Options

- A) The worker goroutine blocks in the range receive forever — a goroutine
  leak that pins its stack and any memory it references
- B) The runtime detects the abandoned channel and panics
- C) The worker receives zero values in a tight loop, burning CPU
- D) The range loop ends normally once the producer goroutine exits —
  the runtime notices that no sender still references `jobs` and
  delivers an end-of-stream signal to the blocked receiver
### Answer

A

### Why

`range` over a channel only terminates when the channel is *closed* —
producer exit is invisible to the receiver. The runtime never
garbage-collects a blocked goroutine, even once nothing else can reach its
channel, so leaked workers accumulate with every producer/worker cycle. Closing the channel when the sender is done is what ends the loop.

### Why not

- B) The all-goroutines-asleep deadlock detector fires only when *every*
  goroutine is blocked; other live work masks the leak.
- C) Zero values in a loop is the behavior of receiving from a *closed*
  channel without checking `ok` — the opposite failure.
- D) Channels carry no "sender went away" signal; only `close` does.
## go-L2-05-channels-basics-q12
```yaml
id: go-L2-05-channels-basics-q12
skill: go
level: L2
lesson: go-L2-05-channels-basics
format: fill-blank
difficulty: 2
tags: [comma-ok, closed-channels]
source: https://go.dev/ref/spec#Receive_operator
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so the loop exits when `ch` has been closed and drained,
instead of spinning on zero values.

### Code

```go
for {
	v, ok := <-ch
	if ____ {
		break
	}
	process(v)
}
```

### Answer

`!ok`

### Why

The two-value receive's second result reports whether the value came from a
real send (`true`) or from the channel being closed and empty (`false`).
Testing it is the manual equivalent of what `for v := range ch` does
automatically.
