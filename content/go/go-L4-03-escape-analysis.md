---
lesson: go-L4-03-escape-analysis
title: Escape analysis & allocs
skill: go
track: internals-performance
level: L4
status: verified
version-pin: "Go 1.23+"
question-count: 12
updated: 2026-09-26
---

## go-L4-03-escape-analysis-q01
```yaml
id: go-L4-03-escape-analysis-q01
skill: go
level: L4
lesson: go-L4-03-escape-analysis
format: mcq
difficulty: 4
tags: [escape-analysis, stack-heap]
source: https://go.dev/doc/faq#stack_or_heap
last-verified: 2026-09-26
status: verified
```

### Stem

What question does the compiler's escape analysis answer for each
variable?

### Options

- A) Does the variable contain pointers, which are always
  heap-allocated: any local with a pointer field must be placed in
  the heap so the collector can find it, leaving only plain scalar
  values eligible for the stack
- B) Is the variable larger than the page size, requiring heap placement
- C) Is the variable exported, since exported values must be heap-shared
- D) Can the compiler prove the variable is not referenced after its
  function returns — if yes it may live on the stack, otherwise it must
  be heap-allocated
### Answer

D

### Why

The FAQ states the storage rule: Go doesn't let the *declaration* decide
placement; the compiler proves lifetimes. Anything that may outlive the
frame — or that it *cannot prove* doesn't — goes to the heap. That
conservatism is the practical point: correctness never depends on
placement, only allocation cost does.

### Why not

- A) Pointer-containing values live happily on stacks; the GC scans
  stacks precisely.
- B) Very large locals do get moved to the heap, but size is a secondary
  trigger, not the analysis's question.
- C) Exportedness is a compile-time visibility concept, invisible to the
  allocator.
## go-L4-03-escape-analysis-q02
```yaml
id: go-L4-03-escape-analysis-q02
skill: go
level: L4
lesson: go-L4-03-escape-analysis
format: command-recall
difficulty: 4
tags: [gcflags, compiler-diagnostics]
source: https://pkg.go.dev/cmd/compile
last-verified: 2026-09-26
status: verified
```

### Stem

What command makes the compiler print its escape-analysis decisions
("escapes to heap", "does not escape") while building the current
package?

### Answer

`go build -gcflags=-m`

Accepted variants: `go build -gcflags='-m'`, `go build "-gcflags=-m" .`,
adding a second `-m` (`-gcflags='-m -m'`) for verbose explanations.

### Why

`-gcflags` forwards flags to the compiler (`cmd/compile`), whose `-m`
flag prints optimization decisions — escape analysis and inlining.
Doubling the flag explains *why* something escapes, which is usually the
information you actually need when chasing an allocation.

## go-L4-03-escape-analysis-q03
```yaml
id: go-L4-03-escape-analysis-q03
skill: go
level: L4
lesson: go-L4-03-escape-analysis
format: predict-output
difficulty: 4
tags: [allocs-per-run, stack-allocation]
source: https://pkg.go.dev/testing#AllocsPerRun
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print? (Compiled normally, optimizations on.)

### Code

```go
package main

import (
	"fmt"
	"testing"
)

func main() {
	n := testing.AllocsPerRun(100, func() {
		s := make([]int, 8)
		_ = s
	})
	fmt.Println(n)
}
```

### Answer

`0`

### Why

The slice has constant size and never leaves the closure, so escape
analysis keeps its backing array on the stack — zero heap allocations,
which `AllocsPerRun` (average mallocs per invocation) reports as 0.
`-gcflags=-m` confirms: `make([]int, 8) does not escape`.

## go-L4-03-escape-analysis-q04
```yaml
id: go-L4-03-escape-analysis-q04
skill: go
level: L4
lesson: go-L4-03-escape-analysis
format: predict-output
difficulty: 4
tags: [escape-to-global, allocs-per-run]
source: https://pkg.go.dev/testing#AllocsPerRun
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
	"testing"
)

var sink *int

