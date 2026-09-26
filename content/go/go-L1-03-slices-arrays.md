---
lesson: go-L1-03-slices-arrays
title: Slices & arrays
skill: go
track: language-core
level: L1
status: verified
version-pin: "Go 1.27"
question-count: 24
schema: 2
updated: 2026-09-26
---

## go-L1-03-slices-arrays-q01

```yaml
id: go-L1-03-slices-arrays-q01
skill: go
level: L1
lesson: go-L1-03-slices-arrays
format: compiler-says
title: Three is not four
intent: [learn, refresh]
difficulty: 1
tags: [arrays, types, compile-errors]
source: https://go.dev/ref/spec#Array_types
last-verified: 2026-09-26
status: verified
```

### Stem

The compiler rejects line 8 with the output below. Which rule is it enforcing?

### Code

```go
package main

import "fmt"

func main() {
	a := [3]int{1, 2, 3}
	b := [4]int{}
	b = a
	fmt.Println(b)
}
```

### Output

```
# command-line-arguments
./main.go:8:6: cannot use a (variable of type [3]int) as [4]int value in assignment
```

### Options

- A) Arrays cannot be reassigned after declaration; only slices accept `=`
- B) A shorter array fits only after an explicit `[4]int(a)` conversion
- C) An array's length is part of its type, so `[3]int` is not `[4]int`
- D) Array elements move between variables only through the `copy` built-in

### Answer

C

### Why

The spec makes the length part of the array type, so `[3]int` and `[4]int`
are two unrelated types and neither is assignable to the other. A slice type
`[]int` carries no length, which is why slices of any length share one type.

### Why not

- A) Arrays are values and are assignable; `b = [4]int{1, 2, 3, 4}` compiles.
  The failure is the type mismatch, not assignment itself.
- B) Conversion between array types also requires identical lengths; on
  go1.27.1 `b = [4]int(a)` fails with `cannot convert a (variable of type
  [3]int) to type [4]int`.
- D) `copy` works on slices, not arrays, and same-length arrays assign with
  plain `=`; this imports the C "arrays are not assignable" rule.

### Handle

An array's length is part of its type.

### Verified-output

```
# command-line-arguments
./main.go:8:6: cannot use a (variable of type [3]int) as [4]int value in assignment
```
go version go1.27.1 darwin/arm64

## go-L1-03-slices-arrays-q02

```yaml
id: go-L1-03-slices-arrays-q02
skill: go
level: L1
lesson: go-L1-03-slices-arrays
format: predict-run
title: The window is not a copy
intent: [refresh, polish]
difficulty: 2
tags: [slices, backing-array, aliasing]
source: https://go.dev/blog/slices-intro
last-verified: 2026-09-26
status: verified
```

### Stem

Type the exact output.

### Code

```go
package main

import "fmt"

func main() {
	a := []int{1, 2, 3}
	b := a[:2]
	b[0] = 9
	fmt.Println(a[0])
}
```

### Answer

`9`

### Why

Slicing does not copy elements: `b` is a new slice header (pointer, length,
capacity) pointing into the same backing array as `a`. Writing `b[0]` writes
the array slot that `a[0]` also reads.

### Handle

Slicing makes a new view, not new elements.

### Deeper

After `b[0] = 9`, the program runs `b = append(b, 7)`. What is `a` now?
`[9 2 7]`: `b` has length 2 and capacity 3, so the append writes into the
shared array at index 2.

### Verified-output

```
9
```
go version go1.27.1 darwin/arm64

## go-L1-03-slices-arrays-q03

```yaml
id: go-L1-03-slices-arrays-q03
skill: go
level: L1
lesson: go-L1-03-slices-arrays
format: mcq
title: Room to grow
intent: [learn]
difficulty: 2
tags: [cap, len, backing-array]
source: https://go.dev/ref/spec#Slice_types
last-verified: 2026-09-26
status: verified
```

### Stem

For a slice `s`, what does `cap(s)` count?

### Options

- A) How many elements `s` holds now, indexed from 0 to `len(s)-1`
- B) How many elements fit from `s`'s start to the end of its array
- C) How many bytes the runtime has reserved for `s`'s backing array
- D) How many elements `s` can ever hold before `append` must fail

### Answer

B

### Why

The spec defines capacity as the length of the slice plus the length of the
underlying array beyond it. It is how far `s` can be resliced, or appended to,
before a new array has to be allocated.

### Why not

- A) That is `len(s)`; mixing up length and capacity is the classic slip.
- C) Capacity counts elements, not bytes; the element size never enters it.
- D) Capacity is not a ceiling: `append` past it allocates a larger array and
  carries on.

