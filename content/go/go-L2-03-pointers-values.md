---
lesson: go-L2-03-pointers-values
title: Pointers vs values
skill: go
track: language-core
level: L2
status: verified
version-pin: "Go 1.23"
question-count: 12
updated: 2026-09-26
---

## go-L2-03-pointers-values-q01
```yaml
id: go-L2-03-pointers-values-q01
skill: go
level: L2
lesson: go-L2-03-pointers-values
format: mcq
difficulty: 2
tags: [address-operator, pointers]
source: https://go.dev/ref/spec#Address_operators
last-verified: 2026-09-26
status: verified
```

### Stem

Given `x := 5`, what does the expression `&x` evaluate to?

### Options

- A) A reference that keeps `x` alive but cannot be stored
- B) A copy of `x` marked as shared
- C) The numeric address of `x` as a `uintptr`
- D) A value of type `*int` — the address of `x`
### Answer

D

### Why

`&` yields a typed pointer to its addressable operand: `&x` has type `*int`
and dereferencing it (`*p`) reads or writes `x`. Pointers are ordinary,
storable, comparable values.

### Why not

- A) C++-reference thinking; Go pointers are first-class values you can
  store in structs, maps, and slices.
- B) There is no copy; the entire point is aliasing the original variable.
- C) `uintptr` conversions live in `unsafe`; `&` stays in the typed world.
## go-L2-03-pointers-values-q02
```yaml
id: go-L2-03-pointers-values-q02
skill: go
level: L2
lesson: go-L2-03-pointers-values
format: predict-output
difficulty: 2
tags: [pointers, dereference, mutation]
source: https://go.dev/ref/spec#Address_operators
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```go
package main

import "fmt"

func inc(p *int) {
	*p++
}

func main() {
	x := 1
	inc(&x)
	fmt.Println(x)
}
```

### Answer

`2`

### Why

`inc` receives a copy of the *pointer*, but both copies address the same
variable; `*p++` increments the pointee, so the caller's `x` becomes 2.

## go-L2-03-pointers-values-q03
```yaml
id: go-L2-03-pointers-values-q03
skill: go
level: L2
lesson: go-L2-03-pointers-values
format: mcq
difficulty: 2
tags: [pointer-arithmetic, compile-errors]
source: https://go.dev/doc/faq#no_pointer_arithmetic
last-verified: 2026-09-26
status: verified
```

### Stem

`p` has type `*int`. What does the expression `p + 1` do?

### Options

- A) Fails to compile — Go has no pointer arithmetic
- B) Converts `p` to `unsafe.Pointer` and offsets it
- C) Panics at runtime with an invalid-address error
- D) Yields a pointer to the next `int` in memory
### Answer

A

### Why

The FAQ states pointer arithmetic was deliberately omitted: it removes a
class of memory bugs and helps garbage collection. Walking memory requires
slices/indices — or an explicit, opt-in `unsafe.Pointer` dance.

### Why not

- B) Conversions to `unsafe.Pointer` are never implicit; you must write them.
- C) There is nothing to run — rejection happens at compile time.
- D) C semantics; the operation doesn't exist in Go's type system.
## go-L2-03-pointers-values-q04
```yaml
id: go-L2-03-pointers-values-q04
skill: go
level: L2
lesson: go-L2-03-pointers-values
format: mcq
difficulty: 2
tags: [selectors, auto-dereference]
source: https://go.dev/ref/spec#Selectors
last-verified: 2026-09-26
status: verified
```

### Stem

`p` has type `*T` for a struct type `T` with field `n`. What is `p.n`
shorthand for?

### Options

- A) A copy of field `n` that cannot be assigned to
- B) `p->n`, a distinct pointer-access operator
- C) Nothing — accessing fields through a pointer requires a method
- D) `(*p).n` — the selector dereferences the pointer automatically
### Answer

D

### Why

Selectors see through one level of pointer: for `p` of type `*T`, `p.n` is
defined as `(*p).n`, for both reads and writes. That is why Go needs no `->`
operator.

### Why not

- A) `p.n = 5` is legal — the pointee is addressable, so the field is
  assignable.
- B) `->` is C/C++; Go's single `.` covers both cases.
- C) Field access never requires methods.
## go-L2-03-pointers-values-q05
```yaml
id: go-L2-03-pointers-values-q05
skill: go
level: L2
lesson: go-L2-03-pointers-values
format: debug-snippet
difficulty: 2
tags: [nil-pointer, runtime-panics]
source: https://go.dev/ref/spec#Run_time_panics
last-verified: 2026-09-26
status: verified
```

### Stem

This program crashes with `panic: runtime error: invalid memory address or
nil pointer dereference`. Why?

### Code

```go
package main