func main() {
	n := testing.AllocsPerRun(100, func() {
		p := new(int)
		sink = p
	})
	fmt.Println(n)
}
```

### Answer

`1`

### Why

Storing `p` into a package-level variable makes it reachable after the
closure returns, so the `new(int)` must escape to the heap — one
allocation per run. This "sink" pattern is exactly how benchmark authors
*defeat* escape analysis on purpose, to stop the optimizer from deleting
the work under test.

## go-L4-03-escape-analysis-q05
```yaml
id: go-L4-03-escape-analysis-q05
skill: go
level: L4
lesson: go-L4-03-escape-analysis
format: mcq
difficulty: 4
tags: [pointer-to-local, lifetimes]
source: https://go.dev/doc/faq#stack_or_heap
last-verified: 2026-09-26
status: verified
```

### Stem

Unlike C, returning `&localVar` from a Go function is perfectly safe.
What makes it safe?

### Options

- A) The pointer is rewritten to point at a fresh zero value
- B) Escape analysis sees the address outlive the call and allocates the
  variable on the heap instead of the stack
- C) The runtime copies the stack frame into the heap when the function
  returns
- D) Stack frames are reference-counted and freed only when no pointers
  remain
### Answer

B

### Why

The FAQ answers this directly: the compiler performs the analysis at
compile time and simply chooses heap storage for locals whose address
escapes. The idiom `return &T{...}` in constructors is built on this —
there is no dangling-pointer class of bug, only an allocation cost.

### Why not

- A) Silently changing what a pointer refers to would be memory
  corruption, not safety.
- C) Frame-copy-on-return exists in no Go implementation; placement is
  decided before the code runs (stack *growth* copies stacks, but
  that's unrelated to escapes).
- D) Stacks are contiguous per-goroutine regions, not refcounted
  objects.
## go-L4-03-escape-analysis-q06
```yaml
id: go-L4-03-escape-analysis-q06
skill: go
level: L4
lesson: go-L4-03-escape-analysis
format: what-breaks
difficulty: 4
tags: [gc-pressure, hot-path, allocation-rate]
source: https://go.dev/doc/faq#stack_or_heap
last-verified: 2026-09-26
status: verified
```

### Stem

A parser's hot loop uses a scratch buffer `buf := make([]byte, 64)`,
stack-allocated. A refactor makes the size configurable:
`buf := make([]byte, cfg.BufSize)`. Throughput drops noticeably. What
broke?

### Scenario

`cfg.BufSize` is still 64 at runtime; the function is called millions of
times per second.

### Options

- A) The make's size is no longer a compile-time constant, so the buffer
  is heap-allocated on every call — millions of allocations per second
  of new GC load
- B) Reading `cfg.BufSize` adds a cache miss per call, which accounts
  for the slowdown: the config struct sits in a cold cache line far
  from the parser's working set, so every call stalls on a
  main-memory load before the buffer can even be created
- C) The slice now escapes because config structs pin their referents
- D) Nothing about allocation changed; only branch prediction got worse
### Answer

A

### Why

A constant-size `make` that does not escape gets a stack array. For a
variable size, the compiler (since Go 1.25) reserves only a 32-byte stack
buffer and calls the heap allocator when the requested capacity exceeds
it, so a 64-byte buffer is heap-allocated *even though it never escapes*
(the `-m` output still says "does not escape"; on go1.27.1
`testing.AllocsPerRun` shows 0 turning into 1). At millions of calls
per second that's pure allocator and GC-assist tax. Hoisting the buffer
out of the loop, using a fixed-size array, or a `sync.Pool` restores it.

### Why not

- B) A field load is nanoseconds and doesn't scale with GC pressure;
  profile would show `mallocgc`, not cache stalls.
- C) Escape status didn't change — reachability is unaffected by where
  the size came from; that's the subtlety. (Below 32 bytes a variable
  size would still have stayed on the stack.)
- D) `benchstat` with `-benchmem` would show allocs/op going 0 → 1: it
  is an allocation change.
## go-L4-03-escape-analysis-q07
```yaml
id: go-L4-03-escape-analysis-q07
skill: go
level: L4
lesson: go-L4-03-escape-analysis
format: debug-snippet
difficulty: 4
tags: [sprintf, hot-path, append-apis]
source: https://pkg.go.dev/strconv#AppendInt
last-verified: 2026-09-26
status: verified
```

### Stem

`-benchmem` shows this ID formatter allocating on every call, and the
CPU profile is dominated by `fmt` machinery. Which change removes the
allocations?

### Code

```go
func formatID(buf []byte, n int64) []byte {
	s := fmt.Sprintf("id-%d", n)
	return append(buf, s...)
}
```

### Options

- A) Predeclare `var s string` outside the function
- B) Convert via `string(n)` instead of Sprintf
- C) Build directly into the caller's buffer:
  `return strconv.AppendInt(append(buf, "id-"...), n, 10)`
- D) Replace `fmt.Sprintf` with `fmt.Sprint("id-", n)` — skipping the
  format-string parsing lets the call assemble its result without any
  intermediate allocation
### Answer

C

### Why

`Sprintf` allocates its result string, and boxing `n` into its `...any`
parameter can allocate again; the string is then copied into `buf` and
discarded. The `strconv.Append*` family exists for exactly this: it
formats *into an existing byte slice* — with capacity available, zero
allocations. This callee-appends-to-caller's-buffer shape is the
standard library's own pattern for allocation-free formatting.

### Why not

- A) The allocation is Sprintf's internal result, not the variable's
  declaration site.
- B) `string(int64)` is a *rune* conversion — it produces the UTF-8
  encoding of code point `n`, a correctness bug vet flags.
- D) Same machinery, same interface boxing, same result string.
## go-L4-03-escape-analysis-q08
```yaml
id: go-L4-03-escape-analysis-q08
skill: go
level: L4
lesson: go-L4-03-escape-analysis
format: mcq
difficulty: 5
tags: [escape-causes, channels, goroutines]
source: https://go.dev/doc/faq#stack_or_heap
last-verified: 2026-09-26
status: verified
```

### Stem

A worker takes a `*Job` and only reads its fields; taking the address of
a local `Job` and passing it to a plain function call keeps it on the
stack. Which use of that same pointer forces the `Job` to the heap?

### Options

- A) Passing it to a small function the compiler inlines
- B) Comparing it to nil
- C) Passing it to a function that only dereferences and returns a field
- D) Sending the pointer on a channel to another goroutine
### Answer

D

### Why

Once the pointer crosses a channel, the receiving goroutine may hold it
after the sender's frame is gone; two goroutines never share a stack, so
the compiler cannot bound the lifetime and must heap-allocate. The same
logic applies to storing the pointer in a global, a heap object, or a
closure that outlives the frame — "who might still see this after I
return?" is the whole analysis.

### Why not

- A) Inlining is the escape-*reducer*: the callee's body is analyzed in
  the caller's context, so nothing crosses a call boundary at all.
- B) A nil comparison reads the pointer value; it creates no new
  reference with a longer lifetime.
- C) Go's escape analysis is interprocedural enough for this: a callee
  that doesn't retain the pointer doesn't force an escape (visible as
  "leaking param" annotations in `-m` output when it does).
## go-L4-03-escape-analysis-q09
```yaml
id: go-L4-03-escape-analysis-q09
skill: go
level: L4
lesson: go-L4-03-escape-analysis
format: fill-blank
difficulty: 4
tags: [compiler-directives, inlining]
source: https://pkg.go.dev/cmd/compile#hdr-Compiler_Directives
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank with the compiler directive that forbids inlining this
function — used when measuring it in isolation, since inlining changes
its escape behavior.