### Handle

Capacity counts from your first element to the array's end.

## go-L1-03-slices-arrays-q04

```yaml
id: go-L1-03-slices-arrays-q04
skill: go
level: L1
lesson: go-L1-03-slices-arrays
format: parsons
title: Clone, then scribble
intent: [learn, refresh]
difficulty: 2
tags: [copy, make, aliasing]
source: https://go.dev/ref/spec#Appending_and_copying_slices
last-verified: 2026-09-26
status: verified
```

### Stem

Assemble the body of `main` so it clones `src`, edits only the clone, and
prints `1 99`.

### Lines

- `src := []int{1, 2, 3}`
- `dst := make([]int, len(src))`
- `copy(dst, src)`
- `dst[0] = 99`
- `fmt.Println(src[0], dst[0])`

### Decoys

- `dst := make([]int, 0, len(src))` — believes `copy` fills capacity; it
  copies `min(len(dst), len(src))`, which is 0 here, and `dst[0] = 99` then
  panics with `index out of range [0] with length 0`.
- `dst := src` — believes assignment clones a slice; it copies only the
  header, so the program prints `99 99`.

### Answer

in order

### Why

`copy` moves `min(len(dst), len(src))` elements and never allocates, so `dst`
must already have length 3. The order is forced: `dst` needs `len(src)`,
`copy` needs `dst`, and the edit must come after the copy or `copy` would
overwrite the 99.

### Handle

Give `dst` a length first; `copy` only fills existing slots.

### Verified-output

```
1 99
```
go version go1.27.1 darwin/arm64

## go-L1-03-slices-arrays-q05

```yaml
id: go-L1-03-slices-arrays-q05
skill: go
level: L1
lesson: go-L1-03-slices-arrays
format: compiler-says
title: Append into the void
intent: [learn, refresh]
difficulty: 1
tags: [append, compile-errors]
source: https://go.dev/ref/spec#Expression_statements
last-verified: 2026-09-26
status: verified
```

### Stem

The build stops with the output below. What is the mistake?

### Code

```go
package main

import "fmt"

func main() {
	s := make([]int, 0, 4)
	append(s, 1)
	fmt.Println(s)
}
```

### Output

```
# command-line-arguments
./main.go:7:2: append(s, 1) (value of type []int) is not used
```

### Options

- A) A slice made with length 0 has no free slot for `append` to fill
- B) `append` needs a pointer to the slice, written as `append(&s, 1)`
- C) Slices from `make` are fixed-size and have to be grown with `copy`
- D) `append` returns the grown slice, and that result is thrown away

### Answer

D

### Why

`append` takes a slice value and returns a new header with the longer
length; the `s` you passed is unchanged. The spec lists `append` among the
built-ins not permitted in statement context, because discarding its result
is always a bug. The fix is `s = append(s, 1)`.

### Why not

- A) Length 0 with capacity 4 is the normal starting point for `append`; the
  capacity is the free room.
- B) Imports pass-by-pointer thinking; `append` takes and returns slice values.
- C) `make` sets only the starting length and capacity; `append` grows the
  slice past both, and `copy` never grows anything.

### Handle

`append` returns the slice; keep the result or lose it.

### Verified-output

```
# command-line-arguments
./main.go:7:2: append(s, 1) (value of type []int) is not used
```
go version go1.27.1 darwin/arm64

## go-L1-03-slices-arrays-q06

```yaml
id: go-L1-03-slices-arrays-q06
skill: go
level: L1
lesson: go-L1-03-slices-arrays
format: predict-run
title: Two now, five later
intent: [learn]
difficulty: 1
tags: [make, len, cap]
source: https://go.dev/ref/spec#Making_slices_maps_and_channels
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
	s := make([]int, 2, 5)
	fmt.Println(len(s), cap(s))
}
```

### Options

- A) `2 5`
- B) `5 2`
- C) `0 5`
- D) `2 2`

### Answer

A

### Why

`make([]T, length, capacity)` takes the length first: two zero-valued
elements exist now, and the backing array has room for five before `append`
must reallocate.

### Why not

- B) Swaps the argument order, as if `make` took capacity first.
- C) Assumes `make` with a capacity always starts empty; that is
  `make([]int, 0, 5)`.
- D) Assumes capacity always equals length, ignoring the third argument.

### Handle

`make` takes length, then capacity.

### Verified-output

```
2 5
```
go version go1.27.1 darwin/arm64

## go-L1-03-slices-arrays-q07

