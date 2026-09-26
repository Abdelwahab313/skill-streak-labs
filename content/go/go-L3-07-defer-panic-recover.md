---
lesson: go-L3-07-defer-panic-recover
title: defer, panic, recover
skill: go
track: language-core
level: L3
status: verified
version-pin: "Go 1.23+"
question-count: 12
updated: 2026-09-26
---

## go-L3-07-defer-panic-recover-q01
```yaml
id: go-L3-07-defer-panic-recover-q01
format: predict-output
difficulty: 3
tags: [defer, argument-evaluation]
source: https://go.dev/ref/spec#Defer_statements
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
	i := 0
	defer fmt.Println("deferred:", i)
	i = 42
	fmt.Println("body:", i)
}
```

### Options

- A) `body: 42` then `deferred: 42`
- B) `body: 42` then `deferred: 0`
- C) `deferred: 42` then `body: 42`
- D) `deferred: 0` then `body: 42`
### Answer

B

### Why

The spec: each time a `defer` statement executes, "the function value and
parameters to the call are evaluated as usual and saved anew but the actual
function is not invoked" — `i`'s value 0 is captured immediately; only the
*call* is postponed to function return. To observe the final value, defer a closure
that reads `i` at call time (`defer func() { fmt.Println(i) }()`).

### Why not

- A) That is the closure variant's behavior; a direct argument is a snapshot.
- C) / D) Deferred calls run at function return, always after the body's own
  prints.
## go-L3-07-defer-panic-recover-q02
```yaml
id: go-L3-07-defer-panic-recover-q02
format: predict-output
difficulty: 3
tags: [defer, lifo-order]
source: https://go.dev/ref/spec#Defer_statements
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
	for i := 0; i < 3; i++ {
		defer fmt.Print(i, " ")
	}
	fmt.Print("| ")
}
```

### Options

- A) `| 0 1 2 `
- B) `| 2 1 0 `
- C) `0 1 2 | `
- D) `2 1 0 | `
### Answer

B

### Why

Each loop iteration pushes one deferred call, with `i` evaluated at that
moment (0, 1, 2). Deferred functions execute "in the reverse order they were
deferred" when the surrounding function returns — so the body's `| ` prints
first, then the stack unwinds: 2, 1, 0.

### Why not

- A) FIFO would defeat defer's purpose (teardown in reverse of setup).
- C) / D) Defers never run before the function body finishes.
## go-L3-07-defer-panic-recover-q03
```yaml
id: go-L3-07-defer-panic-recover-q03
format: predict-output
difficulty: 4
tags: [defer, named-results, return-values]
source: https://go.dev/ref/spec#Defer_statements
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```go
package main

import "fmt"

func double() (n int) {
	defer func() { n *= 2 }()
	return 3
}

