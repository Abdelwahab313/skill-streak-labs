---
lesson: go-L2-04-goroutines-basics
title: Goroutines basics
skill: go
track: concurrency
level: L2
status: verified
version-pin: "Go 1.27"
question-count: 24
schema: 2
updated: 2026-09-26
---

## go-L2-04-goroutines-basics-q01

```yaml
id: go-L2-04-goroutines-basics-q01
skill: go
level: L2
lesson: go-L2-04-goroutines-basics
format: min-edit
title: One keyword from deadlock
intent: [learn, refresh]
difficulty: 2
tags: [go-statement, unbuffered-channels, deadlock]
source: https://go.dev/ref/spec#Go_statements
last-verified: 2026-09-26
status: verified
```

### Stem

This program dies before printing anything. Add one keyword so it prints `42`.

### Code

```go
package main

import "fmt"

func produce(ch chan<- int) {
	ch <- 42
}

func main() {
	ch := make(chan int)
	produce(ch)
	fmt.Println(<-ch)
}
```

### Expected

```
42
```

### Answer

Line 11 becomes `go produce(ch)`.

### Why

`produce(ch)` is an ordinary call, so `main` itself executes the send on an
unbuffered channel, and that send waits for a receiver that can only run after
the call returns. With `go`, the send runs in a new goroutine while `main`
moves on to the receive, and the two meet. The spec: the function "begins
executing independently in a new goroutine" and the caller does not wait.

### Handle

A send on an unbuffered channel needs someone already receiving.

### Deeper

`make(chan int, 1)` also prints 42 — why is that not the intended fix? It
removes the wait instead of adding a second goroutine, which is fine here but
does not teach what `go` does.

### Verified-output

Before the edit:

```
fatal error: all goroutines are asleep - deadlock!

goroutine 1 [chan send]:
main.produce(...)
	example/main.go:6
main.main()
	example/main.go:11 +0x3c
```

After the edit:

```
42
```

go version go1.27.1 darwin/arm64

## go-L2-04-goroutines-basics-q02

```yaml
id: go-L2-04-goroutines-basics-q02
skill: go
level: L2
lesson: go-L2-04-goroutines-basics
format: mcq
title: Main leaves, everyone leaves
intent: [learn]
difficulty: 2
tags: [main-exit, program-execution, goroutines]
source: https://go.dev/ref/spec#Program_execution
last-verified: 2026-09-26
status: verified
```

### Stem

A CLI's `main` runs `go upload(f)` for each file and then returns. A teammate
says the uploads keep going in the background; what actually happens?

### Options

- A) `main` blocks on return until every goroutine it started has finished
- B) The uploads continue in the background as detached OS-level processes
- C) The process exits, and each unfinished upload stops wherever it was
- D) The runtime panics and prints the goroutines that were still running

### Answer

C

### Why

The spec: when `main` returns, "the program exits. It does not wait for other
(non-main) goroutines to complete." Goroutines are part of the process, so they
end with it, mid-upload or not. Waiting has to be explicit (`sync.WaitGroup`,
channels).

### Why not

- A) Java's non-daemon threads keep the JVM alive; Go has no such rule.
- B) Goroutines are not processes; there is nothing outside the process to
  detach to.
- D) Exiting with goroutines still running is normal; the runtime reports
  nothing.

### Handle

When `main` returns, the program ends, finished or not.

## go-L2-04-goroutines-basics-q03

```yaml
id: go-L2-04-goroutines-basics-q03
skill: go
level: L2
lesson: go-L2-04-goroutines-basics
format: critique
title: Right answer, wrong reason
intent: [refresh, polish]
difficulty: 3
tags: [waitgroup, happens-before, synchronization]
source: https://pkg.go.dev/sync#WaitGroup.Done
last-verified: 2026-09-26
status: verified
```

### Stem

A goroutine sets `n = 42` and then runs its deferred `wg.Done()`; `main` calls
`wg.Wait()` and prints `n`, getting 42 on every run. Which colleague's
explanation is wrong?

### Explanations

- A) "`Done` synchronizes before the return of the `Wait` it unblocks, and
  `n = 42` comes before `Done`, so `main` is guaranteed to see 42."
- B) "The `go` statement starts the goroutine right away, so it has already
  set `n` by the time `main` gets to `Wait`."
- C) "`Wait` cannot return until the counter hits zero, which takes the
  deferred `Done`, and that hand-off orders the write before the print."

### Answer

B

### Why

The `go` statement promises only that the function runs in a new goroutine
without the caller waiting; it says nothing about when. `main` may well reach
`Wait` first. The program is correct because the sync docs make `Done`
"synchronize before" the return of the `Wait` it unblocks, which is what A
states formally and C states informally.

### Handle

Done-before-Wait makes it correct; scheduling luck does not.

## go-L2-04-goroutines-basics-q04

```yaml
id: go-L2-04-goroutines-basics-q04
skill: go
level: L2
lesson: go-L2-04-goroutines-basics
format: compiler-says
title: Vet catches the late Add
intent: [learn, polish]
difficulty: 3
tags: [waitgroup, go-vet, race-conditions]
source: https://pkg.go.dev/sync#WaitGroup.Add
last-verified: 2026-09-26
status: verified
```

### Stem

CI's `go vet` step fails on this worker loop with the output below. Which
change fixes what vet is reporting?

### Code

```go
package main

import (
	"fmt"
	"sync"
)

func main() {
	jobs := []string{"a.csv", "b.csv", "c.csv"}
	var wg sync.WaitGroup
	for _, job := range jobs {
		go func() {
			wg.Add(1)
			defer wg.Done()
			fmt.Println("processed", job)
		}()
	}
	wg.Wait()
}
```

### Output

```
main.go:13:10: WaitGroup.Add called from inside new goroutine
```

### Options

- A) Replace `defer wg.Done()` with a plain `wg.Done()` after the print
- B) Pass `&wg` into the goroutine as an argument instead of capturing it
- C) Call `wg.Wait()` inside the loop, right after each `go` statement
- D) Move `wg.Add(1)` out of the goroutine to the line before `go func`

### Answer

D

### Why

The sync docs require an `Add` that raises the counter from zero to happen
before `Wait`. Inside the goroutine, `Add` races with `Wait`, which can see
zero and return before any worker registers; in 30 runs of this program it
printed nothing every time. Adding in the launching goroutine, or replacing the
pair with `wg.Go(...)`, fixes it.

### Why not

- A) Where `Done` runs was never the problem; the late `Add` still races.
- B) Capturing `wg` already shares one WaitGroup; a pointer changes nothing.
- C) The `Add` still runs inside the goroutine, so vet still reports it, and
  waiting per iteration would serialize the loop.

### Handle

`Add` before `go`; `Wait` must see the count first.

### Verified-output

`go vet .`:

