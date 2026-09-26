---
lesson: go-L2-01-interfaces
title: Interfaces
skill: go
track: language-core
level: L2
status: verified
version-pin: "Go 1.23"
question-count: 12
updated: 2026-09-26
---

## go-L2-01-interfaces-q01
```yaml
id: go-L2-01-interfaces-q01
skill: go
level: L2
lesson: go-L2-01-interfaces
format: mcq
difficulty: 2
tags: [implicit-satisfaction, interfaces]
source: https://go.dev/ref/spec#Implementing_an_interface
last-verified: 2026-09-26
status: verified
```

### Stem

How does a Go type declare that it implements an interface?

### Options

- A) By registering the mapping in an `init` function
- B) By embedding the interface type in the struct
- C) It doesn't — satisfaction is implicit: having the methods is enough
- D) With an `implements` clause in the type declaration, listing
  every interface the type promises to satisfy
### Answer

C

### Why

The spec defines implementation structurally: a type implements an interface
when its method set contains the interface's methods. No declaration links
the two, which lets packages satisfy interfaces they have never heard of.

### Why not

- A) Registration patterns exist for plugins, but the type system never
  needs one.
- B) Embedding an interface in a struct does promote its methods, but that
  is the same implicit rule at work, not a declaration: the struct now holds
  an interface *value*, and calls through a nil embedded value panic.
- D) Java/TypeScript syntax; Go has no `implements` keyword.
## go-L2-01-interfaces-q02
```yaml
id: go-L2-01-interfaces-q02
skill: go
level: L2
lesson: go-L2-01-interfaces
format: predict-output
difficulty: 3
tags: [typed-nil, nil-interface, error]
source: https://go.dev/doc/faq#nil_error
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```go
package main

import "fmt"

type myErr struct{}

func (*myErr) Error() string { return "boom" }

func fail() error {
	var e *myErr
	return e
}

func main() {
	fmt.Println(fail() == nil)
}
```

### Answer

`false`

### Why

The returned interface value has a dynamic type (`*myErr`) and a nil dynamic
value. An interface compares equal to `nil` only when *both* type and value
are nil — so this "typed nil" makes `err == nil` fail, the FAQ's canonical
reason to return the literal `nil` for success, declared as `error`.

## go-L2-01-interfaces-q03
```yaml
id: go-L2-01-interfaces-q03
skill: go
level: L2
lesson: go-L2-01-interfaces
format: mcq
difficulty: 2
tags: [type-assertions, runtime-panics]
source: https://go.dev/ref/spec#Type_assertions
last-verified: 2026-09-26
status: verified
```

### Stem

`i` is an `any` holding an `int`. What does the single-result assertion
`v := i.(string)` do at runtime?

### Options

- A) Fails at compile time because the types differ
- B) Converts the int to its decimal string form
- C) Panics: interface conversion — int is not string
- D) Sets `v` to `""` and continues
### Answer

C

### Why

A one-result type assertion asserts the dynamic type; when it doesn't hold,
the spec mandates a run-time panic. The two-result form `v, ok := i.(string)`
is the non-panicking variant.

### Why not

- A) The compiler can't know an `any`'s dynamic type; an assertion fails at
  compile time only when the asserted concrete type cannot implement the
  operand's interface type.
- B) Assertions never convert; `strconv.Itoa` does that job.
- D) That is the comma-ok form's behavior (zero value plus `ok == false`).
## go-L2-01-interfaces-q04
```yaml
id: go-L2-01-interfaces-q04
skill: go
level: L2
lesson: go-L2-01-interfaces
format: fill-blank
difficulty: 2
tags: [type-switch, interfaces]
source: https://go.dev/ref/spec#Type_switches
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank to make this a type switch over the dynamic type of `i`.

### Code

```go
switch v := i.(____) {
case int:
	fmt.Println("int", v)
case string:
	fmt.Println("string", v)
default:
	fmt.Println("other")
}
```

### Answer

`type`

### Why

The keyword `type` inside the assertion syntax (`i.(type)`) is only legal in
a switch guard; each case then tests a candidate dynamic type, and `v` takes
that case's type within its clause.