func main() {
	fmt.Println(double())
}
```

### Options

- A) `6`
- B) compile error: deferred functions may not write result parameters
- C) `3`
- D) `0`
### Answer

A

### Why

`return 3` assigns 3 to the named result `n`, *then* deferred functions run —
and the spec allows them to "access and modify the result parameters before
they are returned". The closure doubles `n` to 6, and that is what the caller
receives. This is the mechanism error-wrapping defers
(`defer func() { err = fmt.Errorf(...: %w, err) }()`) rely on.

### Why not

- B) Modifying named results in defers is explicitly sanctioned by the spec.
- C) True only for unnamed results, where the return value is already copied
  out of the deferred function's reach.
- D) `n` is assigned by the return statement before the defer runs; it is not
  zero.
## go-L3-07-defer-panic-recover-q04
```yaml
id: go-L3-07-defer-panic-recover-q04
format: mcq
difficulty: 3
tags: [recover, defer-placement]
source: https://go.dev/ref/spec#Handling_panics
last-verified: 2026-09-26
status: verified
```

### Stem

A function calls `recover()` in its ordinary body — not from a deferred
function. What does that call return?

### Options

- A) The last panic value seen anywhere in the program
- B) It panics itself: recover is illegal outside defer
- C) It blocks until a panic occurs
- D) `nil`, always — during normal execution there is no panic, and during a
  panic the body is no longer executing
### Answer

D

### Why

Recover is only meaningful on the unwinding path, and the only code that runs
while a goroutine unwinds is its deferred functions. In the normal body there
is nothing to recover (nil); once a panic starts, the body never resumes to
reach the call. Hence the spec's list: recover returns nil when the goroutine
is not panicking or recover was not called directly by a deferred function.

### Why not

- A) Panic values are per-goroutine and consumed at recovery; there is no
  global last-panic register.
- B) It is legal anywhere; it is simply useless outside a deferred call.
- C) Recover is a plain function call, never blocking.
## go-L3-07-defer-panic-recover-q05
```yaml
id: go-L3-07-defer-panic-recover-q05
format: what-breaks
difficulty: 3
tags: [defer-in-loop, resource-exhaustion, file-descriptors]
source: https://go.dev/ref/spec#Defer_statements
last-verified: 2026-09-26
status: verified
```

### Stem

A batch job processes ten thousand files in one function.

### Scenario

```go
func processAll(paths []string) error {
	for _, p := range paths {
		f, err := os.Open(p)
		if err != nil {
			return err
		}
		defer f.Close()
		scan(f)
	}
	return nil
}
```

What breaks at scale?

### Options

- A) Each Close runs at iteration end but in FIFO order, corrupting
  the scan: the runtime drains the defer queue oldest-first after
  every loop pass, so a file can be closed while `scan` is still
  reading it and the next iteration reuses its descriptor
- B) All 10,000 files stay open until `processAll` returns — defers run at
  function exit, not loop-iteration exit — so the process hits the file
  descriptor limit
- C) `defer` inside a loop is a compile error since Go 1.22
- D) Only the last file's Close runs; earlier defers are overwritten
### Answer

B

### Why

A deferred call is scheduled on the *function's* defer stack; loop iterations
add to it without draining it. Ten thousand descriptors accumulate and
`os.Open` starts failing with `too many open files`. Fixes: hoist the
per-file work into a helper function (its defer runs per call), or call
`f.Close()` explicitly at iteration end.

### Why not

- A) There is no iteration-end execution at all — that is precisely the
  misconception this pattern punishes.
- C) Loop-variable *scoping* changed in 1.22; defer semantics did not.
- D) Every defer statement pushes a distinct call; none replace earlier ones.
## go-L3-07-defer-panic-recover-q06
```yaml
id: go-L3-07-defer-panic-recover-q06
format: predict-output
difficulty: 3
tags: [recover, error-conversion, named-results]
source: https://go.dev/blog/defer-panic-and-recover
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```go
package main

import "fmt"

func safe() (err error) {
	defer func() {
		if r := recover(); r != nil {
			err = fmt.Errorf("recovered: %v", r)
		}
	}()
	panic("boom")
}

func main() {
	fmt.Println(safe())
	fmt.Println("still alive")
}
```

### Options

- A) `recovered: boom` then `still alive`
- B) `<nil>` then `still alive`
- C) The program crashes with `panic: boom`
- D) `recovered: boom` then it exits with status 2
### Answer

A

### Why

The deferred closure runs while `safe` unwinds; `recover()` returns the panic
value `"boom"` and stops the unwinding. Because `err` is a named result, the
closure converts the panic into an ordinary returned error, and `safe`
returns normally to its caller — the panic never propagates to `main`. This
is the standard panic-to-error boundary (e.g. at the top of an HTTP handler
or in `encoding/json`'s internals).

### Why not

- B) The closure assigns the named result after `recover` fires; nil would
  mean no panic occurred.