```yaml
id: go-L1-03-slices-arrays-q07
skill: go
level: L1
lesson: go-L1-03-slices-arrays
format: mcq
title: Nil is ready to go
intent: [learn, refresh]
difficulty: 2
tags: [nil-slices, append]
source: https://go.dev/blog/slices-intro
last-verified: 2026-09-26
status: verified
```

### Stem

`var s []int` is followed by `s = append(s, 1)`. What happens?

### Options

- A) It panics at run time, the same way writing to a nil map does
- B) It fails to compile, because a nil slice has to be made first
- C) It returns nil again, and the appended element is dropped
- D) It allocates a backing array and returns a one-element slice

### Answer

D

### Why

A nil slice has length 0 and capacity 0, so `append` finds no room and
allocates a new array, exactly as it would for any full slice. That is why
`var s []T` followed by `append` in a loop is the standard accumulator.

### Why not

- A) Carries the nil-map write panic over to slices; the two zero values
  behave differently.
- B) `make` is optional for slices; `append` accepts a nil slice.
- C) `append` returns a slice containing every element passed to it; on
  go1.27.1 the result prints `[1]` and is no longer nil.

### Handle

A nil slice is an empty slice `append` can grow.

## go-L1-03-slices-arrays-q08

```yaml
id: go-L1-03-slices-arrays-q08
skill: go
level: L1
lesson: go-L1-03-slices-arrays
format: predict-run
title: The high end stays out
intent: [refresh, polish]
difficulty: 2
tags: [slice-expressions, half-open-range]
source: https://go.dev/ref/spec#Slice_expressions
last-verified: 2026-09-26
status: verified
```

### Stem

Type the exact output.

### Code

```go
package main

import "fmt"

func main() {
	a := [5]int{10, 20, 30, 40, 50}
	s := a[1:4]
	fmt.Println(s)
}
```

### Answer

`[20 30 40]`

### Why

Slice expressions are half-open: `a[low:high]` includes index `low` and
excludes `high`, so the result has `high - low` elements, here indices 1, 2
and 3.

### Handle

`a[low:high]` keeps `low`, drops `high`.

### Verified-output

```
[20 30 40]
```
go version go1.27.1 darwin/arm64

## go-L1-03-slices-arrays-q09

```yaml
id: go-L1-03-slices-arrays-q09
skill: go
level: L1
lesson: go-L1-03-slices-arrays
format: read-the-output
title: Index three of three
intent: [refresh, polish]
difficulty: 2
tags: [index-out-of-range, runtime-panics]
source: https://go.dev/ref/spec#Index_expressions
last-verified: 2026-09-26
status: verified
```

### Stem

A queue program crashed with the output below. What value did `next` hold
when it crashed?

### Code

```go
package main

import "fmt"

func main() {
	queue := []string{"ana", "bo", "cy"}
	next := 0
	for range 4 {
		fmt.Println("serving", queue[next])
		next++
	}
}
```

### Output

```
serving ana
serving bo
serving cy
panic: runtime error: index out of range [3] with length 3

goroutine 1 [running]:
main.main()
	example.com/queue/main.go:9 +0xdc
```

### Options

- A) `4`
- B) `3`
- C) `2`
- D) `9`

### Answer

B

### Why

The panic message reads `index out of range [<index>] with length <len>`: the
bracket holds the index that was used, 3, and the slice had length 3. Valid
indices stop at 2, so the fourth pass through the loop crashed on
`queue[3]`.

### Why not

- A) Counts loop passes instead of reading the index; the fourth pass is the
  one that used index 3.
- C) Reads `[3]` as a 1-based position; Go indices and the message are
  0-based.
- D) Takes the line number from `main.go:9` for the index.

### Handle

The bracket is the index; the second number is the length.

### Verified-output

```
serving ana
serving bo
serving cy
panic: runtime error: index out of range [3] with length 3

goroutine 1 [running]:
main.main()
	example.com/queue/main.go:9 +0xdc
```
go version go1.27.1 darwin/arm64

## go-L1-03-slices-arrays-q10

```yaml
id: go-L1-03-slices-arrays-q10
skill: go
level: L1
lesson: go-L1-03-slices-arrays
format: fill-blank
title: Destination first
intent: [learn]
difficulty: 1
tags: [copy, slices]
source: https://go.dev/ref/spec#Appending_and_copying_slices
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank with the built-in that copies elements from `src` into `dst`
and returns how many it copied. The program prints `3 [1 2 3]`.

### Code

```go
package main

import "fmt"