```
main.go:13:10: WaitGroup.Add called from inside new goroutine
```

The program itself, built and run 30 times, printed nothing on every run.

go version go1.27.1 darwin/arm64

## go-L2-04-goroutines-basics-q05

```yaml
id: go-L2-04-goroutines-basics-q05
skill: go
level: L2
lesson: go-L2-04-goroutines-basics
format: version-shift
title: Bump the go line
intent: [refresh]
difficulty: 3
tags: [loop-variables, closures, go122]
source: https://go.dev/doc/go1.22
last-verified: 2026-09-26
min-version: "Go 1.22"
status: verified
```

### Stem

A PR bumps go.mod from `go 1.21` to `go 1.22`; before the bump this program
prints `9`. What does it print after?

### Code

```go
package main

import "fmt"

func main() {
	start := make(chan struct{})
	results := make(chan int, 3)
	for i := 0; i < 3; i++ {
		go func() {
			<-start
			results <- i
		}()
	}
	close(start)
	sum := 0
	for n := 0; n < 3; n++ {
		sum += <-results
	}
	fmt.Println(sum)
}
```

### Options

- A) `3`: each iteration now has its own `i` for its goroutine
- B) `9`: the go line picks a toolchain, not the loop semantics
- C) A compile error until the closure copies `i` with `i := i`
- D) A value from 0 to 9 that varies, as goroutines race on `i`

### Answer

A

### Why

Go 1.22 release notes: "each iteration of the loop creates new variables, to
avoid accidental sharing bugs", applied per module by its go.mod version. Under
`go 1.21` all three goroutines share one `i`, which is 3 when they read it
(3+3+3); under `go 1.22` they read 0, 1 and 2. The `start` gate makes both
results deterministic and race-free.

### Why not

- B) The go line sets the language version, and loop semantics follow it; the
  same 1.27 toolchain printed 9 and then 3.
- C) The `i := i` copy was a workaround for the old semantics, never a
  compile-time requirement.
- D) The gate orders every read after the last write to `i`, so neither version
  races; `-race` stayed silent on both.

### Handle

Since 1.22, each loop iteration gets its own variables.

### Deeper

Does building with the Go 1.27 toolchain alone change the output? No; a module
still declaring `go 1.21` keeps shared loop variables, as the first run shows.

### Verified-output

go.mod `go 1.21` (`go vet` also reported `main.go:11:15: loop variable i captured by func literal`):

```
9
```

go.mod `go 1.22`:

```
3
```

go version go1.27.1 darwin/arm64

## go-L2-04-goroutines-basics-q06

```yaml
id: go-L2-04-goroutines-basics-q06
skill: go
level: L2
lesson: go-L2-04-goroutines-basics
format: read-the-output
title: Recover cannot catch this
intent: [refresh, polish]
difficulty: 3
trap: true
tags: [data-races, concurrent-map-writes, recover]
source: https://go.dev/doc/faq#atomic_maps
last-verified: 2026-09-26
status: verified
```

### Stem

The hit counter below crashed with this output. A teammate's patch adds
`defer func() { recover() }()` as the first line of `record`; what does the
next run do?

### Code

```go
package main

import (
	"fmt"
	"sync"
)

var hits = map[string]int{}

func record(path string) {
	hits[path]++
}

func main() {
	var wg sync.WaitGroup
	for range 2 {
		wg.Go(func() {
			for range 100000 {
				record("/health")
			}
		})
	}
	wg.Wait()
	fmt.Println(hits["/health"])
}
```

### Output

```
fatal error: concurrent map writes

goroutine 20 [running]:
internal/runtime/maps.fatal({0x1007eb13e?, 0x10089d8e8?})
	runtime/panic.go:1195 +0x20
main.record(...)
	example/main.go:11
main.main.func1()
	example/main.go:19 +0x48
sync.(*WaitGroup).Go.func1()
	sync/waitgroup.go:258 +0x48
created by sync.(*WaitGroup).Go in goroutine 1
	sync/waitgroup.go:238 +0x78
```

### Options

- A) Recovers, keeps serving, and loses a few increments to the race
- B) Crashes the same way: this fatal error bypasses deferred recover
- C) Crashes in `wg.Wait` instead, which re-raises the recovered value
- D) Prints a race warning, since recover downgrades the fatal error

### Answer

B

### Why

The first line says `fatal error`, not `panic`: the runtime's map code detected
two unsynchronized writers and stopped the process without unwinding, so no
deferred function runs and `recover` never sees it. The FAQ notes that
"uncontrolled map access can crash the program." The fix is synchronization
(a `sync.Mutex` around the map), not recovery.

### Why not

- A) Treats every crash as a panic; `fatal error` terminates without running
  deferred calls.
- C) There is no recovered value to pass on; `wg.Wait` never gets involved.
- D) Race warnings come only from binaries built with `-race`, and recover has
  no way to change how the runtime reports a fatal error.

### Handle

Concurrent map writes are fatal errors, not panics.

### Verified-output

Unpatched (the `### Output` above; crashed on 5 of 5 runs):

```
fatal error: concurrent map writes

goroutine 20 [running]:
internal/runtime/maps.fatal({0x1007eb13e?, 0x10089d8e8?})
	runtime/panic.go:1195 +0x20
main.record(...)
	example/main.go:11
main.main.func1()
	example/main.go:19 +0x48
sync.(*WaitGroup).Go.func1()
	sync/waitgroup.go:258 +0x48
created by sync.(*WaitGroup).Go in goroutine 1
	sync/waitgroup.go:238 +0x78
```

With `defer func() { recover() }()` added to `record` (crashed on 5 of 5 runs):

```
fatal error: concurrent map writes

goroutine 35 [running]:
internal/runtime/maps.fatal({0x1022ff1fe?, 0x0?})
	runtime/panic.go:1195 +0x20
main.record({0x1022fc7cc?, 0x0?})
	example/main.go:12 +0x58
main.main.func1()
	example/main.go:20 +0x34
sync.(*WaitGroup).Go.func1()
	sync/waitgroup.go:258 +0x48
created by sync.(*WaitGroup).Go in goroutine 1
	sync/waitgroup.go:238 +0x78
```

go version go1.27.1 darwin/arm64

## go-L2-04-goroutines-basics-q07

```yaml
id: go-L2-04-goroutines-basics-q07
skill: go
level: L2
lesson: go-L2-04-goroutines-basics
format: command-recall
title: Twenty runs, one test
intent: [refresh, polish]
difficulty: 2
tags: [race-detector, testing, cli]
source: https://pkg.go.dev/cmd/go#hdr-Testing_flags
last-verified: 2026-09-26
status: verified
```

### Stem

`TestCounter` fails about once in twenty CI runs. Type the command that runs
only that test, 20 times, with the race detector on, in the current package.

### Answer

`go test -race -run TestCounter -count=20`

