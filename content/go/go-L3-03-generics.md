---
lesson: go-L3-03-generics
title: Generics
skill: go
track: language-core
level: L3
status: verified
version-pin: "Go 1.23+"
question-count: 12
updated: 2026-09-26
---

## go-L3-03-generics-q01
```yaml
id: go-L3-03-generics-q01
format: mcq
difficulty: 4
tags: [comparable, constraint-satisfaction, interfaces]
source: https://go.dev/ref/spec#Satisfying_a_type_constraint
last-verified: 2026-09-26
status: verified
```

### Stem

Given `func Keys[K comparable, V any](m map[K]V) []K`, is instantiating it
with `K = any` legal (Go 1.20+)?

### Options

- A) Only if the map is empty at instantiation time
- B) Yes — `any` satisfies `comparable`, but comparing non-comparable dynamic
  values can panic at run time
- C) No — `any` does not implement `comparable`, so it cannot be a type
  argument for it
- D) Yes, and the compiler statically rejects non-comparable dynamic values
### Answer

B

### Why

The spec distinguishes *implementing* from *satisfying* a constraint: plain
interface types like `any` are comparable (with `==`) but not *strictly*
comparable, so they don't implement `comparable` — yet since Go 1.20 they
satisfy it as type arguments. The cost is deferred safety: `==` on two
`any` values holding, say, slices panics at run time.

### Why not

- A) Instantiation is a compile-time event; map contents are irrelevant to it.
- C) That was the Go 1.18–1.19 rule; 1.20 relaxed satisfaction specifically
  for this case.
- D) The compiler cannot see dynamic types; the check moves to run time —
  that is the tradeoff the relaxation made.
## go-L3-03-generics-q02
```yaml
id: go-L3-03-generics-q02
format: mcq
difficulty: 3
tags: [tilde-approximation, underlying-types, constraints]
source: https://go.dev/ref/spec#General_interfaces
last-verified: 2026-09-26
status: verified
```

### Stem

Which type argument is accepted by the constraint `interface{ ~string }`?

### Options

- A) `fmt.Stringer`
- B) `type ID []byte`
- C) `type ID string`
- D) `*string`
### Answer

C

### Why

`~T` denotes the set of all types whose *underlying type* is `T`. The
underlying type of `type ID string` is `string`, so it is in the set. Without
the tilde, only `string` itself would be accepted — the tilde exists exactly
to admit named types over the same underlying type.

### Why not

- A) Interfaces are excluded from type sets as terms, and a `Stringer` merely
  *produces* a string.
- B) Underlying type is `[]byte`, a different type — convertibility to string
  is not membership.
- D) A pointer's underlying type is the pointer type, not `string`.
## go-L3-03-generics-q03
```yaml
id: go-L3-03-generics-q03
format: debug-snippet
difficulty: 4
tags: [tilde-approximation, compile-error, constraints]
source: https://go.dev/ref/spec#General_interfaces
last-verified: 2026-09-26
status: verified
```

### Stem

This constraint does not compile. Why?

### Code

```go
type MyInt int

type Numeric interface {
	~MyInt | ~float64
}
```

### Options

- A) Union terms may not mix integer and float types in one constraint
- B) `~` may only appear on the first term of a union
- C) `MyInt` must be exported to appear in a constraint
- D) In `~T`, the underlying type of `T` must be `T` itself; `MyInt`'s
  underlying type is `int`, so `~MyInt` is illegal
### Answer

D

### Why

The spec requires that in a `~T` term, `T`'s underlying type is itself (and
`T` may not be an interface). `~MyInt` would be redundant-or-ambiguous: the
set of types whose underlying type is `MyInt` contains only types that are
really `int` underneath. Write `~int` — that set already includes `MyInt`.

### Why not

- A) Mixed unions like `~int | ~float64` are the standard shape of numeric
  constraints (see `cmp.Ordered`).