func main() {
	src := []int{1, 2, 3}
	dst := make([]int, 3)
	n := ____(dst, src)
	fmt.Println(n, dst)
}
```

### Answer

`copy`

### Why

The built-in `copy(dst, src)` copies elements between slices of the same
element type and returns the count copied. The destination comes first, in
the same order as an assignment `dst = src`.

### Handle

`copy(dst, src)`: destination first, like assignment.

### Verified-output

```
3 [1 2 3]
```
go version go1.27.1 darwin/arm64

## go-L1-03-slices-arrays-q11

```yaml
id: go-L1-03-slices-arrays-q11
skill: go
level: L1
lesson: go-L1-03-slices-arrays
format: predict-run
title: Only what fits
intent: [learn]
difficulty: 2
tags: [copy, len]
source: https://go.dev/ref/spec#Appending_and_copying_slices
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
	src := []int{1, 2, 3, 4, 5}
	dst := make([]int, 2)
	n := copy(dst, src)
	fmt.Println(n, dst)
}
```

### Options

- A) `5 [1 2]`
- B) `2 [4 5]`
- C) `2 [1 2]`
- D) `0 [0 0]`

### Answer

C

### Why

The spec fixes the count at `min(len(src), len(dst))`: `copy` fills the two
slots `dst` has, from the start of `src`, and returns 2. A short destination
is not an error; the return value is how you notice it.

### Why not

- A) Reports the source length, as if `copy` counted what it was offered.
- B) Assumes the last elements win, as if `copy` kept the tail.
- D) Assumes an all-or-nothing copy that refuses when `dst` is too small.

### Handle

`copy` moves as many elements as the shorter slice holds.

### Verified-output

```
2 [1 2]
```
go version go1.27.1 darwin/arm64

## go-L1-03-slices-arrays-q12

```yaml
id: go-L1-03-slices-arrays-q12
skill: go
level: L1
lesson: go-L1-03-slices-arrays
format: predict-run
title: Arrays travel by copy
intent: [learn, refresh]
difficulty: 2
tags: [arrays, value-semantics]
source: https://go.dev/blog/slices-intro
last-verified: 2026-09-26
status: verified
trap: true
variant-of: go-L1-03-slices-arrays-q02
```

### Stem

Type the exact output.

### Code

```go
package main

import "fmt"

func main() {
	a := [2]int{1, 2}
	b := a
	b[0] = 9
	fmt.Println(a[0])
}
```

### Answer

`1`

### Why

Go arrays are values: `b := a` copies every element into new storage, so the
write to `b[0]` never reaches `a`. Declare `a := []int{1, 2}` instead and the
same lines print `9` on go1.27.1, because assigning a slice copies only its
header.

### Handle

Assigning an array copies every element.

### Verified-output

```
1
```
go version go1.27.1 darwin/arm64

## go-L1-03-slices-arrays-q13

```yaml
id: go-L1-03-slices-arrays-q13
skill: go
level: L1
lesson: go-L1-03-slices-arrays
format: predict-run
title: Spare room, shared room
intent: [refresh, polish]
difficulty: 2
tags: [append, cap, backing-array]
source: https://go.dev/ref/spec#Appending_and_copying_slices
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

Two appends to the same slice store their results in `t` and `u`. Type the
exact output.

### Code

```go
package main

import "fmt"

func main() {
	s := make([]int, 3, 4)
	t := append(s, 1)
	u := append(s, 2)
	fmt.Println(t[3], u[3])
}
```

### Answer

`2 2`

### Why

`s` has length 3 and capacity 4, so both appends fit without allocating and
both write index 3 of the same backing array. `t` and `u` are two headers
over that one array, and the second append overwrote the 1 with 2.

### Handle

Capacity decides whether `append` shares the array.

### Deeper

What prints if the second line is `u := append(s, 2, 3)` instead? `1 2`:
five elements exceed capacity 4, so that append copies to a new array and
leaves `t`'s slot alone.

### Verified-output

```
2 2
```
go version go1.27.1 darwin/arm64

## go-L1-03-slices-arrays-q14

```yaml
id: go-L1-03-slices-arrays-q14
skill: go
level: L1
lesson: go-L1-03-slices-arrays
format: predict-run
title: No room, no sharing
intent: [refresh, polish]
difficulty: 2
tags: [append, cap, backing-array]
source: https://go.dev/ref/spec#Appending_and_copying_slices
last-verified: 2026-09-26
status: verified
variant-of: go-L1-03-slices-arrays-q13
```

### Stem

Two appends to the same slice store their results in `t` and `u`. Type the
exact output.

### Code

```go
package main

import "fmt"

func main() {
	s := make([]int, 3, 3)
	t := append(s, 1)
	u := append(s, 2)
	fmt.Println(t[3], u[3])
}
```

### Answer

`1 2`

### Why

