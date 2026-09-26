---
lesson: go-L1-05-functions-methods
title: Functions & methods
skill: go
track: language-core
level: L1
status: verified
version-pin: "Go 1.23"
question-count: 12
updated: 2026-09-26
---

## go-L1-05-functions-methods-q01
```yaml
id: go-L1-05-functions-methods-q01
skill: go
level: L1
lesson: go-L1-05-functions-methods
format: mcq
difficulty: 1
tags: [multiple-returns, function-signatures]
source: https://go.dev/ref/spec#Function_types
last-verified: 2026-09-26
status: verified
```

### Stem

What does the signature `func f() (int, error)` declare?

### Options

- A) A function returning two values: an `int` and an `error`
- B) A function returning an `int` or an `error`, whichever applies
- C) Two overloaded variants of `f`, one per return type
- D) A function returning a single tuple object of type `(int, error)`
### Answer

A

### Why

Go functions can return multiple values directly; the parenthesized result
list declares each one. Callers receive them in a multiple assignment
(`v, err := f()`) — there is no tuple type to unpack.

### Why not

- B) Union/either types don't exist in Go; both values are always returned.
- C) Go has no function overloading in any form.
- D) Python/Rust tuple thinking; Go has no first-class tuple values.
## go-L1-05-functions-methods-q02
```yaml
id: go-L1-05-functions-methods-q02
skill: go
level: L1
lesson: go-L1-05-functions-methods
format: predict-output
difficulty: 2
tags: [named-returns, return-statements]
source: https://go.dev/ref/spec#Return_statements
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```go
package main

import "fmt"

func split(n int) (a, b int) {
	a = n / 2
	b = n - a
	return
}

func main() {
	fmt.Println(split(5))
}
```

### Answer

`2 3`

### Why

`a` and `b` are named result parameters — ordinary variables initialized to
zero. A bare `return` returns their current values: `a = 5/2 = 2` (integer
division truncates) and `b = 5-2 = 3`.

## go-L1-05-functions-methods-q03
```yaml
id: go-L1-05-functions-methods-q03
skill: go
level: L1
lesson: go-L1-05-functions-methods
format: fill-blank
difficulty: 2
tags: [variadic, function-signatures]
source: https://go.dev/ref/spec#Function_types
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so `sum` accepts any number of `int` arguments
(`sum(1, 2, 3)`).

### Code

```go
func sum(nums ____int) int {
	total := 0
	for _, n := range nums {
		total += n
	}
	return total
}
```

### Answer

`...`

### Why

Prefixing the final parameter's type with `...` makes the function variadic;
inside the body, `nums` is a `[]int` holding all trailing arguments.

## go-L1-05-functions-methods-q04
```yaml
id: go-L1-05-functions-methods-q04
skill: go
level: L1
lesson: go-L1-05-functions-methods
format: mcq
difficulty: 2
tags: [pointer-receivers, methods, mutation]
source: https://go.dev/doc/effective_go#pointers_vs_values
last-verified: 2026-09-26
status: verified
```

### Stem

A `Counter` method must increment a field so that callers see the change.
Which receiver do you declare?

### Options

- A) Either — Go automatically propagates receiver changes back
- B) A value receiver plus a `return c` at the end
- C) A value receiver: `func (c Counter) Inc()`
- D) A pointer receiver: `func (c *Counter) Inc()`
### Answer

D

### Why

A value receiver gets a copy of the struct; mutations die with the copy. A
pointer receiver operates on the caller's value, so the increment persists —
this is the rule Effective Go states: value methods can't modify the
receiver, pointer methods can.

### Why not

- A) The auto `&`/`*` sugar is for *calling* methods, not for propagating
  copies back.
- B) Returning the modified copy works only if every caller remembers to
  reassign; it changes the API, not the receiver semantics.
- C) Compiles fine but silently increments a copy — the classic no-op-method
  bug.
## go-L1-05-functions-methods-q05
```yaml
id: go-L1-05-functions-methods-q05
skill: go
level: L1
lesson: go-L1-05-functions-methods
format: debug-snippet
difficulty: 2
tags: [variadic, slice-spread, compile-errors]
source: https://go.dev/ref/spec#Calls
last-verified: 2026-09-26
status: verified
```

### Stem

This fails to compile with `cannot use vals (variable of type []int) as int
value`. What is the fix?

### Code

```go
package main

import "fmt"

func sum(nums ...int) int {
	t := 0
	for _, n := range nums {
		t += n
	}
	return t
}

func main() {
	vals := []int{1, 2}
	fmt.Println(sum(vals))
}
```

### Options

- A) Change the call to `sum(&vals)`
- B) Convert the slice to an array first: `sum([2]int(vals))`
- C) Spread the slice into the variadic parameter: `sum(vals...)`
- D) Variadic functions cannot accept values that live in a slice
### Answer

C

### Why

A variadic call either lists elements individually or passes an existing
slice followed by `...`, which forwards it as the variadic slice directly.
Without `...`, `vals` is treated as a single `int` argument and fails type
checking.

### Why not

- A) Pointers don't enter into variadic passing at all.
- B) Slice-to-array conversion exists (Go 1.20+) but produces an array,
  which is still not an `int` argument list.
- D) Backwards — the `slice...` form exists precisely for this.
## go-L1-05-functions-methods-q06
```yaml
id: go-L1-05-functions-methods-q06
skill: go
level: L1
lesson: go-L1-05-functions-methods
format: predict-output
difficulty: 2
tags: [closures, function-literals]
source: https://go.dev/ref/spec#Function_literals
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```go
package main

import "fmt"

func counter() func() int {
	n := 0
	return func() int {
		n++
		return n
	}
}

