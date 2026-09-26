---
lesson: go-L1-02-types-zero-values
title: Types & zero values
skill: go
track: language-core
level: L1
status: verified
version-pin: "Go 1.23"
question-count: 12
updated: 2026-09-26
---

## go-L1-02-types-zero-values-q01
```yaml
id: go-L1-02-types-zero-values-q01
skill: go
level: L1
lesson: go-L1-02-types-zero-values
format: predict-output
difficulty: 2
tags: [zero-values, println]
source: https://go.dev/ref/spec#The_zero_value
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
	var (
		i int
		s string
		b bool
	)
	fmt.Println(i, s, b)
}
```

### Options

- A) `0 "" false`
- B) `0  false` (two spaces between `0` and `false`)
- C) `0 false`
- D) `0 nil false`
### Answer

B

### Why

The zero values are `0`, `""`, and `false`. `Println` joins operands with
single spaces, and the middle operand renders as an empty string — so the
separators on either side of it produce two consecutive spaces.

### Why not

- A) `%v`-style formatting prints string contents without quotes; quotes
  appear only with `%q`.
- C) Forgets that the empty string still occupies an operand slot with a
  separator on each side.
- D) Treats the string zero value as `nil`; strings are value types and are
  never `nil`.
## go-L1-02-types-zero-values-q02
```yaml
id: go-L1-02-types-zero-values-q02
skill: go
level: L1
lesson: go-L1-02-types-zero-values
format: mcq
difficulty: 1
tags: [zero-values, maps, nil]
source: https://go.dev/ref/spec#The_zero_value
last-verified: 2026-09-26
status: verified
```

### Stem

What is the value of a declared but uninitialized map variable
(`var m map[string]int`)?

### Options

- A) `nil`
- B) An empty, fully usable map
- C) A map with zero capacity that allocates on first write
- D) Undefined until first assignment
### Answer

A

### Why

The zero value of a map type is `nil`. A nil map behaves like an empty map
for reads (lookups return the element zero value), but adding an element to
it panics — you must `make` the map first.

### Why not

- B) Confuses `var m map[K]V` with `m := make(map[K]V)` / `map[K]V{}`, which
  do produce usable maps.
- C) Imports the lazily-growing-collection model of other runtimes; Go maps
  never self-initialize on write.
- D) C's uninitialized-memory model; Go guarantees every variable starts at
  its zero value.
## go-L1-02-types-zero-values-q03
```yaml
id: go-L1-02-types-zero-values-q03
skill: go
level: L1
lesson: go-L1-02-types-zero-values
format: mcq
difficulty: 2
tags: [untyped-constants, default-type]
source: https://go.dev/ref/spec#Constants
last-verified: 2026-09-26
status: verified
```

### Stem

After `n := 42`, what is the type of `n`?

### Options

- A) `uint`
- B) `int64`
- C) `int32`
- D) `int`
### Answer

D

### Why

`42` is an untyped integer constant; when a declaration needs a type and none
is given, the constant converts to its default type, which for integer
constants is `int`.

### Why not

- A) Unsigned types are never inferred; they must be written explicitly.
- B) Assumes 64-bit platforms default to `int64`; `int` is a distinct type
  even where it is 64 bits wide.
- C) `int32` is the default for *rune* constants (like `'A'`), not integer
  constants.
## go-L1-02-types-zero-values-q04
```yaml
id: go-L1-02-types-zero-values-q04
skill: go
level: L1
lesson: go-L1-02-types-zero-values
format: fill-blank
difficulty: 2
tags: [conversions, numeric-types]
source: https://go.dev/ref/spec#Conversions
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so the program compiles.

### Code

```go
var i int = 65
var f float64 = ____(i)
```

### Answer

`float64`

### Why

Go has no implicit numeric conversions: assigning an `int` to a `float64`
variable requires an explicit conversion `float64(i)`. Conversion syntax is
the type name used like a function.

## go-L1-02-types-zero-values-q05
```yaml
id: go-L1-02-types-zero-values-q05
skill: go
level: L1
lesson: go-L1-02-types-zero-values
format: debug-snippet
difficulty: 2
tags: [numeric-types, conversions, compile-errors]
source: https://go.dev/ref/spec#Operators
last-verified: 2026-09-26
status: verified
```

### Stem

This program fails to compile with `invalid operation: i + j (mismatched
types int32 and int64)`. What fixes it?

### Code

```go
package main