`s` is full (length 3, capacity 3), so each append allocates its own new
array and copies `s` into it. `t` and `u` no longer share storage, so each
keeps the value it appended.

### Handle

A full slice makes `append` move to a new array.

### Verified-output

```
1 2
```
go version go1.27.1 darwin/arm64

## go-L1-03-slices-arrays-q15

```yaml
id: go-L1-03-slices-arrays-q15
skill: go
level: L1
lesson: go-L1-03-slices-arrays
format: trace-state
title: The append that moved out
intent: [learn, refresh]
difficulty: 2
tags: [append, reslicing, backing-array]
source: https://go.dev/ref/spec#Appending_and_copying_slices
last-verified: 2026-09-26
status: verified
```

### Stem

Step through the program and fill in the contents of `s` after step 5.

### Code

```go
package main

import "fmt"

func main() {
	s := make([]int, 2, 3)
	s = append(s, 7)
	t := s[1:]
	t = append(t, 8)
	t[0] = 5
	fmt.Println(s, t)
}
```

### Frames

| Step | Line just run | `s` | `t` |
| :---: | --- | --- | --- |
| 1 | `s := make([]int, 2, 3)` | len 2, cap 3, `[0 0]` | not declared |
| 2 | `s = append(s, 7)` | len 3, cap 3, `[0 0 7]` | not declared |
| 3 | `t := s[1:]` | len 3, cap 3, `[0 0 7]` | len 2, cap 2, `[0 7]` |
| 4 | `t = append(t, 8)` | len 3, cap 3, `[0 0 7]` | len 3, `[0 7 8]` |
| 5 | `t[0] = 5` | len 3, cap 3, `?` | len 3, `[5 7 8]` |

Step 4 omits `t`'s capacity; the question is where `t`'s elements now live.

### Answer

`[0 0 7]`

### Why

At step 3, `t` views the last two slots of `s`'s array and has capacity 2, so
it is already full. The append at step 4 copies `[0 7]` into a new array and
adds 8 there. From then on `t` and `s` use different arrays, so `t[0] = 5`
cannot reach `s`.

### Handle

Once `append` reallocates, writes stop reaching the old slice.

### Verified-output

```
[0 0 7] [5 7 8]
```
go version go1.27.1 darwin/arm64

## go-L1-03-slices-arrays-q16

```yaml
id: go-L1-03-slices-arrays-q16
skill: go
level: L1
lesson: go-L1-03-slices-arrays
format: trace-state
title: The append that stayed home
intent: [refresh, polish]
difficulty: 2
tags: [append, reslicing, backing-array]
source: https://go.dev/ref/spec#Appending_and_copying_slices
last-verified: 2026-09-26
status: verified
variant-of: go-L1-03-slices-arrays-q15
```

### Stem

Step through the program and fill in the contents of `s` after step 5.

### Code

```go
package main

import "fmt"

func main() {
	s := make([]int, 2, 4)
	s = append(s, 7)
	t := s[1:]
	t = append(t, 8)
	t[0] = 5
	fmt.Println(s, t)
}
```

### Frames

| Step | Line just run | `s` | `t` |
| :---: | --- | --- | --- |
| 1 | `s := make([]int, 2, 4)` | len 2, cap 4, `[0 0]` | not declared |
| 2 | `s = append(s, 7)` | len 3, cap 4, `[0 0 7]` | not declared |
| 3 | `t := s[1:]` | len 3, cap 4, `[0 0 7]` | len 2, cap 3, `[0 7]` |
| 4 | `t = append(t, 8)` | len 3, cap 4, `[0 0 7]` | len 3, `[0 7 8]` |
| 5 | `t[0] = 5` | len 3, cap 4, `?` | len 3, `[5 7 8]` |

Step 4 omits `t`'s capacity; the question is where `t`'s elements now live.

### Answer

`[0 5 7]`

### Why

At step 3, `t` has capacity 3 because `s`'s array has one spare slot, so the
append at step 4 writes 8 into that slot in place. `t` still starts at `s[1]`,
so `t[0] = 5` changes `s[1]`. The 8 sits past `s`'s length and does not show.

### Handle

Spare capacity keeps `append`, and later writes, in the shared array.

### Verified-output

```
[0 5 7] [5 7 8]
```
go version go1.27.1 darwin/arm64

## go-L1-03-slices-arrays-q17

```yaml
id: go-L1-03-slices-arrays-q17
skill: go
level: L1
lesson: go-L1-03-slices-arrays
format: make-it-break
title: Nothing in the middle
intent: [learn, polish]
difficulty: 1
tags: [index-out-of-range, nil-slices, edge-cases]
source: https://go.dev/ref/spec#Index_expressions
last-verified: 2026-09-26
status: verified
```