func main() {
	c := counter()
	c()
	fmt.Println(c())
}
```

### Answer

`2`

### Why

Function literals are closures: the returned function captures the variable
`n` itself (not a copy), and `n` survives as long as the closure does. Two
calls increment the same `n`: 1, then 2.

## go-L1-05-functions-methods-q07
```yaml
id: go-L1-05-functions-methods-q07
skill: go
level: L1
lesson: go-L1-05-functions-methods
format: debug-snippet
difficulty: 2
tags: [multiple-returns, assignment-mismatch, compile-errors]
source: https://go.dev/ref/spec#Assignment_statements
last-verified: 2026-09-26
status: verified
```

### Stem

This fails to compile with `assignment mismatch: 1 variable but div returns
2 values`. What is the fix?

### Code

```go
package main

import "fmt"

func div(a, b int) (int, error) {
	if b == 0 {
		return 0, fmt.Errorf("divide by zero")
	}
	return a / b, nil
}

func main() {
	q := div(10, 2)
	fmt.Println(q)
}
```

### Options

- A) Mark the error return `optional` in the signature
- B) Receive both results: `q, err := div(10, 2)` (use `_` for a result you
  truly don't need)
- C) Wrap the call: `q := int(div(10, 2))`
- D) Call it as `q := div(10, 2)[0]` — the multi-value result forms a
  tuple that supports indexing to select the one element you want
### Answer

B

### Why

Multi-value returns must be consumed in full: the assignment's left side
needs exactly as many operands as the function returns. The blank
identifier exists for the ones you discard — though discarding errors should
be deliberate, not habitual.

### Why not

- A) Go has no optional/ignored result annotations.
- C) Conversions take one value; you can't convert away a result count
  mismatch.
- D) Results are not an indexable tuple value.
## go-L1-05-functions-methods-q08
```yaml
id: go-L1-05-functions-methods-q08
skill: go
level: L1
lesson: go-L1-05-functions-methods
format: fill-blank
difficulty: 1
tags: [blank-identifier, multiple-returns]
source: https://go.dev/ref/spec#Blank_identifier
last-verified: 2026-09-26
status: verified
```

### Stem

You need only the error from this call. Fill the blank so the integer result
is discarded.

### Code

```go
____, err := strconv.Atoi("42")
```

### Answer

`_`

### Why

The blank identifier `_` legally absorbs any value without declaring a
variable, so the unused-variable rule is not triggered while the multi-value
assignment arity still matches.

## go-L1-05-functions-methods-q09
```yaml
id: go-L1-05-functions-methods-q09
skill: go
level: L1
lesson: go-L1-05-functions-methods
format: mcq
difficulty: 2
tags: [method-declarations, receiver-types]
source: https://go.dev/ref/spec#Method_declarations
last-verified: 2026-09-26
status: verified
```

### Stem

On which types may you declare a method?

### Options

- A) Struct types only
- B) Named types defined in the same package (and pointers to them)
- C) Struct and interface types only
- D) Any type, including types imported from other packages
### Answer

B

### Why

A method's receiver base type must be a type defined in the same package as
the method (and not itself a pointer or interface type). That is why you can
write methods on `type Celsius float64` but not directly on `float64` or on
`time.Time` from your own package.

### Why not

- A) Methods on defined non-struct types (`type ID string`) are common and
  legal.
- C) Interfaces *declare* method sets; you cannot attach method bodies to
  them.
- D) Extending foreign types is Ruby/C#-extension-method thinking; Go
  requires wrapping or embedding instead.
## go-L1-05-functions-methods-q10
```yaml
id: go-L1-05-functions-methods-q10
skill: go
level: L1
lesson: go-L1-05-functions-methods
format: predict-output
difficulty: 1
tags: [pass-by-value, parameters]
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

func bump(n int) {
	n++
}

func main() {
	x := 1
	bump(x)
	fmt.Println(x)
}
```

### Answer

`1`

### Why

Go passes every argument by value: `bump` increments its own copy of `x`.
For the caller to observe the change, the function must take `*int` and the
caller pass `&x`.

## go-L1-05-functions-methods-q11
```yaml
id: go-L1-05-functions-methods-q11
skill: go
level: L1
lesson: go-L1-05-functions-methods
format: mcq
difficulty: 2
tags: [overloading, redeclaration]
source: https://go.dev/doc/faq#overloading
last-verified: 2026-09-26
status: verified
```

### Stem

One package declares two functions named `parse`, one taking a `string` and
one taking `[]byte`. What happens?

### Options

- A) The later declaration silently replaces the earlier one
- B) The compiler picks the right one at each call site by argument type
- C) A compile error: `parse` redeclared in this block
- D) It compiles if the two also differ in return type
### Answer

C

### Why

Go deliberately omits function overloading — the FAQ calls dispatch on
multiple signatures "confusing and fragile in practice". Within a package,
each function name may be declared once (methods differ: the receiver type
namespaces them).

### Why not

- A) Shadowing applies to nested scopes, never to two package-level
  declarations.
- B) That is C++/Java overload resolution, which Go's designers rejected.
- D) Return types don't participate in any disambiguation; the name clash is
  the error.
## go-L1-05-functions-methods-q12
```yaml
id: go-L1-05-functions-methods-q12
skill: go
level: L1
lesson: go-L1-05-functions-methods
format: fill-blank
difficulty: 1
tags: [method-declarations, value-receivers]
source: https://go.dev/ref/spec#Method_declarations
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank to declare `Name` as a method with a **value** receiver on
`client`.

### Code

```go
type client struct{ name string }

func (c ____) Name() string {
	return c.name
}
```

### Answer

`client` (a pointer receiver would be `*client`; the stem asks for the value
form)

### Why

The receiver section `(c client)` binds the method to type `client` with the
receiver passed as a copy — appropriate here because `Name` only reads the
struct.