- B) `~` is per-term; any or all terms may carry it.
- C) Export rules never apply to constraint contents within a package.
## go-L3-03-generics-q04
```yaml
id: go-L3-03-generics-q04
format: predict-output
difficulty: 3
tags: [type-inference, tilde-approximation, named-types]
source: https://go.dev/ref/spec#Type_inference
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```go
package main

import "fmt"

type Celsius float64

func Sum[T ~int | ~float64](xs []T) T {
	var s T
	for _, x := range xs {
		s += x
	}
	return s
}

func main() {
	fmt.Println(Sum([]Celsius{1.5, 2.5}))
}
```

### Options

- A) compile error: `Celsius` does not satisfy `~int | ~float64`
- B) `4.0`
- C) `4`
- D) compile error: type argument must be written explicitly, `Sum[Celsius]`
### Answer

C

### Why

`T` is inferred as `Celsius` from the slice argument; `Celsius` has underlying
type `float64`, matching `~float64`, and `+` is available because every type
in the constraint's type set supports it. `fmt.Println` formats the float64
value 4 with `%v`, which prints the shortest representation: `4`.

### Why not

- A) Would be the error only without the tilde (`int | float64`).
- B) `%v` on floats uses the shortest exact formatting (`'g'`-style), not a
  fixed decimal.
- D) Inference from function arguments handles this; explicit instantiation
  is optional here.
## go-L3-03-generics-q05
```yaml
id: go-L3-03-generics-q05
format: mcq
difficulty: 4
tags: [constraint-only-interfaces, comparable, type-sets]
source: https://go.dev/ref/spec#Interface_types
last-verified: 2026-09-26
status: verified
```

### Stem

Why does `var x comparable` fail to compile?

### Options

- A) `comparable` (and any interface embedding it or containing union/`~`
  terms) may be used only as a type constraint, never as the type of a value
- B) It compiles, but only inside generic function bodies
- C) `comparable` is a compiler builtin keyword, not a type at all
- D) Variables of interface type must name at least one method: an
  interface with an empty method set carries no dispatch table, so the
  compiler rejects declaring a value of it until the set is non-empty
### Answer

A

### Why

The spec splits interfaces into *basic* interfaces (only methods), usable
anywhere, and non-basic ones (`comparable`, unions, `~` terms), which "may
only be used as type constraints". There is no runtime representation for
*some strictly comparable type* as a value's dynamic type, so such interfaces
are compile-time-only vocabulary; go1.27.1 reports `cannot use type
comparable outside a type constraint`.

### Why not

- B) Position in a generic body changes nothing; the restriction is
  syntactic-role-based, not scope-based.
- C) It is a predeclared interface type — a real type identifier, just with a
  restricted position.
- D) `any` has zero methods and is a perfectly good variable type.
## go-L3-03-generics-q06
```yaml
id: go-L3-03-generics-q06
format: fill-blank
difficulty: 3
tags: [method-constraints, type-parameters]
source: https://go.dev/ref/spec#Type_constraints
last-verified: 2026-09-26
status: verified
```

### Stem

To call `x.String()` on values of the type parameter, the constraint must
declare that method. Fill the blank:

### Code

```go
func Stringify[T interface{ ____ }](xs []T) []string {
	out := make([]string, 0, len(xs))
	for _, x := range xs {
		out = append(out, x.String())
	}
	return out
}
```

### Answer

`String() string`

Accepted variants: `fmt.Stringer` (embedding the stdlib interface that
declares the same method).

### Why

Operations on a type parameter are limited to those supported by *every* type
in its constraint's type set; a method is callable only if the constraint
declares it. `T any` would make `x.String()` a compile error even when every
actual argument type has the method.

## go-L3-03-generics-q07
```yaml
id: go-L3-03-generics-q07
format: what-breaks
difficulty: 4
tags: [comparable, runtime-panic, map-keys]
source: https://go.dev/blog/comparable
last-verified: 2026-09-26
status: verified
```

### Stem

A generic set is instantiated with an interface element type.

### Scenario

```go
type Set[E comparable] map[E]struct{}