import "fmt"

type conf struct{ addr string }

func main() {
	var c *conf
	fmt.Println(c.addr)
}
```

### Options

- A) `fmt.Println` cannot format struct fields directly
- B) Structs behind pointers must be created with `make` first —
  `var c *conf` only declares the pointer, and until `make(conf)`
  allocates the struct there is nothing for the selector to reach
- C) `c` is a nil pointer — the field selector dereferences it; initialize
  with `c := &conf{}` (or check for nil) first
- D) `addr` is unexported, so it cannot be printed
### Answer

C

### Why

The zero value of `*conf` is nil; `c.addr` means `(*c).addr`, and
dereferencing nil is a run-time panic. Pointers need a pointee — from `&`,
`new`, or a composite literal — before field access.

### Why not

- A) `Println` happily formats any value; it never gets the chance here.
- B) `make` is for slices, maps, and channels only; structs use `new` or
  `&T{}`.
- D) Unexportedness restricts other *packages*; within `main` it is fine.
## go-L2-03-pointers-values-q06
```yaml
id: go-L2-03-pointers-values-q06
skill: go
level: L2
lesson: go-L2-03-pointers-values
format: predict-output
difficulty: 2
tags: [slices, pass-by-value, aliasing]
source: https://go.dev/doc/faq#pass_by_value
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```go
package main

import "fmt"

func fill(s []int) {
	s[0] = 9
}

func main() {
	a := []int{1, 2}
	fill(a)
	fmt.Println(a[0])
}
```

### Answer

`9`

### Why

The slice *header* is copied on the call, but the copy points at the same
backing array — element writes through the copy are visible to the caller.
Everything in Go is passed by value; for slices, the value contains a
pointer.

## go-L2-03-pointers-values-q07
```yaml
id: go-L2-03-pointers-values-q07
skill: go
level: L2
lesson: go-L2-03-pointers-values
format: predict-output
difficulty: 3
tags: [slices, append, pass-by-value]
source: https://go.dev/blog/slices
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```go
package main

import "fmt"

func add(s []int) {
	s = append(s, 3)
}

func main() {
	a := make([]int, 0, 4)
	add(a)
	fmt.Println(len(a))
}
```

### Answer

`0`

### Why

`append` returned a longer slice header, but it was assigned to `add`'s
local copy `s`; the caller's header `a` still has length 0 (even though the
element landed in the shared backing array, it is beyond `a`'s length).
Functions that grow a slice must return it — or take `*[]int`.

## go-L2-03-pointers-values-q08
```yaml
id: go-L2-03-pointers-values-q08
skill: go
level: L2
lesson: go-L2-03-pointers-values
format: fill-blank
difficulty: 2
tags: [new, allocation]
source: https://go.dev/ref/spec#Allocation
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank with the built-in that allocates a zeroed `int` and yields a
pointer to it.

### Code

```go
p := ____(int) // p has type *int, *p == 0
```

### Answer

`new`

### Why

`new(T)` allocates storage for a zero-valued `T` and returns its address
(`*T`). For structs, `&T{}` is the more common spelling of the same result.