### Stem

`middle` returns the middle element of a slice. Supply an argument that makes
it panic.

### Code

```go
func middle(s []int) int { return s[len(s)/2] }
```

### Goal

Make `middle` panic.

### Answer

Accept any `[]int` with `len(s) == 0`, whatever its capacity, `nil` included.
Examples: `nil`, `[]int{}`, `make([]int, 0, 5)`.

### Why

For length 0 the index is `0/2 = 0`, and index 0 is out of range for an empty
slice, so the call panics with `index out of range [0] with length 0`. Every
length of 1 or more is safe, because `len(s)/2` is always below `len(s)`.
Capacity does not help, since indexing is checked against length.

### Handle

Any index into an empty slice panics, `nil` included.

### Deeper

Does `middle([]int{4})` panic? No: `1/2` is 0, so it returns 4.

### Verified-output

Output of a harness that calls `middle` on each input and recovers the panic:

```
[]int{4} -> 4
[]int{1, 2} -> 2
[]int{1, 2, 3} -> 2
[]int{} -> panic: runtime error: index out of range [0] with length 0
nil -> panic: runtime error: index out of range [0] with length 0
make([]int, 0, 5) -> panic: runtime error: index out of range [0] with length 0
```
go version go1.27.1 darwin/arm64

## go-L1-03-slices-arrays-q18

```yaml
id: go-L1-03-slices-arrays-q18
skill: go
level: L1
lesson: go-L1-03-slices-arrays
format: make-it-break
title: Two from not enough
intent: [polish]
difficulty: 2
tags: [slice-expressions, edge-cases]
source: https://go.dev/ref/spec#Slice_expressions
last-verified: 2026-09-26
status: verified
variant-of: go-L1-03-slices-arrays-q17
```

### Stem

`lastTwo` returns the final two elements of a slice. Supply an argument that
makes it panic.

### Code

```go
func lastTwo(s []int) []int { return s[len(s)-2:] }
```

### Goal

Make `lastTwo` panic.

### Answer

Accept any `[]int` with `len(s) < 2`, whatever its capacity, `nil` included.
Examples: `[]int{5}`, `nil`, `make([]int, 1, 8)`.

### Why

With fewer than two elements, `len(s)-2` is negative, and a negative low
index is out of range at run time: `slice bounds out of range [-1:]` for one
element, `[-2:]` for none. Spare capacity does not help, because the low
index must be at least 0.

### Handle

`s[len(s)-k:]` needs at least `k` elements.

### Verified-output

Output of a harness that calls `lastTwo` on each input and recovers the panic:

```
[]int{1, 2} -> [1 2]
[]int{1, 2, 3} -> [2 3]
[]int{5} -> panic: runtime error: slice bounds out of range [-1:]
make([]int, 1, 8) -> panic: runtime error: slice bounds out of range [-1:]
[]int{} -> panic: runtime error: slice bounds out of range [-2:]
nil -> panic: runtime error: slice bounds out of range [-2:]
```
go version go1.27.1 darwin/arm64

## go-L1-03-slices-arrays-q19

```yaml
id: go-L1-03-slices-arrays-q19
skill: go
level: L1
lesson: go-L1-03-slices-arrays
format: tap-line
title: One step past the end
intent: [learn, refresh]
difficulty: 1
tags: [index-out-of-range, loops, off-by-one]
source: https://go.dev/ref/spec#Index_expressions
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

Averaging three temperatures panics with `index out of range [3] with
length 3` at line 9. Tap the line that holds the bug.

### Code

```go
package main

import "fmt"

func main() {
	temps := []int{18, 21, 19}
	sum := 0
	for i := 0; i <= len(temps); i++ {
		sum += temps[i]
	}
	fmt.Println(sum / len(temps))
}
```

### Bug

Off-by-one loop bound: `i <= len(temps)` lets `i` reach 3.

### Answer

8

### Why

Valid indices run from 0 to `len(temps)-1`. The condition `<=` runs one extra
pass with `i == 3`, and line 9 is only where that bad index gets used. Change
`<=` to `<`, or use `for _, t := range temps`.

### Why not

- Line 9: the panic is reported there, but `temps[i]` is correct for every
  `i` the loop should produce. Guarding it would hide the wrong bound.
- Line 11: integer division truncates the average, a separate issue; the
  crash happens before line 11 runs.

### Handle

Valid indices stop at `len(s)-1`; loop with `<`.

### Verified-output

```
panic: runtime error: index out of range [3] with length 3

goroutine 1 [running]:
main.main()
	example.com/temps/main.go:9 +0xb4