func (s Set[E]) Add(e E) { s[e] = struct{}{} }

s := Set[any]{}       // legal since Go 1.20
s.Add(42)             // fine
s.Add([]int{1, 2})    // ← what happens here?
```

### Options

- A) Runtime panic: hash of unhashable type (a slice is not comparable), even
  though the program compiles
- B) Compile error: `[]int` is not comparable, so `Add` rejects it
- C) `Add` returns without inserting; unhashable keys are dropped
- D) The slice is silently boxed by pointer and stored successfully
### Answer

A

### Why

`Set[any]` compiles because `any` *satisfies* `comparable` (Go 1.20 rule),
shifting the comparability check to run time. Inserting a map key whose
dynamic type is unhashable — slice, map, func — panics with
`runtime error: hash of unhashable type []int`. That deferred failure is the
documented price of allowing interface type arguments for `comparable`.

### Why not

- B) `Add` takes `E = any`; `[]int` converts to `any` fine — the static
  system has already been opted out of.
- C) Map inserts never silently drop; failure is always a panic here.
- D) Interfaces do hold pointers internally, but map hashing uses the dynamic
  type's hash, which slices don't have; nothing "boxes around" that.
## go-L3-03-generics-q08
```yaml
id: go-L3-03-generics-q08
format: mcq
difficulty: 3
tags: [instantiation, generic-types, inference]
source: https://go.dev/ref/spec#Instantiations
last-verified: 2026-09-26
status: verified
```

### Stem

`type Stack[T any] struct{ items []T }` — what is required to declare a
variable of this type?

### Options

- A) Explicit type arguments: `var s Stack[int]` — inference applies to
  function calls, not to uses of generic type names
- B) `var s Stack[any]`, then narrow it on first use
- C) Nothing: `var s Stack` infers `T` from the first push
- D) A constructor is mandatory: generic types can only be created
  through functions like `NewStack[T]()`, whose call site gives the
  compiler the evidence it needs to instantiate the type
### Answer

A

### Why

A generic type must be instantiated (given all its type arguments) wherever it
is used as a type; the spec's type inference operates on generic *function*
calls, where argument types supply evidence. A bare `Stack` names an
uninstantiated generic type and is a compile error as a variable's type.

### Why not

- B) `Stack[any]` is a specific instantiation that stores `any` values — a
  semantics change, not a workaround.
- C) There is no flow-based inference in Go's type system; "infer from later
  use" is a different language's feature.
- D) A constructor like `NewStack[T]()` is idiomatic but optional; composite
  literals `Stack[int]{}` work fine.
## go-L3-03-generics-q09
```yaml
id: go-L3-03-generics-q09
format: predict-output
difficulty: 3
tags: [generic-methods, receiver-type-parameters]
source: https://go.dev/ref/spec#Method_declarations
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```go
package main

import "fmt"

type Pair[A, B any] struct {
	a A
	b B
}

func (p Pair[A, B]) Swap() Pair[B, A] {
	return Pair[B, A]{p.b, p.a}
}

func main() {
	fmt.Println(Pair[int, string]{1, "x"}.Swap())
}
```

### Options

- A) `{1 x}`
- B) `{x 1}`
- C) compile error: a method's result may not permute the receiver's type
  parameters
- D) compile error: methods on generic types must use pointer receivers
### Answer

B

### Why

A method on a generic type redeclares the receiver's type parameters
(`Pair[A, B]`) and may use them freely in its signature — including building
a *different* instantiation `Pair[B, A]` as the result. The struct prints via
`%v` as `{x 1}`: field `a` now holds `"x"`, field `b` holds `1`.

### Why not

- A) That is the receiver's own field order pre-swap; `Swap` constructed a
  new value with the fields exchanged.