import "fmt"

func main() {
	var i int32 = 5
	var j int64 = 6
	fmt.Println(i + j)
}
```

### Options

- A) Add an `L` suffix to the `int64` literal
- B) Declare both with `:=` so the compiler unifies their types
- C) Convert one operand explicitly, e.g. `int64(i) + j`
- D) Change `+` to `Add(i, j)` — arithmetic is only defined for `int`
### Answer

C

### Why

Binary arithmetic operators require identical operand types; `int32` and
`int64` are distinct types even though both are integers. Widening never
happens implicitly — write the conversion you mean.

### Why not

- A) Literal suffixes (`L`, `f`) are C/Java syntax; Go literals are untyped
  constants.
- B) `:=` with literal initializers would give both variables type `int` —
  it changes the types rather than unifying int32/int64, and the shown
  declarations are already valid.
- D) Arithmetic operators work on every numeric type; there is no `Add`
  builtin.
## go-L1-02-types-zero-values-q06
```yaml
id: go-L1-02-types-zero-values-q06
skill: go
level: L1
lesson: go-L1-02-types-zero-values
format: mcq
difficulty: 2
tags: [type-definitions, underlying-types]
source: https://go.dev/ref/spec#Type_definitions
last-verified: 2026-09-26
status: verified
```

### Stem

Given `type Celsius float64`, what is the relationship between `Celsius` and
`float64`?

### Options

- A) `Celsius` inherits from `float64` and can override its behavior
- B) They are identical and freely interchangeable in any expression
- C) They are distinct types that share the same underlying type
- D) `Celsius` is an alias — just another name for `float64`
### Answer

C

### Why

A type definition creates a new, distinct named type with the same underlying
type. Values convert explicitly (`float64(c)` / `Celsius(f)`), and `Celsius`
can carry its own method set — that distinctness is the point.

### Why not

- A) Go has no inheritance; a defined type starts with an empty method set.
- B) Mixing them in arithmetic or assignment without conversion is a compile
  error (untyped constants excepted).
- D) An alias uses `=` (`type Celsius = float64`); without `=` it is a
  definition, not an alias.
## go-L1-02-types-zero-values-q07
```yaml
id: go-L1-02-types-zero-values-q07
skill: go
level: L1
lesson: go-L1-02-types-zero-values
format: predict-output
difficulty: 2
tags: [rune-literals, numeric-types]
source: https://go.dev/ref/spec#Rune_literals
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
	c := 'A'
	fmt.Println(c)
}
```

### Options

- A) It fails to compile — single quotes are invalid
- B) `65`
- C) `A`
- D) `'A'`
### Answer

B

### Why

`'A'` is a rune constant whose default type is `rune` (an alias for
`int32`), holding the code point 65. `Println` formats integer types as
numbers; printing the character requires `%c` or `string(c)`.

### Why not

- A) Single quotes are valid Go — they delimit rune literals, not strings.
- C) Assumes char-like values print as characters, as in Python or Java's
  `println(char)`.
- D) Assumes the literal form is preserved; only `%q` quotes values.
## go-L1-02-types-zero-values-q08
```yaml
id: go-L1-02-types-zero-values-q08
skill: go
level: L1
lesson: go-L1-02-types-zero-values
format: predict-output
difficulty: 1
tags: [untyped-constants, default-type, printf]
source: https://go.dev/ref/spec#Constants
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
	x := 2.0
	fmt.Printf("%T\n", x)
}
```

### Answer

`float64`

### Why

`2.0` is an untyped floating-point constant; its default type is `float64`,
which `:=` gives to `x`. The `%T` verb prints a value's dynamic Go type.

## go-L1-02-types-zero-values-q09
```yaml
id: go-L1-02-types-zero-values-q09
skill: go
level: L1
lesson: go-L1-02-types-zero-values
format: mcq
difficulty: 1
tags: [nil, zero-values, pointers]
source: https://go.dev/ref/spec#The_zero_value
last-verified: 2026-09-26
status: verified
```

### Stem

A variable of which of these types can hold the value `nil`?

### Options

- A) `int`
- B) `string`
- C) `*int` (pointer)
- D) `bool`
### Answer

C

### Why

`nil` is the zero value of pointers, slices, maps, channels, functions and
interfaces. Basic value types (numbers, strings, booleans) have non-nil zero
values (`0`, `""`, `false`) and can never be `nil`.

### Why not

- A) Numeric zero is `0` — a real number, not an absent value.
- B) String's zero value is `""`; comparing a string to `nil` does not
  compile.
- D) Boolean zero is `false`; Go has no tri-state booleans.
## go-L1-02-types-zero-values-q10
```yaml
id: go-L1-02-types-zero-values-q10
skill: go
level: L1
lesson: go-L1-02-types-zero-values
format: debug-snippet
difficulty: 2
tags: [strings, nil, compile-errors]
source: https://go.dev/ref/spec#String_types
last-verified: 2026-09-26
status: verified
```

### Stem

This fails to compile with `invalid operation: s == nil (mismatched types
string and untyped nil)`. What is the correct emptiness check?

### Code

```go
package main