Accepted variants: any flag order; `-run=TestCounter` or `-run '^TestCounter$'`;
`-count 20`; a trailing `.` package argument.

### Why

`-race` instruments memory accesses, `-run` takes a regexp selecting tests, and
`-count n` runs each selected test n times. The detector only reports races
that actually execute, so repeating the flaky test gives it more interleavings
to catch.

### Handle

`-race` finds races that run, so run them often.

## go-L2-04-goroutines-basics-q08

```yaml
id: go-L2-04-goroutines-basics-q08
skill: go
level: L2
lesson: go-L2-04-goroutines-basics
format: mcq
title: Fifty thousand, calmly
intent: [learn]
difficulty: 2
tags: [goroutines, stacks, scheduling]
source: https://go.dev/doc/faq#goroutines
last-verified: 2026-09-26
status: verified
```

### Stem

A reviewer blocks a PR that starts one goroutine per open WebSocket: "50,000
connections means 50,000 threads." Which fact answers the review?

### Options

- A) Each goroutine is an OS thread, but idle threads cost little on modern kernels
- B) Goroutines compile to stackless state machines, like async/await elsewhere
- C) The runtime runs at most GOMAXPROCS goroutines and queues any others
- D) Goroutines start on a few-KB growable stack and share a few OS threads

### Answer

D

### Why

The FAQ: goroutines are multiplexed onto a set of OS threads and cost "little
overhead beyond the memory for the stack, which is just a few kilobytes"; the
runtime grows and shrinks stacks as needed. It calls hundreds of thousands of
goroutines in one address space practical, where that many threads would run
the system out of resources.

### Why not

- A) Threads carry large fixed stacks and kernel scheduling cost; avoiding that
  is why goroutines exist.
- B) That is the async/await model of other languages; Go keeps real, growable
  stacks.
- C) GOMAXPROCS caps goroutines executing at once, not goroutines existing;
  nothing is queued at creation.

### Handle

Goroutines cost kilobytes of stack, not a thread each.

## go-L2-04-goroutines-basics-q09

```yaml
id: go-L2-04-goroutines-basics-q09
skill: go
level: L2
lesson: go-L2-04-goroutines-basics
format: same-or-not
title: Snapshot or live wire
intent: [refresh, polish]
difficulty: 3
trap: true
tags: [go-statement, evaluation-order, closures]
source: https://go.dev/ref/spec#Go_statements
last-verified: 2026-09-26
status: verified
```

### Stem

A refactor turns A's parameterized goroutine into B's closure. Do they print
the same thing, and if not, on which line of A does the behavior diverge?

### Code A

```go
package main

import "fmt"

func main() {
	start := make(chan struct{})
	done := make(chan struct{})
	x := 1
	go func(v int) { <-start; fmt.Println(v); close(done) }(x)
	x = 2
	close(start)
	<-done
}
```

### Code B

```go
package main

import "fmt"

func main() {
	start := make(chan struct{})
	done := make(chan struct{})
	x := 1
	go func() { <-start; fmt.Println(x); close(done) }()
	x = 2
	close(start)
	<-done
}
```

### Answer

different — line 9

### Why

The spec: in a `go` statement "the function value and parameters are evaluated
as usual in the calling goroutine", so A copies `x` into `v` at line 9, while
it is still 1. B's closure reads the variable `x` itself after `<-start`, and
`close(start)` comes after `x = 2`, so it prints 2. Both are race-free; they
differ by design, not by timing.

### Handle

`go f(x)` copies `x` now; a closure reads `x` later.

### Verified-output

Code A (20 runs under `-race`, identical, no race reported):

```
1
```

Code B (20 runs under `-race`, identical, no race reported):

```
2
```

go version go1.27.1 darwin/arm64

## go-L2-04-goroutines-basics-q10

```yaml
id: go-L2-04-goroutines-basics-q10
skill: go
level: L2
lesson: go-L2-04-goroutines-basics
format: parsons
title: Count before you launch
intent: [learn, refresh]
difficulty: 2
tags: [waitgroup, defer, go-statement]
source: https://pkg.go.dev/sync#WaitGroup
last-verified: 2026-09-26
status: verified
```

### Stem

Assemble `fill` so every element is computed in its own goroutine, all running
concurrently, and `fill` returns only when all have finished.

### Lines

```go
func fill(out []int) {
	var wg sync.WaitGroup
	for i := range out {
		wg.Add(1)
		go func() { defer wg.Done(); out[i] = i * i }()
	}
	wg.Wait()
}
```

### Decoys

- `go func() { wg.Add(1); defer wg.Done(); out[i] = i * i }()` — counting
  from inside the goroutine; `Wait` can see zero and return before any worker
  has registered.
- `go func(wg sync.WaitGroup) { defer wg.Done(); out[i] = i * i }(wg)` —
  passing the WaitGroup by value; `Done` decrements a copy, so the original
  never reaches zero and `Wait` blocks forever.

### Answer

in order

### Why

`Add` must run in the launching goroutine before the `go` statement so the
counter is already non-zero when `Wait` looks at it, and `defer wg.Done()`
decrements it on every exit path. Placing `wg.Wait()` inside the loop would
still fill the slice but run the goroutines one at a time.

### Handle

`Add` in the launcher, `Done` in the goroutine.

### Verified-output

Lines assembled into `fill`, called from `main` on `make([]int, 5)` and printed:

```
[0 1 4 9 16]
```

Decoy 1 in place of lines 4–5: `go vet` reports `main.go:11:21: WaitGroup.Add called from inside new goroutine`; the run happened to print `[0 1 4 9 16]`, which is the danger.

Decoy 2 in place of line 5, `go vet`:

```
main.go:12:66: call of func(wg sync.WaitGroup) { defer wg.Done(); out[i] = i * i } copies lock value: sync.WaitGroup contains sync.noCopy
main.go:12:14: func passes lock by value: sync.WaitGroup contains sync.noCopy
```

Decoy 2, run:

```
fatal error: all goroutines are asleep - deadlock!

goroutine 1 [sync.WaitGroup.Wait]:
sync.runtime_SemacquireWaitGroup(0x104720200?, 0x0?)
	runtime/sema.go:114 +0x38
sync.(*WaitGroup).Wait(0x43e70c516020)
	sync/waitgroup.go:206 +0xa4
main.fill({0x43e70c536000, 0x5, 0x5})
	example/main.go:14 +0x138
main.main()
	example/main.go:19 +0x3c
```

go version go1.27.1 darwin/arm64

## go-L2-04-goroutines-basics-q11

```yaml
id: go-L2-04-goroutines-basics-q11
skill: go
level: L2
lesson: go-L2-04-goroutines-basics
format: predict-run
title: The handshake decides
intent: [learn]
difficulty: 2
tags: [channels, synchronization, goroutines]
source: https://go.dev/ref/mem#chan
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
	done := make(chan bool)
	go func() {
		fmt.Print("work ")
		done <- true
	}()
	<-done
	fmt.Println("exit")
}
```