- C) Any instantiation of any visible generic type is legal in a signature;
  permutations included.
- D) Receiver kind (value vs pointer) follows the same rules as non-generic
  methods.
## go-L3-03-generics-q10
```yaml
id: go-L3-03-generics-q10
format: fill-blank
difficulty: 3
tags: [comparable, map-keys, constraints]
source: https://go.dev/ref/spec#Map_types
last-verified: 2026-09-26
status: verified
```

### Stem

A type parameter used as a map key needs the weakest constraint that permits
it. Fill the blank:

### Code

```go
func CountBy[K ____, V any](vals []V, key func(V) K) map[K]int {
	m := make(map[K]int)
	for _, v := range vals {
		m[key(v)]++
	}
	return m
}
```

### Answer

`comparable`

Accepted variants: `comparable` only — `any` fails to compile as a map key
type parameter.

### Why

Map key types must be comparable, and for a type parameter the compiler
enforces that through the constraint: `comparable` is the predeclared
interface whose type set is exactly the strictly comparable types. With
`K any` the map type `map[K]int` is rejected at compile time.

## go-L3-03-generics-q11
```yaml
id: go-L3-03-generics-q11
format: debug-snippet
difficulty: 3
tags: [operators-on-type-params, cmp-ordered]
source: https://pkg.go.dev/cmp#Ordered
last-verified: 2026-09-26
status: verified
```

### Stem

This generic `Max` fails to compile with
`invalid operation: a > b (type parameter T cannot use operator >)`. What
is the correct fix (Go 1.21+)?

### Code

```go
func Max[T any](a, b T) T {
	if a > b {
		return a
	}
	return b
}
```

### Options

- A) Add a `Less() bool` method requirement to `T any`
- B) Cast both operands to `float64` before comparing
- C) Constrain `T` with `comparable`, which enables all comparison operators
- D) Constrain `T` with `cmp.Ordered`, whose type set supports `<` and `>`
### Answer

D

### Why

An operator is available on a type parameter only if every type in the
constraint's type set supports it. `cmp.Ordered`
(`~int | ~int8 | ... | ~float64 | ~string` and friends) is the stdlib
constraint for ordered types; with it, `>` compiles. (In practice you'd call
the built-in `max` or `cmp.Compare` — but the constraint is the fix asked.)

### Why not

- A) A `Less() bool` with no argument is meaningless, and method constraints
  don't unlock operators.
- B) `T any` admits types that don't convert to `float64`; the conversion
  itself wouldn't compile.
- C) `comparable` covers only `==`/`!=` — equality, not ordering; structs are
  comparable but have no `<`.
## go-L3-03-generics-q12
```yaml
id: go-L3-03-generics-q12
format: mcq
difficulty: 4
tags: [iterators, iter-seq, range-over-func]
source: https://pkg.go.dev/iter#Seq
last-verified: 2026-09-26
status: verified
```

### Stem

Go 1.23 introduced range-over-func iterators. What is the definition of
`iter.Seq[V]`?

### Options

- A) `type Seq[V any] chan V`
- B) `type Seq[V any] interface{ Next() (V, bool) }`
- C) `type Seq[V any] func(yield func(V) bool)`
- D) `type Seq[V any] func() (V, error)`
### Answer

C

### Why

`iter.Seq[V]` is a *push* iterator: a function that calls `yield` once per
element and must stop when `yield` returns false (the consumer broke out of
its `range` loop). `for v := range seq` compiles into exactly that callback
protocol. Two-value iteration uses `iter.Seq2[K, V]` with
`yield func(K, V) bool`.

### Why not

- A) Channel-based iteration predates 1.23 as a pattern but costs goroutines
  and doesn't stop cleanly on early break — the problem `iter` solves.
- B) The Next-method style is the classic *pull* iterator (what
  `iter.Pull` converts a `Seq` into); it is not the range-over-func type.
- D) Iteration termination is signaled by `yield`'s bool, not by errors.