```
go version go1.27.1 darwin/arm64

## go-L1-03-slices-arrays-q20

```yaml
id: go-L1-03-slices-arrays-q20
skill: go
level: L1
lesson: go-L1-03-slices-arrays
format: min-edit
title: Three zeros you asked for
intent: [learn, polish]
difficulty: 2
tags: [make, append, len]
source: https://go.dev/ref/spec#Making_slices_maps_and_channels
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

This should print `[7 8 9]` but prints `[0 0 0 7 8 9]`. Fix it by changing
one line.

### Code

```go
package main

import "fmt"

func main() {
	s := make([]int, 3)
	for _, v := range []int{7, 8, 9} {
		s = append(s, v)
	}
	fmt.Println(s)
}
```

### Expected

```
[7 8 9]
```

### Answer

Replace line 6 with any declaration of an empty `[]int`:
- `s := make([]int, 0, 3)`
- `s := make([]int, 0)`
- `var s []int`
- `s := []int{}`

### Why

`make([]int, 3)` sets the length to 3, so the slice already holds three zeros
and `append` adds after them. To pre-size without adding elements, set the
length to 0 and put the size in the capacity: `make([]int, 0, 3)`.

### Handle

`make([]T, n)` gives `n` zeros; `append` goes after them.

### Deeper

What is `len(s)` after the original loop? 6: three zeros plus three appends.

### Verified-output

Original program:

```
[0 0 0 7 8 9]
```
go version go1.27.1 darwin/arm64

Each accepted edit on line 6 (`make([]int, 0, 3)`, `make([]int, 0)`,
`var s []int`, `[]int{}`), run separately:

```
[7 8 9]
```
go version go1.27.1 darwin/arm64

## go-L1-03-slices-arrays-q21

```yaml
id: go-L1-03-slices-arrays-q21
skill: go
level: L1
lesson: go-L1-03-slices-arrays
format: same-or-not
title: Nil or empty, same walk
intent: [learn, refresh]
difficulty: 2
tags: [nil-slices, len, range]
source: https://go.dev/ref/spec#Slice_types
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

The programs differ only on line 6. Do they print the same thing? If not, give
the line in A where the behaviour diverges.

### Code A

```go
package main

import "fmt"

func main() {
	var s []int
	fmt.Println(len(s), cap(s))
	for _, v := range s {
		fmt.Println(v)
	}
	s = append(s, 1)
	fmt.Println(s)
}
```

### Code B

```go
package main

import "fmt"

func main() {
	s := []int{}
	fmt.Println(len(s), cap(s))
	for _, v := range s {
		fmt.Println(v)
	}
	s = append(s, 1)
	fmt.Println(s)
}
```

### Answer

same

### Why

A nil slice and an empty non-nil slice both have length 0 and capacity 0, a
`range` over either runs zero times, and `append` grows either one the same
way. Nothing in this program observes the difference; a comparison with
`nil` would: on go1.27.1, `var a []int` and `b := []int{}` give `a == nil`
true and `b == nil` false.

### Handle

`len`, `range` and `append` treat nil and empty slices alike.

### Verified-output

Code A:

```
0 0
[1]
```
go version go1.27.1 darwin/arm64

Code B:

```
0 0
[1]
```
go version go1.27.1 darwin/arm64

## go-L1-03-slices-arrays-q22

```yaml
id: go-L1-03-slices-arrays-q22
skill: go
level: L1
lesson: go-L1-03-slices-arrays
format: version-shift
title: The go line decides
intent: [refresh]
difficulty: 2
tags: [range-over-int, go-mod, versions]
source: https://go.dev/doc/go1.22
last-verified: 2026-09-26
status: verified
min-version: "Go 1.22"
```

### Stem

On go1.27.1, `go run .` fails with `requires go1.22 or later (-lang was set to
go1.21; check go.mod)`. What is the smallest fix?

### Code

`go.mod`:

```
module example.com/count

go 1.21
```

`main.go`:

```go
package main

import "fmt"