### Options

- A) `work exit` on every run of the program
- B) `exit` alone on some runs, `work exit` on others
- C) `exit work` on every run of the program
- D) `work exit` or `exit work`, varying by run

### Answer

A

### Why

`main` cannot pass `<-done` until the goroutine sends, and the goroutine sends
only after printing `work `. The memory model makes the send synchronize
before the matching receive completes, so the goroutine's print is ordered
before `main`'s.

### Why not

- B) `main` cannot return early; the receive holds it until the send.
- C) Would need `main` to print before receiving, which the code forbids.
- D) Scheduling picks who runs first, but the channel fixes the order of the
  two prints regardless.

### Handle

Receive waits for send; that wait orders the prints.

### Verified-output

20 runs under `-race`, identical:

```
work exit
```

go version go1.27.1 darwin/arm64

## go-L2-04-goroutines-basics-q12

```yaml
id: go-L2-04-goroutines-basics-q12
skill: go
level: L2
lesson: go-L2-04-goroutines-basics
format: version-shift
title: The container says two
intent: [refresh, polish]
difficulty: 3
trap: true
tags: [gomaxprocs, containers, godebug]
source: https://go.dev/doc/go1.25#container-aware-gomaxprocs
last-verified: 2026-09-26
min-version: "Go 1.25"
status: verified
```

### Stem

A service built with the Go 1.27 toolchain runs in a container limited to 2
CPUs on a 4-CPU host, and its go.mod still says `go 1.24`. What does
`runtime.GOMAXPROCS(0)` return?

### Code

```go
package main

import (
	"fmt"
	"runtime"
)

func main() {
	fmt.Println(runtime.NumCPU(), runtime.GOMAXPROCS(0))
}
```

### Options

- A) `2`: the Go 1.27 runtime reads the container's CPU limit
- B) `1`: the runtime rounds the limit down to leave headroom
- C) `4`: the `go 1.24` line keeps the old NumCPU default
- D) `2`: Docker exports `GOMAXPROCS` to match the `--cpus` flag

### Answer

C

### Why

Go 1.25 made the default GOMAXPROCS respect a Linux cgroup CPU limit, but the
runtime docs note that `GODEBUG=containermaxprocs=0` "is default for language
version 1.24 and below", and the language version comes from go.mod. So the
new toolchain keeps the old default (the CPU count, 4) until the go line is
bumped to 1.25 or later, after which the same container gets 2.

### Why not

- A) Right for `go 1.25`+ modules; this one opts out through its go line.
- B) The runtime rounds a fractional limit up, and does not drop below 2 when
  the host has 2 or more CPUs.
- D) Had Docker exported `GOMAXPROCS`, the `go 1.24` run would show 2; it
  shows 4. Setting the variable yourself does override the default.

### Handle

The go line decides whether GOMAXPROCS honours the CPU limit.

### Deeper

With GOMAXPROCS at 2, can the service have only two requests in flight? No; it
caps threads executing Go code at once, and goroutines blocked on I/O do not
count.

### Verified-output

Built for linux/arm64, run in `alpine:latest` on a 4-CPU Docker VM. Output is
`NumCPU GOMAXPROCS`.

go.mod `go 1.24`, `docker run --cpus=2`:

```
4 4
```

go.mod `go 1.25`, `docker run --cpus=2`:

```
4 2
```

go.mod `go 1.25`, `docker run --cpus=1.5`:

```
4 2
```

go.mod `go 1.25`, `docker run --cpus=2 -e GOMAXPROCS=4`:

```
4 4
```

go version go1.27.1 darwin/arm64, cross-compiled to linux/arm64, docker alpine:latest

## go-L2-04-goroutines-basics-q13

```yaml
id: go-L2-04-goroutines-basics-q13
skill: go
level: L2
lesson: go-L2-04-goroutines-basics
format: predict-run
title: Launch order is not run order
intent: [refresh, polish]
difficulty: 3
trap: true
tags: [channels, goroutines, ordering]
source: https://go.dev/ref/mem#chan
last-verified: 2026-09-26
status: verified
```

### Stem

Type exactly what this program prints.

### Code

```go
package main

import "fmt"

func main() {
	a := make(chan struct{})
	b := make(chan struct{})
	c := make(chan struct{})
	go func() {
		<-b
		fmt.Print("B ")
		close(c)
	}()
	go func() {
		<-a
		fmt.Print("A ")
		close(b)
	}()
	close(a)
	<-c
	fmt.Println("main")
}
```

### Answer

`A B main`

### Why

The goroutine launched first waits on `b`, which only the second goroutine
closes after printing `A `. `main` waits on `c`, closed only after `B ` is
printed. A close is synchronized before any receive that returns because of
it, so the channels fix the order and the launch order does not matter.

### Handle

Channels order goroutines; launch order does not.

### Verified-output

20 runs under `-race`, identical:

```
A B main
```

go version go1.27.1 darwin/arm64

## go-L2-04-goroutines-basics-q14

```yaml
id: go-L2-04-goroutines-basics-q14
skill: go
level: L2
lesson: go-L2-04-goroutines-basics
format: read-the-output
title: Right total, real race
intent: [learn, polish]
difficulty: 3
tags: [race-detector, data-races, waitgroup]
source: https://go.dev/doc/articles/race_detector
last-verified: 2026-09-26
status: verified
```

### Stem

A `-race` build prints this report and then `30`, the expected total. A
teammate says the detector is being noisy; what does the report show?

### Code

```go
package main

import (
	"fmt"
	"sync"
)

func main() {
	var wg sync.WaitGroup
	total := 0
	for _, size := range []int{10, 20} {
		wg.Add(1)
		go func() {
			defer wg.Done()
			total += size
		}()
	}
	wg.Wait()
	fmt.Println(total)
}
```

### Output

```
==================
WARNING: DATA RACE
Read at 0x00c000012248 by goroutine 7:
  main.main.func1()
      example/main.go:15 +0x70

Previous write at 0x00c000012248 by goroutine 8:
  main.main.func1()
      example/main.go:15 +0x80

Goroutine 7 (running) created at:
  main.main()
      example/main.go:13 +0xa8

Goroutine 8 (finished) created at:
  main.main()
      example/main.go:13 +0xa8
==================
30
Found 1 data race(s)
```

### Options

- A) Only a read raced; writes to an `int` are atomic, so `30` is safe
- B) Goroutine 7 ran before `wg.Add` counted it, so `Wait` missed it
- C) `main` read `total` at line 19 while goroutine 8 was still writing
- D) Two goroutines ran line 15's read-modify-write with no ordering

### Answer

D

### Why

