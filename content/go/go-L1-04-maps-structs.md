---
lesson: go-L1-04-maps-structs
title: Maps & structs
skill: go
track: language-core
level: L1
status: verified
version-pin: "Go 1.23"
question-count: 12
updated: 2026-09-26
---

## go-L1-04-maps-structs-q01
```yaml
id: go-L1-04-maps-structs-q01
skill: go
level: L1
lesson: go-L1-04-maps-structs
format: mcq
difficulty: 2
tags: [nil-map, runtime-panics]
source: https://go.dev/ref/spec#Map_types
last-verified: 2026-09-26
status: verified
```

### Stem

After `var m map[string]int`, the program executes `m["a"] = 1`. What
happens at runtime?

### Options

- A) The entry is created and the map now has one element
- B) The runtime allocates the map lazily, then stores the entry
- C) The write is dropped and `len(m)` stays 0
- D) A panic: assignment to entry in nil map
### Answer

D

### Why

The zero value of a map is nil, and the spec says a nil map behaves like an
empty map except that no elements may be added. Writes require an
initialized map: `make(map[string]int)` or a map literal.

### Why not

- A) Only true for a map created with `make` or a literal.
- B) Lazy self-initialization is how some runtimes behave; Go maps never
  allocate on write.
- C) Go never silently drops writes; failure here is a loud panic.
## go-L1-04-maps-structs-q02
```yaml
id: go-L1-04-maps-structs-q02
skill: go
level: L1
lesson: go-L1-04-maps-structs
format: predict-output
difficulty: 1
tags: [map-lookup, zero-values]
source: https://go.dev/ref/spec#Index_expressions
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
	m := map[string]int{"a": 1}
	fmt.Println(m["b"])
}
```

### Answer

`0`

### Why

Indexing a map with an absent key yields the zero value of the element type
— `0` for `int`. No error, no panic; detecting absence needs the comma-ok
form.

## go-L1-04-maps-structs-q03
```yaml
id: go-L1-04-maps-structs-q03
skill: go
level: L1
lesson: go-L1-04-maps-structs
format: fill-blank
difficulty: 1
tags: [make, maps]
source: https://go.dev/ref/spec#Making_slices_maps_and_channels
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank with the built-in that creates an empty, writable map.

### Code

```go
m := ____(map[string]int)
m["a"] = 1
```

### Answer

`make`

### Why

Maps must be initialized before writes; `make(map[K]V)` allocates the
internal hash structure. (`map[string]int{}` is the literal equivalent.)

## go-L1-04-maps-structs-q04
```yaml
id: go-L1-04-maps-structs-q04
skill: go
level: L1
lesson: go-L1-04-maps-structs
format: mcq
difficulty: 2
tags: [comma-ok, map-lookup]
source: https://go.dev/ref/spec#Index_expressions
last-verified: 2026-09-26
status: verified
```

### Stem

In `map[string]int`, how do you distinguish a key stored with value `0` from
a key that is absent?

### Options

- A) Call `m.contains(k)`
- B) Check `len(m[k]) == 0`
- C) Use the comma-ok form `v, ok := m[k]` and check `ok`
- D) Check `m[k] == nil`, since absent keys come back as nil values
### Answer

C

### Why

The two-value index expression sets `ok` to `true` when the key is present,
independent of the stored value. It is the only way to tell "stored zero"
from "missing", since the one-value form returns the zero value for both.

### Why not

- A) Go maps have no methods; JavaScript's `Map.has`/Java's `containsKey`
  don't carry over.
- B) `len` applies to strings/slices/maps/channels, not to `int` — and
  measuring the value can never reveal presence.
- D) `m[k]` is an `int`; comparing it to `nil` doesn't compile, and even for
  pointer values it conflates "stored nil" with "absent".
## go-L1-04-maps-structs-q05
```yaml
id: go-L1-04-maps-structs-q05
skill: go
level: L1
lesson: go-L1-04-maps-structs
format: fill-blank
difficulty: 1
tags: [delete, maps]
source: https://go.dev/ref/spec#Deletion_of_map_elements
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank with the built-in that removes the entry for key `"a"`.

### Code

```go
m := map[string]int{"a": 1}
____(m, "a")
```

### Answer

`delete`

### Why

The built-in `delete(m, k)` removes the element with key `k`; if the key is
absent (or the map is nil) it is a no-op — deletion never panics or reports
an error.

## go-L1-04-maps-structs-q06
```yaml
id: go-L1-04-maps-structs-q06
skill: go
level: L1
lesson: go-L1-04-maps-structs
format: predict-output
difficulty: 2
tags: [struct-literals, field-names, zero-values]
source: https://go.dev/ref/spec#Composite_literals
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```go
package main

import "fmt"

type point struct{ x, y int }