## go-L2-01-interfaces-q05
```yaml
id: go-L2-01-interfaces-q05
skill: go
level: L2
lesson: go-L2-01-interfaces
format: debug-snippet
difficulty: 3
tags: [method-sets, pointer-receivers, compile-errors]
source: https://go.dev/ref/spec#Method_sets
last-verified: 2026-09-26
status: verified
```

### Stem

This fails to compile: `user does not implement notifier (method notify has
pointer receiver)`. What is the fix?

### Code

```go
package main

type notifier interface{ notify() }

type user struct{ name string }

func (u *user) notify() {}

func main() {
	var n notifier = user{name: "ana"}
	_ = n
}
```

### Options

- A) Change the interface method to `notify() error` so its signature
  matches the pointer-receiver declaration the compiler is checking
  the type against
- B) Assign a pointer: `var n notifier = &user{name: "ana"}` — the method
  set of `user` (value) excludes pointer-receiver methods
- C) Add `implements notifier` to the `user` declaration
- D) Export `notify` so the interface can see it
### Answer

B

### Why

The method set of value type `user` contains only value-receiver methods;
`*user`'s method set contains both. Since `notify` has receiver `*user`,
only `*user` satisfies `notifier` — hence assigning `&user{...}` compiles.

### Why not

- A) The signature already matches; the mismatch is receiver kind, not
  return type.
- C) No such syntax exists; satisfaction is implicit.
- D) Exportedness matters across packages; both types are in `main` here.
## go-L2-01-interfaces-q06
```yaml
id: go-L2-01-interfaces-q06
skill: go
level: L2
lesson: go-L2-01-interfaces
format: what-breaks
difficulty: 3
tags: [api-compatibility, interfaces]
source: https://go.dev/blog/module-compatibility
last-verified: 2026-09-26
status: verified
```

### Stem

You maintain a library that exports `type Store interface { Get(k string)
([]byte, error) }`, implemented by many external users. In the next minor
release you add a second method, `Delete(k string) error`, to the interface.
What breaks?

### Scenario

The change ships in v1.5.0; downstream modules run `go get -u` and rebuild.

### Options

- A) Nothing — types satisfy the methods they have; the new method is
  optional
- B) Only code using reflection on `Store` breaks
- C) Builds succeed — implementations still carry the methods they
  had — but any call to `Delete` on an old implementation panics at
  runtime with a missing-method error, surfacing only when that code
  path actually runs
- D) Every external type that implemented `Store` stops satisfying it —
  downstream code fails to compile wherever those types are used as a
  `Store`
### Answer

D

### Why

Implicit satisfaction cuts both ways: growing an interface's method set
shrinks the set of types that implement it, instantly and at compile time.
This is why the compatibility guidance is to add new interfaces (or provide
an extension-interface + type-assertion path) rather than widen exported
ones.

### Why not

- A) There are no optional interface methods; satisfaction is
  all-or-nothing.
- B) Reflection users notice too, but the primary damage is ordinary
  compilation.
- C) Missing methods are unrepresentable at runtime — the assignment is
  rejected before a binary exists.
## go-L2-01-interfaces-q07
```yaml
id: go-L2-01-interfaces-q07
skill: go
level: L2
lesson: go-L2-01-interfaces
format: mcq
difficulty: 2
tags: [interface-embedding, method-sets]
source: https://go.dev/ref/spec#Embedded_interfaces
last-verified: 2026-09-26
status: verified
```

### Stem

`io.ReadWriter` is declared by embedding `io.Reader` and `io.Writer`. What
method set does that give it?

### Options

- A) The union: a type must provide both `Read` and `Write` to satisfy it
- B) The intersection: only methods the two interfaces share
- C) Two anonymous fields whose methods must be forwarded explicitly
  before callers can reach them
- D) A choice: providing either `Read` or `Write` satisfies it
### Answer

A

### Why

Embedding an interface adds all of its methods to the embedding interface —
the combined interface demands every method of every embedded one. This
composition is how the io package builds its vocabulary
(`ReadWriteCloser`, etc.).

### Why not

- B) Intersection would make composition useless; nothing works that way in
  Go interfaces.
- C) Anonymous fields with forwarding describe *struct* embedding, not
  interface embedding.
- D) Either-or is union-*type* thinking (`A | B` in constraints), not
  interface embedding.