Both accesses are at `main.go:15`, `total += size`, by two goroutines created
at line 13: one wrote `total` and the other read it with nothing ordering the
two. `+=` is a read, an add and a write, so an interleaving can drop an update;
this run got 30 by luck. The race detector reports only races that actually
happened, so a report is never a false alarm about this execution.

### Why not

- A) Go makes no atomicity promise for plain `int` writes; the report also
  shows a write in the pair.
- B) `Add` runs before each `go` here; neither stack mentions `Add` or `Wait`.
- C) `main` does not appear as an accessor; both stacks are inside
  `main.main.func1`.

### Handle

A correct result from a racy program is luck, not proof.

### Verified-output

```
==================
WARNING: DATA RACE
Read at 0x00c000012248 by goroutine 7:
  main.main.func1()
      example/main.go:15 +0x70

Previous write at 0x00c000012248 by goroutine 8:
  main.main.func1()
      example/main.go:15 +0x80

Goroutine 7 (running) created at:
  main.main()
      example/main.go:13 +0xa8

Goroutine 8 (finished) created at:
  main.main()
      example/main.go:13 +0xa8
==================
30
Found 1 data race(s)
```

go version go1.27.1 darwin/arm64

## go-L2-04-goroutines-basics-q15

```yaml
id: go-L2-04-goroutines-basics-q15
skill: go
level: L2
lesson: go-L2-04-goroutines-basics
format: scheduler
title: Signal sent too soon
intent: [learn, polish]
difficulty: 3
tags: [happens-before, channels, stale-reads]
source: https://go.dev/ref/mem#chan
last-verified: 2026-09-26
status: verified
```

### Stem

A config reloader signals the handler that new config is ready. You are the
scheduler: make the handler print the old value.

### Goroutines

```
ready: cap 1
cfg = "old"

G1 (reloader):
  1. send ready 1
  2. set cfg "new"

G2 (handler):
  1. recv ready
  2. read cfg
  3. print cfg
```

### Goal

Find an interleaving in which G2 prints `old`.

### Answer

`G1.1, G2.1, G2.2, G2.3, G1.2` prints `old`.

Acceptance rule: simulate the submitted sequence with `ready` holding at most
one value; accept any complete sequence in which G2.2 (`read cfg`) runs before
G1.2 (`set cfg "new"`). G2.1 can only run after G1.1.

### Why

Receiving from `ready` proves only that G1's send happened, and G1 sent before
it wrote. The memory model orders what the sender did *before* the send ahead
of the receive; the write after the send gets no such guarantee. In real Go
this is also a data race on `cfg`. Swap G1's two steps and no interleaving can
print `old`.

### Handle

Write first, then signal; the reverse proves nothing.

### Deeper

Would `ready: cap 0` rule out the stale print? No; after the hand-off both
goroutines continue independently, and G2.2 can still run before G1.2.

## go-L2-04-goroutines-basics-q16

```yaml
id: go-L2-04-goroutines-basics-q16
skill: go
level: L2
lesson: go-L2-04-goroutines-basics
format: scheduler
title: Holding the lock, waiting forever
intent: [polish]
difficulty: 3
tags: [deadlock, mutex, unbuffered-channels]
source: https://pkg.go.dev/sync#Mutex
last-verified: 2026-09-26
status: verified
```

### Stem

This pair passes CI on most runs and hangs on a few. You are the scheduler:
produce the hang.

### Goroutines

```
ch: cap 0
m: mutex

G1 (flusher):
  1. lock m
  2. unlock m
  3. send ch 1

G2 (collector):
  1. lock m
  2. recv ch
  3. unlock m
```

### Goal

Find an interleaving that deadlocks: both goroutines have steps left and
neither can take one.

### Answer

`G2.1, G1.1` deadlocks: G1 waits for `m`, which G2 holds, and G2 waits in
`recv ch` for a send G1 can no longer reach.

Acceptance rule: simulate the submitted sequence; accept it when G2.1 runs
before G1.1, since the state then has G1 blocked on `lock m` and G2 blocked
on `recv ch`. Any sequence where G1.1 runs first completes.

### Why

G2 holds the mutex while it waits on an unbuffered channel, and the only sender
needs that mutex before it can reach the send. Whether it hangs depends only on
who takes `m` first, which is why the tests pass most of the time. Receive
before locking, or release the lock before waiting.

### Handle

Never wait on a channel while holding a lock someone needs.

## go-L2-04-goroutines-basics-q17

```yaml
id: go-L2-04-goroutines-basics-q17
skill: go
level: L2
lesson: go-L2-04-goroutines-basics
format: version-shift
title: Three ports, one variable
intent: [refresh]
difficulty: 3
tags: [loop-variables, range, go122]
source: https://go.dev/doc/go1.22
last-verified: 2026-09-26
min-version: "Go 1.22"
variant-of: go-L2-04-goroutines-basics-q05
status: verified
```

### Stem

Same go.mod bump, a `range` loop this time: under `go 1.21` this prints
`24246`. What does it print under `go 1.22`?

### Code

```go
package main

import "fmt"

func main() {
	start := make(chan struct{})
	results := make(chan int, 3)
	for _, port := range []int{8080, 8081, 8082} {
		go func() {
			<-start
			results <- port
		}()
	}
	close(start)
	sum := 0
	for n := 0; n < 3; n++ {
		sum += <-results
	}
	fmt.Println(sum)
}
```

### Options

- A) `24246`: go.mod selects the toolchain, not the loop rules
- B) `24243`: every iteration now has its own `port` variable
- C) A compile error: `go` closures may not capture `port`
- D) A varying sum, since goroutines now race on `port`

### Answer

B

### Why

The Go 1.22 change covers `range` loops as well as three-clause loops. Under
`go 1.21` there is one `port`, holding 8082 when the gated goroutines read it
(3 × 8082 = 24246); under `go 1.22` each goroutine has its own copy, and
8080 + 8081 + 8082 = 24243.

### Why not

- A) The go line sets language semantics; the same toolchain printed both
  sums.
- C) Capturing loop variables was always legal; only its meaning changed.
- D) The `start` gate orders every read after the loop's writes, in both
  versions.

### Handle

`range` variables are per-iteration since 1.22 too.

### Verified-output

go.mod `go 1.21` (`go vet` also reported `main.go:11:15: loop variable port captured by func literal`):

```
24246
```

go.mod `go 1.22`:

```
24243
```

go version go1.27.1 darwin/arm64

## go-L2-04-goroutines-basics-q18

```yaml
id: go-L2-04-goroutines-basics-q18
skill: go
level: L2
lesson: go-L2-04-goroutines-basics
format: predict-run
title: Recover is per goroutine
intent: [learn]
difficulty: 3
trap: true
tags: [panics, recover, goroutines]
source: https://go.dev/ref/spec#Handling_panics
last-verified: 2026-09-26
status: verified
```

### Stem