- C) Recovery inside the deferred function halts propagation entirely.
- D) Exit-status-2 crashes are for *unrecovered* panics.
## go-L3-07-defer-panic-recover-q07
```yaml
id: go-L3-07-defer-panic-recover-q07
format: mcq
difficulty: 4
tags: [goroutine-panic, program-crash, recover-scope]
source: https://go.dev/ref/spec#Handling_panics
last-verified: 2026-09-26
status: verified
```

### Stem

`main` wraps its own body in a recover, then starts a worker goroutine that
panics. What happens?

### Options

- A) Only the worker goroutine dies; the rest of the program continues
- B) `main`'s recover catches it, since main is every goroutine's ancestor
- C) The panic is queued and delivered to `main`'s recover at the next
  scheduling point: the runtime parks the panicking goroutine, hands
  the panic value to the ancestor goroutine's pending recover, and
  execution resumes there once the scheduler next runs `main`
- D) The whole program crashes — recover only works within the panicking
  goroutine's own deferred functions; another goroutine's recover is useless
### Answer

D

### Why

Panics unwind exactly one goroutine's stack; when the unwinding reaches the
top without a recover *in that goroutine's deferred calls*, the runtime
terminates the entire program (exit status 2, all-goroutine dump). Goroutines
that must survive their own panics need `defer func() { recover() ... }()` at
their own top — worker-pool libraries insert exactly that.

### Why not

- A) The "only that goroutine dies" model comes from threads in other
  runtimes; Go deliberately fails whole-process.
- B) Goroutines have no parent-child relationship at runtime; spawning
  confers nothing.
- C) There is no cross-goroutine panic delivery mechanism.
## go-L3-07-defer-panic-recover-q08
```yaml
id: go-L3-07-defer-panic-recover-q08
format: mcq
difficulty: 3
tags: [os-exit, defer-skipping, cleanup]
source: https://pkg.go.dev/os#Exit
last-verified: 2026-09-26
status: verified
```

### Stem

A CLI calls `os.Exit(1)` on fatal errors. What happens to pending deferred
functions (e.g. a `defer cleanupTempDir()`)?

### Options

- A) They run in FIFO order instead of LIFO
- B) Only defers in `main` run; library defers are skipped
- C) They do not run — `os.Exit` terminates immediately without running
  deferred calls
- D) They run, but with a 1-second deadline
### Answer

C

### Why

The docs state it flatly: "the program terminates immediately; deferred
functions are not run." Defers are a stack-unwinding mechanism, and `os.Exit`
never unwinds — it is the process equivalent of pulling the plug. The common
pattern is a `run() error` function holding all defers, with
`main` doing `if err := run(); err != nil { ...; os.Exit(1) }` after `run`'s
defers have completed. (`log.Fatal` has the same defer-skipping trap, as it
calls `os.Exit(1)`.)

### Why not

- A) Order is moot for calls that never happen.
- B) Scope is irrelevant; no deferred call runs, anywhere.
- D) No such grace period exists anywhere in the runtime.
## go-L3-07-defer-panic-recover-q09
```yaml
id: go-L3-07-defer-panic-recover-q09
format: mcq
difficulty: 4
tags: [panic-nil, go121, panic-values]
source: https://go.dev/doc/go1.21#language
last-verified: 2026-09-26
status: verified
```

### Stem

As of Go 1.21 language semantics, what does calling `panic(nil)` cause
`recover` to return?

### Options

- A) A `*runtime.PanicNilError` — the runtime converts nil panics so recover
  never returns nil for a real panic
- B) It is a compile-time error to panic with an untyped nil
- C) `nil`, making the panic indistinguishable from "no panic"
- D) The string `"nil"`
### Answer

A

### Why

Historically `panic(nil)` made `recover()` return nil, so the universal
`if r := recover(); r != nil` guard silently missed it. Go 1.21 changed the
semantics: a nil panic value becomes a `*runtime.PanicNilError`. The change
is gated on the module's go directive (older `go` lines keep old behavior via
GODEBUG `panicnil=1`), a textbook example of Go's compatibility mechanism.