## go-L2-01-interfaces-q08
```yaml
id: go-L2-01-interfaces-q08
skill: go
level: L2
lesson: go-L2-01-interfaces
format: predict-output
difficulty: 2
tags: [type-switch, default-case]
source: https://go.dev/ref/spec#Type_switches
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```go
package main

import "fmt"

func describe(i any) string {
	switch i.(type) {
	case int:
		return "int"
	case string:
		return "string"
	}
	return "other"
}

func main() {
	fmt.Println(describe(true))
}
```

### Answer

`other`

### Why

The dynamic type `bool` matches neither case, so the switch falls through to
the code after it and `describe` returns "other". A type switch matches
exact dynamic types (or interface satisfaction), never "truthy" values.

## go-L2-01-interfaces-q09
```yaml
id: go-L2-01-interfaces-q09
skill: go
level: L2
lesson: go-L2-01-interfaces
format: mcq
difficulty: 3
tags: [interface-internals, dynamic-type]
source: https://go.dev/blog/laws-of-reflection
last-verified: 2026-09-26
status: verified
```

### Stem

What does an interface variable store internally?

### Options

- A) A pair: the concrete (dynamic) type and the concrete value
- B) Only a pointer to a virtual method table
- C) The concrete value alone; the type is erased at compile time
- D) A copy of every method of the concrete type
### Answer

A

### Why

"The Laws of Reflection" describes an interface value as a (value, type)
pair — the concrete value assigned to it plus its full type descriptor. That
pair is what type assertions, type switches, and reflection read back; it is
also why a typed nil is not equal to nil.

### Why not

- B) Method dispatch data exists, but without the stored dynamic type,
  assertions and reflection would be impossible.
- C) Type erasure is Java generics; Go interfaces keep the dynamic type at
  runtime by design.
- D) Methods stay with the type's code; values carry descriptors, not copies
  of functions.
## go-L2-01-interfaces-q10
```yaml
id: go-L2-01-interfaces-q10
skill: go
level: L2
lesson: go-L2-01-interfaces
format: fill-blank
difficulty: 2
tags: [stringer, fmt]
source: https://pkg.go.dev/fmt#Stringer
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so `color` satisfies `fmt.Stringer` and prints as its name.

### Code

```go
type color struct{ name string }

func (c color) ____() string {
	return c.name
}
```

### Answer

`String`

### Why

`fmt.Stringer` is `interface{ String() string }`; the fmt package's print
verbs call `String()` on any operand that has it, making the method Go's
"toString" hook.

## go-L2-01-interfaces-q11
```yaml
id: go-L2-01-interfaces-q11
skill: go
level: L2
lesson: go-L2-01-interfaces
format: mcq
difficulty: 3
tags: [interface-comparison, runtime-panics]
source: https://go.dev/ref/spec#Comparison_operators
last-verified: 2026-09-26
status: verified
```

### Stem

Two `any` variables each hold a `[]int`. What does evaluating `a == b` do?

### Options

- A) Compares the slices element by element
- B) Panics at runtime: comparing uncomparable type `[]int`
- C) Fails to compile because slices are not comparable
- D) Compares the slice headers (pointer, len, cap)
### Answer

B

### Why

Interface values are comparable as a type, so `a == b` compiles; the spec
then says comparison of interface values with identical, *non-comparable*
dynamic types panics at run time. The compile-time rejection people expect
only applies to comparing `[]int` variables directly.

### Why not

- A) Element-wise comparison is `slices.Equal`, never `==`.
- C) The static types here are `any`, which is comparable — the check moves
  to runtime, which is exactly the trap.
- D) No header comparison exists anywhere in the language.
## go-L2-01-interfaces-q12
```yaml
id: go-L2-01-interfaces-q12
skill: go
level: L2
lesson: go-L2-01-interfaces
format: predict-output
difficulty: 2
tags: [comma-ok, type-assertions, zero-values]
source: https://go.dev/ref/spec#Type_assertions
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
	var i any = "go"
	n, ok := i.(int)
	fmt.Println(n, ok)
}
```

### Answer

`0 false`

### Why

The comma-ok assertion never panics: when the dynamic type isn't `int`, `n`
gets the asserted type's zero value (0) and `ok` reports `false`.