### Code

```go
//go:____
func parseHeader(b []byte) header {
	...
}
```

### Answer

`noinline`

### Why

`//go:noinline` is a documented compiler directive that disables
inlining for the function that follows. It matters here because an
inlined callee is escape-analyzed inside its caller — results measured
on the standalone function (allocations included) can differ from what
real call sites see, so benchmark authors pin the behavior down.

## go-L4-03-escape-analysis-q10
```yaml
id: go-L4-03-escape-analysis-q10
skill: go
level: L4
lesson: go-L4-03-escape-analysis
format: mcq
difficulty: 4
tags: [compiler-diagnostics, moved-to-heap]
source: https://go.dev/doc/faq#stack_or_heap
last-verified: 2026-09-26
status: verified
```

### Stem

`go build -gcflags=-m` prints `./server.go:42:2: moved to heap: req`.
What is the compiler telling you?

### Options

- A) The local variable `req` may be referenced beyond its function's
  lifetime, so its storage is heap-allocated instead of living in the
  frame
- B) The variable was migrated to the heap at runtime when its frame
  grew too large: the diagnostic records that a stack-growth event
  copied `req` out of the shrinking frame, and future calls will
  place it on the heap immediately to avoid repeating the move
- C) The GC decided to promote `req` after it survived a collection
- D) `req` was copied to the heap once, at package initialization
### Answer