`main` defers a `recover` before starting a goroutine that parses a record.
What does the program print?

### Code

```go
package main

import "fmt"

func parse(fields []string) string {
	return fields[1]
}

func main() {
	defer func() {
		if r := recover(); r != nil {
			fmt.Println("recovered:", r)
		}
	}()
	done := make(chan struct{})
	go func() {
		fmt.Println(parse([]string{"id"}))
		close(done)
	}()
	<-done
	fmt.Println("finished")
}
```

### Options

- A) `recovered: runtime error: index out of range [1] with length 1`
- B) The index-out-of-range panic trace, and no `recovered:` line
- C) `finished`, because the runtime drops a goroutine's panic
- D) `fatal error: all goroutines are asleep - deadlock!`

### Answer

B

### Why

A panic unwinds only the goroutine it happens in: the spec runs deferred calls
"up to any deferred by the top-level function in the executing goroutine", then
terminates the program. `main`'s deferred `recover` belongs to another
goroutine and never runs. To survive, the goroutine must defer its own
`recover`.

### Why not

- A) Assumes `recover` in `main` covers goroutines `main` started.
- C) An unrecovered panic in any goroutine ends the whole program.
- D) The panic ends the program before the runtime could find `main` stuck on
  `<-done`.

### Handle

`recover` only catches panics in its own goroutine.

### Verified-output

One run shown; 20 more runs under `-race` printed the same first line and no
`recovered:` line (goroutine numbers vary):

```
panic: runtime error: index out of range [1] with length 1

goroutine 35 [running]:
main.parse(...)
	example/main.go:6
main.main.func2()
	example/main.go:17 +0x20
created by main.main in goroutine 1
	example/main.go:16 +0x90
```

go version go1.27.1 darwin/arm64

## go-L2-04-goroutines-basics-q19

```yaml
id: go-L2-04-goroutines-basics-q19
skill: go
level: L2
lesson: go-L2-04-goroutines-basics
format: review-diff
title: Parallel, and slightly wrong
intent: [polish]
difficulty: 3
tags: [data-races, waitgroup, code-review]
source: https://go.dev/doc/articles/race_detector
last-verified: 2026-09-26
status: verified
```

### Stem

A PR parallelizes `TotalBytes` in a `go 1.27` module; lines are numbered from 1
at the top of the diff. Which line do you block, and which comment names the
risk that makes the returned total wrong?

### Diff

```diff
--- a/usage/usage.go
+++ b/usage/usage.go
@@ -10,7 +10,11 @@
 func TotalBytes(paths []string) int64 {
 	var total int64
+	var wg sync.WaitGroup
 	for _, p := range paths {
-		total += sizeOf(p)
+		wg.Go(func() {
+			total += sizeOf(p)
+		})
 	}
+	wg.Wait()
 	return total
 }
```

### Comments

- A) Prefer `wg.Add(1)` plus `go func` here; `wg.Go` hides the counter from readers.
- B) `p` is one loop variable shared by all goroutines, so they may all size the last path.
- C) Every goroutine does `total +=` with no lock; that data race can drop sizes.
- D) One goroutine per path is unbounded; cap the fan-out with a semaphore first.

### Answer

line 10, C

### Why

Line 10 moves `total += sizeOf(p)` into concurrently running goroutines that
all read and write `total` without synchronization. That is a data race, and a
lost update returns a short total; `-race` on the new code reports it. Summing
under a `sync.Mutex`, or writing each size to its own slice slot and adding
after `wg.Wait()`, fixes it.

### Why not

- A) The sync docs now tell callers to prefer `WaitGroup.Go`; this is a style
  preference in reverse.
- B) True before Go 1.22; in a `go 1.27` module each iteration has its own `p`.
- D) A fair scaling question for huge inputs, but it does not make the total
  wrong.

### Handle

Shared `+=` from goroutines is a race, however few.

### Verified-output

The post-diff function, called from `main` with three paths, built with `-race`:

```
==================
WARNING: DATA RACE
Read at 0x00c000012238 by goroutine 8:
  main.TotalBytes.func1()
      example/main.go:15 +0x34

Previous write at 0x00c000012238 by goroutine 7:
  main.TotalBytes.func1()
      example/main.go:15 +0x44

Goroutine 8 (running) created at:
  sync.(*WaitGroup).Go()
      sync/waitgroup.go:238 +0x6c
  main.main()
      example/main.go:23 +0x84

Goroutine 7 (finished) created at:
  sync.(*WaitGroup).Go()
      sync/waitgroup.go:238 +0x6c
  main.main()
      example/main.go:23 +0x84
==================
==================
WARNING: DATA RACE
Write at 0x00c000012238 by goroutine 8:
  main.TotalBytes.func1()
      example/main.go:15 +0x44

Previous write at 0x00c000012238 by goroutine 9:
  main.TotalBytes.func1()
      example/main.go:15 +0x44

Goroutine 8 (running) created at:
  sync.(*WaitGroup).Go()
      sync/waitgroup.go:238 +0x6c
  main.main()
      example/main.go:23 +0x84

Goroutine 9 (finished) created at:
  sync.(*WaitGroup).Go()
      sync/waitgroup.go:238 +0x6c
  main.main()
      example/main.go:23 +0x84
==================
1800
Found 2 data race(s)
```

go version go1.27.1 darwin/arm64

## go-L2-04-goroutines-basics-q20

```yaml
id: go-L2-04-goroutines-basics-q20
skill: go
level: L2
lesson: go-L2-04-goroutines-basics
format: case-file
title: The sender nobody waits for
intent: [polish, refresh]
difficulty: 3
tags: [goroutine-leak, unbuffered-channels, context, pprof]
source: https://go.dev/doc/go1.27#goroutineleak-profiles
last-verified: 2026-09-26
min-version: "Go 1.27"
status: verified
```

### Stem

A service's goroutine count rises by one for every request that times out.
Work the case: read the profile, find the defect, fix it with one edit.

### Scenario

The reproduction below calls `fetch` 100 times with a 10 ms timeout while
`slowCall` takes 50 ms, waits, then prints the goroutine count and the
`goroutineleak` profile, which Go 1.27 made generally available.

```go
package main

import (
	"context"
	"fmt"
	"os"
	"runtime"
	"runtime/pprof"
	"time"
)

func slowCall() string {
	time.Sleep(50 * time.Millisecond)
	return "ok"
}

func fetch(ctx context.Context) (string, error) {
	ch := make(chan string)
	go func() {
		ch <- slowCall()
	}()
	select {
	case v := <-ch:
		return v, nil
	case <-ctx.Done():
		return "", ctx.Err()
	}
}

func main() {
	for range 100 {
		ctx, cancel := context.WithTimeout(context.Background(), 10*time.Millisecond)
		fetch(ctx)
		cancel()
	}
	time.Sleep(200 * time.Millisecond)
	fmt.Println("goroutines:", runtime.NumGoroutine())
	pprof.Lookup("goroutineleak").WriteTo(os.Stdout, 1)
}
```