func main() {
	for i := range 3 {
		fmt.Println(i)
	}
}
```

### Options

- A) Raise the `go` line in go.mod from `1.21` to `1.22` or later
- B) Add a `toolchain go1.27.1` line to go.mod and keep `go 1.21`
- C) Write `range int(3)` so the constant has a type the loop accepts
- D) Add `import "iter"` so the loop is allowed to range over a number

### Answer

A

### Why

Ranging over an integer arrived in Go 1.22, and the `go` directive in go.mod
sets the language version: the compiler rejects features newer than that
line, whatever toolchain is installed. With `go 1.22` the same file prints
0, 1 and 2.

### Why not

- B) Confuses the toolchain with the language version; with
  `toolchain go1.27.1` added, go1.27.1 still reports `-lang was set to
  go1.21`.
- C) Reads the error as a typing problem; on go1.27.1 `range int(3)` fails
  with the same `requires go1.22 or later`.
- D) Mixes up range-over-int (1.22) with the `iter` package for
  range-over-func (1.23); no import enables a language feature.

### Handle

The go.mod `go` line, not the toolchain, gates language features.

### Verified-output

With `go 1.21`:

```
# example.com/count
./main.go:6:17: cannot range over 3 (untyped int constant): requires go1.22 or later (-lang was set to go1.21; check go.mod)
```
go version go1.27.1 darwin/arm64

With `go 1.22`:

```
0
1
2
```
go version go1.27.1 darwin/arm64

## go-L1-03-slices-arrays-q23

```yaml
id: go-L1-03-slices-arrays-q23
skill: go
level: L1
lesson: go-L1-03-slices-arrays
format: version-shift
title: Delete tidies up now
intent: [refresh, polish]
difficulty: 2
tags: [slices-package, backing-array, versions]
source: https://go.dev/doc/go1.22
last-verified: 2026-09-26
status: verified
trap: true
min-version: "Go 1.22"
```

### Stem

A test written on Go 1.21 expects `s` to print as `[1 3 4 4]` after the
delete. What does this program print on Go 1.27?

### Code

```go
package main

import (
	"fmt"
	"slices"
)

func main() {
	s := []int{1, 2, 3, 4}
	t := slices.Delete(s, 1, 2)
	fmt.Println(t, s)
}
```

### Options

- A) `[1 3 4] [1 3 4 4]`
- B) `[1 3 4] [1 2 3 4]`
- C) `[1 3 4] [1 3 4 0]`
- D) `[1 3 4] [1 3 4]`

### Answer

C

### Why

`slices.Delete` shifts the tail left inside `s`'s own array and returns a
shorter header, so `s` still shows all four slots. Since Go 1.22, functions
that shrink a slice (`Delete`, `DeleteFunc`, `Compact`, `CompactFunc`,
`Replace`) zero the elements between the new and old length, so the stale 4
becomes 0.

### Why not

- A) The Go 1.21 behaviour, observed on go1.21.13; Go 1.22 added the zeroing.
- B) Assumes `Delete` works on a copy; it modifies `s` in place.
- D) Assumes the call shrinks `s` itself; only the returned header is shorter,
  and `s` keeps length 4.

### Handle

Since 1.22, slice-shrinking functions zero the vacated tail.

### Verified-output

```
[1 3 4] [1 3 4 0]
```
go version go1.27.1 darwin/arm64

The same file on the 1.21 toolchain:

```
[1 3 4] [1 3 4 4]
```
go version go1.21.13 darwin/arm64

## go-L1-03-slices-arrays-q24

```yaml
id: go-L1-03-slices-arrays-q24
skill: go
level: L1
lesson: go-L1-03-slices-arrays
format: critique
title: Whose explanation slips
intent: [polish]
difficulty: 2
tags: [append, cap, backing-array]
source: https://go.dev/ref/spec#Appending_and_copying_slices
last-verified: 2026-09-26
status: verified
```

### Stem

This program prints `lemon lemon`. Three colleagues explain why; pick the
explanation that is wrong.

### Code

```go
package main

import "fmt"

func main() {
	base := make([]string, 1, 2)
	base[0] = "tea"
	x := append(base, "milk")
	y := append(base, "lemon")
	fmt.Println(x[1], y[1])
}
```

### Explanations

- A) "`base` has length 1 and capacity 2, so neither append allocates. Both
  write index 1 of the same array, and `x` and `y` are two headers over it,
  so both read the last write."
- B) "The first append grows `base` to length 2, so the second append writes
  index 1 of `base` again and overwrites `milk`. After that, `x` and `y` are
  both just `base`."
- C) "Appending within capacity reuses the backing array instead of copying
  it. The slot after `tea` is shared, so `lemon` replaces `milk` for every
  slice that can see that slot."

### Answer

B

### Why

`append` never changes the header you pass it; `base` keeps length 1 after
both calls, and a harness printing `len(base)` on go1.27.1 shows `1`. B's
premise also contradicts itself: if `base` had grown to length 2, the second
append would have written index 2, not index 1.

### Why not

- A) Correct: capacity 2 leaves one free slot, and both headers point at it.
- C) Correct: the same mechanism, described from the array's side.

### Handle

`append` never changes the slice you pass; it returns another.

### Verified-output

```
lemon lemon
```
go version go1.27.1 darwin/arm64