### Why not

- B) It remains legal at compile time; the fix was runtime representation,
  not prohibition.
- C) That is the pre-1.21 trap this change was designed to eliminate.
- D) No stringification is involved; recover returns a typed error value.
## go-L3-07-defer-panic-recover-q10
```yaml
id: go-L3-07-defer-panic-recover-q10
format: fill-blank
difficulty: 3
tags: [recover, panic-boundary]
source: https://go.dev/blog/defer-panic-and-recover
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the standard panic boundary at the top of a worker goroutine:

### Code

```go
defer func() {
	if r := ____(); r != nil {
		log.Printf("worker panic: %v\n%s", r, debug.Stack())
	}
}()
```

### Answer

`recover`

Accepted variants: `recover` (the built-in, called with no arguments).

### Why

`recover()` inside a directly-deferred function returns the in-flight panic
value and stops the unwinding, letting the goroutine die cleanly (or loop
again) instead of taking down the process. Capturing `debug.Stack()` at that
point preserves the crash context that recovery would otherwise discard.

## go-L3-07-defer-panic-recover-q11
```yaml
id: go-L3-07-defer-panic-recover-q11
format: order-steps
difficulty: 3
tags: [panic-propagation, unwinding, control-flow]
source: https://go.dev/ref/spec#Handling_panics
last-verified: 2026-09-26
status: verified
```

### Stem

Function F calls `panic(v)`. F's caller has a deferred recover. Order what
happens next.

### Steps

- A) F's own deferred functions run (LIFO), none recovering
- B) Execution of F's remaining body stops immediately
- C) The caller's deferred function runs and its `recover()` returns `v`
- D) Unwinding stops; the caller returns normally to *its* caller
- E) F returns to its caller in a panicking state; the caller's body does not
  resume

### Answer

B, A, E, C, D

### Why

Panic is structured unwinding, not an instant abort: each frame's defers get
their turn (that is why resource cleanup still happens during a crash), and
the first deferred call that invokes `recover` captures the value and turns
the panicking return into a normal one — execution continues after that
frame returns, with its result parameters as set by the defers. No code
"resumes" at the panic site, ever.

## go-L3-07-defer-panic-recover-q12
```yaml
id: go-L3-07-defer-panic-recover-q12
format: debug-snippet
difficulty: 4
tags: [recover, indirect-call, middleware]
source: https://go.dev/ref/spec#Handling_panics
last-verified: 2026-09-26
status: verified
```

### Stem

This "recovery middleware" fails: panics still crash the process. Why?

### Code

```go
func handlePanic() {
	if r := recover(); r != nil {
		log.Printf("recovered: %v", r)
	}
}

func worker() {
	defer func() {
		handlePanic() // called by the deferred closure
	}()
	panic("boom")
}
```

### Options

- A) `log.Printf` re-panics when called during unwinding
- B) `handlePanic` must take the panic value as a parameter: recover
  only inspects state, so the deferred closure has to catch the value
  itself and pass it down as an argument before the helper can log or
  suppress it
- C) `recover` is not called *directly* by the deferred function — it is one
  call deeper — so it returns nil and the panic continues
- D) A deferred closure cannot contain function calls
### Answer

C

### Why

The spec's condition is exact: recover returns nil if it "was not called
directly by a deferred function." Here the deferred function is the anonymous
closure; `handlePanic` is a nested call, so its recover is inert. Fix:
`defer handlePanic()` — now `handlePanic` *is* the deferred function and its
direct `recover()` works. The distinction is one stack frame and the
difference between a caught panic and a crashed process.

### Why not

- A) The log package works fine during unwinding; nothing re-panics.
- B) Recover takes no arguments and finds the panic via the goroutine's
  state, not via parameters.
- D) Deferred closures may call anything; the restriction applies only to
  where `recover` itself sits.