import "fmt"

func main() {
	var s string
	if s == nil {
		fmt.Println("empty")
	}
}
```

### Options

- A) Convert first: `s == string(nil)`
- B) `len(s) == 0` is the only valid emptiness check; `==` never works on
  strings
- C) Call `s.IsEmpty()`
- D) Compare against the empty string: `s == ""`
### Answer

D

### Why

Strings are value types whose zero value is `""`, so the idiomatic emptiness
check is `s == ""` (or equivalently `len(s) == 0`). `nil` only compares
against pointers, slices, maps, channels, functions and interfaces.

### Why not

- A) Assumes `nil` can be converted like a nil slice; `string(nil)` fails
  with `cannot convert nil to type string`, since only a typed nil
  `[]byte`/`[]rune` converts (to `""`).
- B) `len(s) == 0` works too, but the claim that `==` never applies to
  strings is wrong — strings are fully comparable.
- C) Go strings have no methods; emptiness comes from comparison or `len`.
## go-L1-02-types-zero-values-q11
```yaml
id: go-L1-02-types-zero-values-q11
skill: go
level: L1
lesson: go-L1-02-types-zero-values
format: mcq
difficulty: 1
tags: [byte, type-aliases]
source: https://go.dev/ref/spec#Numeric_types
last-verified: 2026-09-26
status: verified
```

### Stem

`byte` is a built-in alias for which type?

### Options

- A) `uint8`
- B) `int8`
- C) `rune`
- D) `uint16`
### Answer

A

### Why

The spec defines `byte` as an alias for `uint8` — the two names denote the
identical type. It exists to signal intent: raw data rather than small
numbers.

### Why not

- B) `int8` is signed; bytes are unsigned 0–255.
- C) `rune` is the alias for `int32` (a Unicode code point), the other
  built-in alias people mix this up with.
- D) `uint16` would be a two-byte value.
## go-L1-02-types-zero-values-q12
```yaml
id: go-L1-02-types-zero-values-q12
skill: go
level: L1
lesson: go-L1-02-types-zero-values
format: fill-blank
difficulty: 1
tags: [rune, unicode, type-aliases]
source: https://go.dev/ref/spec#Numeric_types
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank with the conventional Go type for a single Unicode code
point.

### Code

```go
var r ____ = 'é'
```

### Answer

`rune` (accepted variant: `int32`, the identical type — `rune` is the
idiomatic name)

### Why

`rune` is the built-in alias for `int32` used to hold Unicode code points;
rune literals like `'é'` default to it. Using `rune` over `int32`
communicates "character", not "number".