## go-L2-03-pointers-values-q09
```yaml
id: go-L2-03-pointers-values-q09
skill: go
level: L2
lesson: go-L2-03-pointers-values
format: mcq
difficulty: 2
tags: [new, allocation, zero-values]
source: https://go.dev/ref/spec#Allocation
last-verified: 2026-09-26
status: verified
```

### Stem

For a struct type `T`, what does `new(T)` return?

### Options

- A) `nil`, until the struct is first assigned
- B) A `*T` pointing at a `T` whose fields are all zero values
- C) A `T` value with all fields zeroed
- D) A `*T` pointing at uninitialized memory
### Answer

B

### Why

`new` allocates, zeroes, and returns the address — equivalent to `&T{}` for
struct types. The zero-value guarantee means the result is immediately
usable.

### Why not

- A) `new` cannot fail into nil; it always yields a valid pointer.
- C) `new` always returns a pointer; a plain zero value is just `var t T`.
- D) malloc semantics; Go never hands out uninitialized memory.
## go-L2-03-pointers-values-q10
```yaml
id: go-L2-03-pointers-values-q10
skill: go
level: L2
lesson: go-L2-03-pointers-values
format: what-breaks
difficulty: 3
tags: [escape-analysis, dangling-pointers, stack-heap]
source: https://go.dev/doc/faq#stack_or_heap
last-verified: 2026-09-26
status: verified
```

### Stem

A constructor returns the address of a local variable. A reviewer coming
from C flags it as a dangling-pointer bug. What actually happens when
callers use the returned pointer?

### Scenario

```go
func newBuffer() *bytes.Buffer {
	var b bytes.Buffer
	return &b
}
```

### Options

- A) A runtime panic on the caller's first dereference
- B) Nothing breaks — escape analysis heap-allocates `b` because its address
  escapes; the pointer stays valid as long as it is referenced
- C) Undefined behavior once the stack frame is reused: the pointer
  keeps working until a later call overwrites `newBuffer`'s frame,
  after which reads return whatever bytes now occupy that memory
- D) A compile error: cannot return the address of a local
### Answer

B

### Why

The FAQ is explicit: "Each variable in Go exists as long as there are
references to it." When the compiler cannot prove a local is unreferenced
after the return, it allocates it on the garbage-collected heap "to avoid
dangling pointer errors". Storage validity is decided by reachability, not by
scope — this constructor shape is idiomatic Go.

### Why not

- A) The pointer targets a live heap object; there is nothing invalid to
  trip on.
- C) C stack-frame semantics; Go's escape analysis removes exactly this
  hazard.
- D) The construct is legal and pervasive (`return &T{...}`).
## go-L2-03-pointers-values-q11
```yaml
id: go-L2-03-pointers-values-q11
skill: go
level: L2
lesson: go-L2-03-pointers-values
format: predict-output
difficulty: 2
tags: [range, value-copies, mutation]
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

type item struct{ n int }

func main() {
	items := []item{{1}, {2}}
	for _, it := range items {
		it.n *= 10
	}
	fmt.Println(items[0].n)
}
```

### Answer

`1`

### Why

The range iteration variable `it` is a *copy* of each element; mutating it
never touches the slice. To mutate in place, index the slice
(`items[i].n *= 10`) or store pointers.

## go-L2-03-pointers-values-q12
```yaml
id: go-L2-03-pointers-values-q12
skill: go
level: L2
lesson: go-L2-03-pointers-values
format: fill-blank
difficulty: 2
tags: [dereference, pointers, assignment]
source: https://go.dev/ref/spec#Address_operators
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so `reset` sets the caller's variable to zero through the
pointer.

### Code

```go
func reset(p *int) {
	____ = 0
}
```

### Answer

`*p`

### Why

Assigning through a pointer requires dereferencing with `*`: `*p = 0` writes
the pointee. Writing `p = 0` wouldn't compile (and rebinding `p` would only
change the local copy anyway).