func main() {
	p := point{y: 2}
	fmt.Println(p.x, p.y)
}
```

### Answer

`0 2`

### Why

A keyed struct literal sets only the named fields; every omitted field gets
its zero value. So `x` is 0 and `y` is 2.

## go-L1-04-maps-structs-q07
```yaml
id: go-L1-04-maps-structs-q07
skill: go
level: L1
lesson: go-L1-04-maps-structs
format: mcq
difficulty: 2
tags: [map-iteration, range]
source: https://go.dev/ref/spec#For_range
last-verified: 2026-09-26
status: verified
```

### Stem

In what order does `for k := range m` visit the keys of a map?

### Options

- A) Ascending key order
- B) Unspecified order, which may differ from one iteration to the next
- C) Insertion order
- D) A stable hash-bucket order that is fixed per program run
### Answer

B

### Why

The spec leaves map iteration order unspecified, and the runtime
deliberately randomizes the starting point so programs cannot accidentally
depend on any order. Need order? Collect keys into a slice and sort.

### Why not

- A) Sorted iteration exists in ordered containers, not hash maps.
- C) Insertion order is Python-dict/JS-Map behavior; Go maps never promise
  it.
- D) Even within one run, two `range` loops over the same map may differ —
  the randomization is per-iteration, not per-process.
## go-L1-04-maps-structs-q08
```yaml
id: go-L1-04-maps-structs-q08
skill: go
level: L1
lesson: go-L1-04-maps-structs
format: debug-snippet
difficulty: 2
tags: [map-keys, comparable-types, compile-errors]
source: https://go.dev/ref/spec#Map_types
last-verified: 2026-09-26
status: verified
```

### Stem

This fails to compile with `invalid map key type []byte`. Why?

### Code

```go
package main

func main() {
	m := map[[]byte]int{}
	_ = m
}
```

### Options

- A) Map key types must be comparable with `==`, and slices are not
  comparable — use `string` keys instead
- B) A map literal must be declared with at least one entry
- C) Map keys must be pointers or basic types
- D) Byte slices are variable-length, so hashing them would waste
  hash-table memory — map keys must have a fixed size for efficient
  bucket layout
### Answer

A

### Why

The comparison operators `==`/`!=` must be fully defined for a map's key
type; slices, maps and functions are not comparable, so they cannot be keys.
The idiom is `map[string]int` with `string(b)` conversions at the call
sites.

### Why not

- B) Empty map literals are legal and common.
- C) Structs and arrays of comparable types are valid keys — the rule is
  comparability, not "basic".
- D) Memory layout is not the rule; strings are variable-length and are
  fine keys.
## go-L1-04-maps-structs-q09
```yaml
id: go-L1-04-maps-structs-q09
skill: go
level: L1
lesson: go-L1-04-maps-structs
format: predict-output
difficulty: 2
tags: [structs, value-semantics]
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

type user struct{ name string }

func main() {
	a := user{name: "ana"}
	b := a
	b.name = "bo"
	fmt.Println(a.name)
}
```

### Answer

`ana`

### Why

Structs are values: `b := a` copies every field, so `b` is an independent
struct and mutating it cannot reach `a`. Shared mutation requires a pointer
(`b := &a`).

## go-L1-04-maps-structs-q10
```yaml
id: go-L1-04-maps-structs-q10
skill: go
level: L1
lesson: go-L1-04-maps-structs
format: mcq
difficulty: 2
tags: [struct-comparison, comparable-types]
source: https://go.dev/ref/spec#Comparison_operators
last-verified: 2026-09-26
status: verified
```

### Stem

Under what condition can two values of the same struct type be compared with
`==`?

### Options

- A) Only when the struct is used behind a pointer
- B) Always — `==` compares the two struct addresses
- C) Under no condition — struct equality requires `reflect.DeepEqual`
- D) When all of the struct's field types are comparable
### Answer

D

### Why

Struct values are comparable when every field type is comparable; `==`
then compares field by field. One slice, map, or function field makes the
whole struct non-comparable (a compile error, and it also disqualifies the
struct as a map key).

### Why not

- A) Comparing pointers compares identities, not the structs' field values —
  a different operation.
- B) Address comparison is pointer semantics; struct `==` compares contents.
- C) `DeepEqual` is only needed when fields include non-comparable types
  like slices.
## go-L1-04-maps-structs-q11
```yaml
id: go-L1-04-maps-structs-q11
skill: go
level: L1
lesson: go-L1-04-maps-structs
format: debug-snippet
difficulty: 2
tags: [map-elements, addressability, compile-errors]
source: https://go.dev/ref/spec#Address_operators
last-verified: 2026-09-26
status: verified
```

### Stem

This fails to compile with `cannot assign to struct field m["a"].x in map`.
What is the fix?

### Code

```go
package main

type point struct{ x, y int }

func main() {
	m := map[string]point{"a": {1, 2}}
	m["a"].x = 9
}
```

### Options

- A) Map elements are not addressable — copy the struct out, modify it, and
  store it back (`p := m["a"]; p.x = 9; m["a"] = p`), or store `*point`
- B) Maps holding structs become read-only after creation: the literal
  freezes its elements, so any later mutation has to build a fresh
  map and copy every entry across
- C) `x` must be exported before it can be assigned
- D) The struct literal `{1, 2}` must name its fields
### Answer

A

### Why

Assigning to a field needs an addressable operand, and map elements are not
addressable (the runtime may move them when the map grows). So field-level
writes into map values are rejected; the idioms are copy-modify-store or a
map of pointers.

### Why not

- B) Whole-element assignment `m["a"] = point{9, 2}` works fine — maps are
  fully mutable.
- C) Exportedness governs cross-package access; within a package
  lowercase fields assign fine.
- D) Positional struct literals are legal when all fields are given.
## go-L1-04-maps-structs-q12
```yaml
id: go-L1-04-maps-structs-q12
skill: go
level: L1
lesson: go-L1-04-maps-structs
format: predict-output
difficulty: 2
tags: [maps, increment, zero-values]
source: https://go.dev/ref/spec#IncDec_statements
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
	m := map[string]int{}
	m["a"]++
	m["a"]++
	fmt.Println(m["a"])
}
```

### Answer

`2`

### Why

`m["a"]++` is `m["a"] = m["a"] + 1`; the first read of the missing key
yields the zero value 0, so the counter goes 0 → 1 → 2. This is why Go
frequency-counting loops need no "if key exists" check.