A

### Why

"moved to heap" is the escape-analysis verdict for a declared local:
something — returning its address, capturing it in an escaping closure,
storing its pointer — may keep it alive past the return, so the
compiler allocates it on the heap from the start. It is a compile-time
placement decision; nothing "moves" at runtime, and the fix is always
at the source level (break the escaping reference), never a runtime
knob.

### Why not

- B) Stack *growth* copies the whole stack to a bigger one; individual
  variables never migrate at runtime.
- C) Survivor promotion is generational-GC vocabulary; Go's collector
  has no generations and never relocates objects.
- D) Package init has nothing to do with a function-local's placement.
## go-L4-03-escape-analysis-q11
```yaml
id: go-L4-03-escape-analysis-q11
skill: go
level: L4
lesson: go-L4-03-escape-analysis
format: predict-output
difficulty: 5
tags: [constant-size, heap-allocation, allocs-per-run]
source: https://pkg.go.dev/testing#AllocsPerRun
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
	"testing"
)

var size = 64

func main() {
	n := testing.AllocsPerRun(100, func() {
		buf := make([]byte, 64)
		_ = buf
	})
	m := testing.AllocsPerRun(100, func() {
		buf := make([]byte, size)
		_ = buf
	})
	fmt.Println(n, m)
}
```

### Answer

`0 1`

### Why

Identical lifetime, different size expression: the constant-size make is
stack-allocated (0 allocs), while `make([]byte, size)` heap-allocates
every call — even though escape analysis itself is satisfied
(`-gcflags=-m` prints "does not escape" for *both*). For a variable size
the compiler (since Go 1.25) keeps only a 32-byte stack buffer and falls
back to the heap above it, so 64 bytes allocates while `make([]byte, n)`
with `n` of 16 would not. Stack placement requires escape-free *and* a
size the compiler can bound.

## go-L4-03-escape-analysis-q12
```yaml
id: go-L4-03-escape-analysis-q12
skill: go
level: L4
lesson: go-L4-03-escape-analysis
format: command-recall
difficulty: 4
tags: [benchmem, benchmarks, allocations]
source: https://pkg.go.dev/cmd/go#hdr-Testing_flags
last-verified: 2026-09-26
status: verified
```

### Stem

What is the command to run the package's benchmarks so each result line
also reports bytes allocated and allocations per operation?

### Answer

`go test -bench=. -benchmem`

Accepted variants: `go test -bench . -benchmem`, flags in either order,
a specific `-bench=Name` pattern.

### Why

`-benchmem` adds `B/op` and `allocs/op` columns to benchmark output —
the ground truth for allocation work, where escape-analysis wins show up
as `allocs/op` dropping (0 `allocs/op` is the target for hot paths).
Equivalent per-benchmark opt-in exists as `b.ReportAllocs()`.