### Step 1

#### Format

read-the-output

#### Stem

The reproduction prints this. What does the profile say?

#### Output

```
goroutines: 101
goroutineleak profile: total 100
100 @ 0x100f359a8 0x100ece854 0x100ece468 0x100f8c458 0x100f3bc74
#	0x100f8c457	main.fetch.func1+0x47	example/main.go:20
```

#### Options

- A) 100 callers of `fetch` are still parked in the `select` on line 22
- B) 100 `slowCall` invocations are still sleeping inside `time.Sleep`
- C) 100 timers from `WithTimeout` were never stopped by `cancel()`
- D) 100 goroutines are stuck for good at the send on line 20

#### Why not

- A) Every `fetch` call returned on timeout; the stack is `main.fetch.func1`,
  the goroutine inside `fetch`, not `fetch` itself.
- B) `slowCall` finished long before the profile; the frame is line 20, not 13.
- C) `cancel()` runs every iteration, and timers are not goroutines.

### Step 2

#### Format

tap-line

#### Stem

Line 20 is where the goroutines wait, not where the defect lives. Tap the line
to change.

#### Code

```go
package main

import (
	"context"
	"fmt"
	"os"
	"runtime"
	"runtime/pprof"
	"time"
)

func slowCall() string {
	time.Sleep(50 * time.Millisecond)
	return "ok"
}

func fetch(ctx context.Context) (string, error) {
	ch := make(chan string)
	go func() {
		ch <- slowCall()
	}()
	select {
	case v := <-ch:
		return v, nil
	case <-ctx.Done():
		return "", ctx.Err()
	}
}

func main() {
	for range 100 {
		ctx, cancel := context.WithTimeout(context.Background(), 10*time.Millisecond)
		fetch(ctx)
		cancel()
	}
	time.Sleep(200 * time.Millisecond)
	fmt.Println("goroutines:", runtime.NumGoroutine())
	pprof.Lookup("goroutineleak").WriteTo(os.Stdout, 1)
}
```

#### Bug

Unbuffered result channel: once `fetch` returns on timeout, no receiver will
ever arrive for the send.

#### Why not

- Line 20: the symptom; the send is correct, it just has no room to complete.
- Line 26: returning on timeout is the right behavior for the caller.
- Line 33: ignoring the result is sloppy, but the leak happens either way.

### Step 3

#### Format

min-edit

#### Stem

Make the one-line edit that stops the leak without changing what `fetch`
returns.

#### Code

```go
func fetch(ctx context.Context) (string, error) {
	ch := make(chan string)
	go func() {
		ch <- slowCall()
	}()
	select {
	case v := <-ch:
		return v, nil
	case <-ctx.Done():
		return "", ctx.Err()
	}
}
```

#### Expected

```
goroutines: 1
goroutineleak profile: total 0
```

### Answer

1: D
2: 18
3: `ch := make(chan string, 1)` (also accepted: the send line as
`select { case ch <- slowCall(): case <-ctx.Done(): }`)

### Why

After a timeout, `fetch` returns and nothing will ever receive from `ch`, so
the goroutine blocks on the unbuffered send forever. The 1.27 leak profile
finds such goroutines through the garbage collector: the channel is reachable
only from the blocked goroutine, so nothing can wake it. A buffer of one lets
the send complete with no receiver; the goroutine exits and the channel is
collected.

### Handle

Give the reply channel room for the answer nobody reads.

### Deeper

Why does a buffer of exactly 1 suffice? The goroutine sends exactly one value,
so one slot means its send can never block.

### Verified-output

Before the edit:

```
goroutines: 101
goroutineleak profile: total 100
100 @ 0x100f359a8 0x100ece854 0x100ece468 0x100f8c458 0x100f3bc74
#	0x100f8c457	main.fetch.func1+0x47	example/main.go:20

```

After `make(chan string, 1)` (the `select`-send alternative printed the same):

```
goroutines: 1
goroutineleak profile: total 0
```

go version go1.27.1 darwin/arm64

## go-L2-04-goroutines-basics-q21

```yaml
id: go-L2-04-goroutines-basics-q21
skill: go
level: L2
lesson: go-L2-04-goroutines-basics
format: min-edit
title: The consumer never started
intent: [learn]
difficulty: 2
tags: [go-statement, unbuffered-channels, deadlock]
source: https://go.dev/ref/spec#Go_statements
last-verified: 2026-09-26
variant-of: go-L2-04-goroutines-basics-q01
status: verified
```

### Stem

This program dies with a deadlock instead of printing `hello`. Add one keyword
to fix it.

### Code

```go
package main

import "fmt"

func consume(ch <-chan string, done chan<- bool) {
	fmt.Println(<-ch)
	done <- true
}

func main() {
	ch := make(chan string)
	done := make(chan bool)
	consume(ch, done)
	ch <- "hello"
	<-done
}
```

### Expected

```
hello
```

### Answer

Line 13 becomes `go consume(ch, done)`.

### Why

Called directly, `consume` blocks `main` on `<-ch`, and the only send is the
next line of `main`, which never runs. The runtime sees every goroutine blocked
and stops the program. With `go`, `consume` waits in its own goroutine while
`main` reaches the send.

### Handle

Receiving before anyone sends needs a second goroutine.

### Verified-output

Before the edit:

```
fatal error: all goroutines are asleep - deadlock!

goroutine 1 [chan receive]:
main.consume(0x5bc8b3d62e98?, 0x5bc8b3e060e0)
	example/main.go:6 +0x28
main.main()
	example/main.go:13 +0x4c
```

After the edit:

```
hello
```

go version go1.27.1 darwin/arm64

## go-L2-04-goroutines-basics-q22

```yaml
id: go-L2-04-goroutines-basics-q22
skill: go
level: L2
lesson: go-L2-04-goroutines-basics
format: parsons
title: Go counts for you
intent: [refresh, polish]
difficulty: 2
tags: [waitgroup, waitgroup-go, go125]
source: https://pkg.go.dev/sync#WaitGroup.Go
last-verified: 2026-09-26
min-version: "Go 1.25"
variant-of: go-L2-04-goroutines-basics-q10
status: verified
```

### Stem

Same `fill`, rewritten with Go 1.25's `WaitGroup.Go`. Assemble it so every
element is computed concurrently and `fill` returns when all are done.

### Lines

```go
func fill(out []int) {
	var wg sync.WaitGroup
	for i := range out {
		wg.Go(func() { out[i] = i * i })
	}
	wg.Wait()
}
```

### Decoys

- `wg.Add(1)` — believing `Go` still needs a manual count; the counter ends
  5 above zero and `Wait` blocks forever.
- `wg.Go(func() { defer wg.Done(); out[i] = i * i })` — believing the task
  must call `Done`; `Go` already does, so the counter goes negative and panics.

### Answer

in order

### Why

`WaitGroup.Go` "calls f in a new goroutine and adds that task to the
WaitGroup. When f returns, the task is removed". It is the `Add(1)`,
`go`, `defer Done()` pattern in one call, so adding either half by hand
double-counts.

### Handle

`wg.Go` does the `Add` and the `Done`.

### Verified-output

Lines assembled into `fill`, called from `main` on `make([]int, 5)` and printed:

```
[0 1 4 9 16]
```

With decoy `wg.Add(1)` before the `wg.Go` line:

```
fatal error: all goroutines are asleep - deadlock!

goroutine 1 [sync.WaitGroup.Wait]:
sync.runtime_SemacquireWaitGroup(0x4797a4b6000?, 0xe0?)
	runtime/sema.go:114 +0x38
sync.(*WaitGroup).Wait(0x4797a496020)
	sync/waitgroup.go:206 +0xa4
main.fill({0x4797a4b6000, 0x5, 0x5})
	example/main.go:14 +0xd4
main.main()
	example/main.go:19 +0x3c
```

With the `defer wg.Done()` decoy in place of the `wg.Go` line:

```
panic: sync: negative WaitGroup counter

goroutine 36 [running]:
sync.(*WaitGroup).Add(0x380018f8e020, 0xffffffffffffffff)
	sync/waitgroup.go:118 +0x264
sync.(*WaitGroup).Done(...)
	sync/waitgroup.go:156
sync.(*WaitGroup).Go.func1.1()
	sync/waitgroup.go:256 +0x38
sync.(*WaitGroup).Go.func1()
	sync/waitgroup.go:259 +0x58
created by sync.(*WaitGroup).Go in goroutine 1
	sync/waitgroup.go:238 +0x78
panic: sync: negative WaitGroup counter [recovered, repanicked]

goroutine 37 [running]:
sync.(*WaitGroup).Go.func1.1()
	sync/waitgroup.go:251 +0x48
panic({0x1025185f8?, 0x102504030?})
	runtime/panic.go:859 +0x120
sync.(*WaitGroup).Add(0x380018f8e020, 0xffffffffffffffff)
	sync/waitgroup.go:118 +0x264
sync.(*WaitGroup).Done(...)
	sync/waitgroup.go:156
main.fill.func1()
	example/main.go:11 +0x64
sync.(*WaitGroup).Go.func1()
	sync/waitgroup.go:258 +0x48
created by sync.(*WaitGroup).Go in goroutine 1
	sync/waitgroup.go:238 +0x78
```

go version go1.27.1 darwin/arm64

## go-L2-04-goroutines-basics-q23

```yaml
id: go-L2-04-goroutines-basics-q23
skill: go
level: L2
lesson: go-L2-04-goroutines-basics
format: trace-state
title: Counted twice, waited forever
intent: [refresh, polish]
difficulty: 3
trap: true
tags: [waitgroup, waitgroup-go, deadlock]
source: https://pkg.go.dev/sync#WaitGroup.Go
last-verified: 2026-09-26
min-version: "Go 1.25"
status: verified
```

### Stem

A teammate moved log rotation to `wg.Go` but kept the old `wg.Add(len(files))`.
What is the WaitGroup counter at frame 5?

### Code

```go
package main

import (
	"fmt"
	"sync"
)

func main() {
	files := []string{"a.log", "b.log", "c.log"}
	var wg sync.WaitGroup
	wg.Add(len(files))
	for _, f := range files {
		wg.Go(func() { fmt.Println("rotated", f) })
	}
	wg.Wait()
	fmt.Println("all rotated")
}
```

### Frames

No task finishes before frame 5.

| Frame | Event | Counter |
| :---: | --- | :---: |
| 1 | `wg.Add(len(files))` returns | 3 |
| 2 | `wg.Go` for `a.log` returns | 4 |
| 3 | `wg.Go` for `b.log` returns | 5 |
| 4 | `wg.Go` for `c.log` returns | 6 |
| 5 | all three rotation tasks have returned | ? |

### Answer

3

### Why

Each `wg.Go` adds one task and removes it when the function returns, so the
three tasks take the counter from 6 back to 3, never to 0. The manual `Add(3)`
has no matching `Done`, so `wg.Wait()` blocks forever; with no other goroutine
left, the runtime reports a deadlock after all three rotations print.

### Handle

`wg.Go` counts itself; a manual `Add` beside it never drains.

### Verified-output

```
rotated c.log
rotated a.log
rotated b.log
fatal error: all goroutines are asleep - deadlock!

goroutine 1 [sync.WaitGroup.Wait]:
sync.runtime_SemacquireWaitGroup(0x104de4108?, 0x8?)
	runtime/sema.go:114 +0x38
sync.(*WaitGroup).Wait(0x678f84921d0)
	sync/waitgroup.go:206 +0xa4
main.main()
	example/main.go:15 +0x100
```

go version go1.27.1 darwin/arm64

## go-L2-04-goroutines-basics-q24

```yaml
id: go-L2-04-goroutines-basics-q24
skill: go
level: L2
lesson: go-L2-04-goroutines-basics
format: same-or-not
title: Arguments travel early
intent: [refresh, polish]
difficulty: 3
tags: [go-statement, evaluation-order, closures]
source: https://go.dev/ref/spec#Go_statements
last-verified: 2026-09-26
variant-of: go-L2-04-goroutines-basics-q09
status: verified
```

### Stem

A reviewer asks you to wrap the call in a function literal. Do A and B print
the same thing, and if not, on which line of A do they diverge?

### Code A

```go
package main

import "fmt"

func show(label string, done chan<- struct{}) {
	fmt.Println(label)
	close(done)
}

func main() {
	done := make(chan struct{})
	label := "v1"
	go show(label, done)
	label = "v2"
	<-done
}
```

### Code B

```go
package main

import "fmt"

func show(label string, done chan<- struct{}) {
	fmt.Println(label)
	close(done)
}

func main() {
	done := make(chan struct{})
	label := "v1"
	go func(l string) { show(l, done) }(label)
	label = "v2"
	<-done
}
```

### Answer

same

### Why

In both, `label` is an argument of the function the `go` statement calls, and
the spec evaluates those arguments in the calling goroutine, before
`label = "v2"`. B's literal takes `label` as a parameter instead of capturing
it, so it also receives `"v1"`. Only a closure that reads `label` itself would
differ, and would race with the reassignment.

### Handle

Arguments to a `go` call are evaluated at the `go` statement.

### Verified-output

Code A (20 runs under `-race`, identical, no race reported):

```
v1
```

Code B (20 runs under `-race`, identical, no race reported):

```
v1
```

go version go1.27.1 darwin/arm64
