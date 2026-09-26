---
lesson: go-L2-06-strings-runes
title: Strings, bytes & runes
skill: go
track: stdlib
level: L2
status: verified
version-pin: "Go 1.23+"
question-count: 12
updated: 2026-09-26
---

## go-L2-06-strings-runes-q01
```yaml
id: go-L2-06-strings-runes-q01
skill: go
level: L2
lesson: go-L2-06-strings-runes
format: mcq
difficulty: 2
tags: [string-immutability, compile-errors]
source: https://go.dev/ref/spec#String_types
last-verified: 2026-09-26
status: verified
```

### Stem

`s` is a `string`. What does the statement `s[0] = 'x'` do?

### Options

- A) Replaces the first byte in place
- B) Allocates a new string with the byte replaced
- C) Panics at runtime with an assignment error
- D) Fails to compile — strings are immutable
### Answer

D

### Why

The spec defines strings as immutable: once created, their contents cannot
change, and index expressions on strings are not addressable, so the
compiler rejects the assignment. To mutate, convert to `[]byte` (or
`[]rune`), edit, and convert back — each conversion copies.

### Why not

- A) In-place byte edits are `[]byte` behavior after a conversion.
- B) Copy-on-write string assignment exists in other languages, not Go.
- C) The rejection happens at compile time; nothing reaches runtime.
## go-L2-06-strings-runes-q02
```yaml
id: go-L2-06-strings-runes-q02
skill: go
level: L2
lesson: go-L2-06-strings-runes
format: predict-output
difficulty: 2
tags: [len-bytes, utf8]
source: https://go.dev/blog/strings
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
	fmt.Println(len("héllo"))
}
```

### Answer

`6`

### Why

`len` on a string counts *bytes*, and `é` (U+00E9) encodes to two bytes in
UTF-8, so the five-character word occupies six bytes. Character count is a
different question — that's `utf8.RuneCountInString`.

## go-L2-06-strings-runes-q03
```yaml
id: go-L2-06-strings-runes-q03
skill: go
level: L2
lesson: go-L2-06-strings-runes
format: predict-output
difficulty: 3
tags: [range-strings, byte-offsets, runes]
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

func main() {
	for i, r := range "héllo" {
		fmt.Printf("%d:%c ", i, r)
	}
	fmt.Println()
}
```

### Answer

`0:h 1:é 3:l 4:l 5:o ` (note the jump from 1 to 3)

### Why

`range` over a string decodes UTF-8: `r` is a rune, but `i` is the *byte
offset* where that rune starts. Because `é` occupies bytes 1–2, the next
index is 3. Assuming range indices are consecutive character positions is
the classic off-by-encoding bug.

## go-L2-06-strings-runes-q04
```yaml
id: go-L2-06-strings-runes-q04
skill: go
level: L2
lesson: go-L2-06-strings-runes
format: mcq
difficulty: 2
tags: [index-expressions, bytes, runes]
source: https://go.dev/blog/strings
last-verified: 2026-09-26
status: verified
```

### Stem

For a string `s`, what is the type and meaning of the expression `s[1]`?

### Options

- A) A `byte` — the raw second byte of the UTF-8 encoding
- B) A `rune` — the second character
- C) A `byte` — the second character, re-encoded if multibyte
- D) A `string` of length one
### Answer

A

### Why

Indexing a string accesses individual bytes of its underlying UTF-8 data,
with no decoding. For ASCII text byte and character coincide, which is
exactly why the distinction bites only when non-ASCII input arrives in
production.

### Why not

- B) Rune-wise access requires `range` or a `[]rune` conversion.
- C) There is no re-encoding — a multibyte character's *fragment* is what
  you get.
- D) Python's `s[1]` returns a one-character string; Go's does not.
## go-L2-06-strings-runes-q05
```yaml
id: go-L2-06-strings-runes-q05
skill: go
level: L2
lesson: go-L2-06-strings-runes
format: fill-blank
difficulty: 2
tags: [utf8, rune-count]
source: https://pkg.go.dev/unicode/utf8#RuneCountInString
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so `n` is the number of *characters* (runes) in `s`, not the
number of bytes.

### Code

```go
import "unicode/utf8"

n := utf8.____(s)
```

### Answer

`RuneCountInString`

### Why

`utf8.RuneCountInString` decodes the string and counts runes without
allocating; it is the standard answer to "how long is this string, in
characters". (`utf8.RuneCount` is the `[]byte` sibling; `len([]rune(s))`
gives the same number at the cost of a copy.)

## go-L2-06-strings-runes-q06
```yaml
id: go-L2-06-strings-runes-q06
skill: go
level: L2
lesson: go-L2-06-strings-runes
format: predict-output
difficulty: 2
tags: [rune-conversion, len-bytes]
source: https://go.dev/blog/strings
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
	s := "héllo"
	r := []rune(s)
	fmt.Println(len(s), len(r))
}
```

### Answer

`6 5`

### Why

Converting a string to `[]rune` decodes every UTF-8 sequence into one
`rune` element, so the slice length is the character count (5) while string
`len` remains the byte count (6). The conversion allocates and copies —
fine for a lookup, wasteful in a hot loop.

## go-L2-06-strings-runes-q07
```yaml
id: go-L2-06-strings-runes-q07
skill: go
level: L2
lesson: go-L2-06-strings-runes
format: debug-snippet
difficulty: 3
tags: [utf8, byte-iteration, mojibake]
source: https://go.dev/blog/strings
last-verified: 2026-09-26
status: verified
```

### Stem

This function is supposed to echo its input, but for `"héllo"` it prints
`hÃ©llo`. What is the fix?

### Code

```go
func echo(s string) {
	for i := 0; i < len(s); i++ {
		fmt.Print(string(s[i]))
	}
	fmt.Println()
}
```

### Options

- A) Print with `%d` instead of `string(...)`
- B) Convert the input once with `s = string([]byte(s))` so the bytes
  are reassembled into valid UTF-8 before the loop runs
- C) Compare with `strings.EqualFold` before printing
- D) Iterate runes instead of bytes: `for _, r := range s {
  fmt.Print(string(r)) }`
### Answer

D

### Why

`s[i]` is a single byte; `string(byte)` treats that byte's value as a *code
point* and re-encodes it in UTF-8. Each half of the two-byte `é` (0xC3,
0xA9) becomes its own character — `Ã` and `©`. Ranging over the string
decodes whole runes, so `string(r)` reproduces the original character.

### Why not

- A) `%d` would print byte values as integers — different output, still not
  the input.
- B) `string([]byte(s))` is an identity round-trip; the loop still splits
  runes.
- C) Case-insensitive comparison is unrelated to the encoding corruption.
## go-L2-06-strings-runes-q08
```yaml
id: go-L2-06-strings-runes-q08
skill: go
level: L2
lesson: go-L2-06-strings-runes
format: mcq
difficulty: 2
tags: [rune, byte, type-aliases]
source: https://go.dev/ref/spec#Numeric_types
last-verified: 2026-09-26
status: verified
```

### Stem

What are `byte` and `rune`, in terms of Go's type system?

### Options

- A) Aliases: `byte` for `uint8`, `rune` for `int32`
- B) Distinct named types with their own method sets
- C) Built-in struct types wrapping an integer
- D) Aliases: `byte` for `uint8`, `rune` for `uint32`
### Answer

A

### Why

The spec lists both as aliases, fully interchangeable with their underlying
types: `byte` = `uint8`, `rune` = `int32`. `rune` is *signed* and 32-bit so
it can hold any Unicode code point plus sentinel values like `-1` used by
some scanners.

### Why not

- B) Aliases are not distinct types — `var b byte` and `var u uint8` have
  identical type; no conversion needed between them.
- C) No boxing exists; both are plain integers.
- D) Wrong signedness: a `uint32` rune couldn't represent negative
  sentinels, and the spec says `int32`.
## go-L2-06-strings-runes-q09
```yaml
id: go-L2-06-strings-runes-q09
skill: go
level: L2
lesson: go-L2-06-strings-runes
format: what-breaks
difficulty: 3
tags: [utf8, slicing, truncation]
source: https://go.dev/blog/strings
last-verified: 2026-09-26
status: verified
```

### Stem

A service truncates user display names for a UI badge with `name[:8]` and
sends the result as JSON. What breaks when a user's name contains
non-ASCII characters around that position?

### Scenario

A user registers the name `"Müller-Schmidt"`; byte 8 falls inside a
multibyte character for some such names.

### Options

- A) Nothing — strings are sequences of runes in Go, so `name[:8]`
  takes the first eight characters no matter how many bytes each one
  occupies; slice expressions decode UTF-8 transparently precisely so
  that international names never get cut mid-character
- B) The slice panics because index 8 is not a character boundary
- C) The slice can cut a UTF-8 sequence in half, producing an invalid-UTF-8
  string that downstream encoders reject or mangle (JSON encoding replaces
  the fragment with U+FFFD)
- D) Go automatically rounds the slice down to the nearest rune boundary
### Answer

C

### Why

String slicing operates on bytes with no boundary check, so `name[:8]` can
end mid-rune, leaving a trailing invalid byte sequence. Go strings are
allowed to hold invalid UTF-8; the damage surfaces downstream —
`encoding/json` substitutes U+FFFD for invalid bytes, other systems reject
the payload. Truncate on a rune boundary (range, or `utf8.DecodeRuneInString`
stepping) instead.

### Why not

- A) Strings are byte sequences; the rune view is opt-in via `range` or
  `[]rune`.
- B) Byte slicing never panics on non-boundaries; silence is the problem.
- D) No such rounding exists in the language.
## go-L2-06-strings-runes-q10
```yaml
id: go-L2-06-strings-runes-q10
skill: go
level: L2
lesson: go-L2-06-strings-runes
format: fill-blank
difficulty: 2
tags: [strings-builder, efficiency]
source: https://pkg.go.dev/strings#Builder
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank to accumulate the parts efficiently — minimizing copying
compared to `result += p` in the loop.

### Code

```go
var b strings.____
for _, p := range parts {
	b.WriteString(p)
}
result := b.String()
```

### Answer

`Builder`

### Why

`strings.Builder` accumulates into an internal `[]byte` that grows
amortized, and its `String()` returns the result without a final copy
(it reuses the buffer via unsafe internally). Repeated `+=` instead
allocates a fresh string per iteration — quadratic total copying.

## go-L2-06-strings-runes-q11
```yaml
id: go-L2-06-strings-runes-q11
skill: go
level: L2
lesson: go-L2-06-strings-runes
format: predict-output
difficulty: 3
tags: [strings-split, empty-elements]
source: https://pkg.go.dev/strings#Split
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
	"strings"
)

func main() {
	parts := strings.Split("a,b,,c", ",")
	fmt.Println(len(parts), parts)
}
```

### Answer

`4 [a b  c]`

### Why

`Split` returns all substrings between separators, *including empty ones* —
the `,,` yields an empty string element, so the length is 4 and the printed
slice shows the gap as two adjacent spaces. Code that assumes non-empty
elements (e.g. indexing into each part) breaks on doubled separators.

## go-L2-06-strings-runes-q12
```yaml
id: go-L2-06-strings-runes-q12
skill: go
level: L2
lesson: go-L2-06-strings-runes
format: mcq
difficulty: 3
tags: [utf8, replacement-char, range-strings]
source: https://go.dev/ref/spec#For_range
last-verified: 2026-09-26
status: verified
```

### Stem

While ranging over a string, the iteration hits a byte sequence that is not
valid UTF-8. What does that iteration produce?

### Options

- A) The iteration skips ahead to the next valid sequence silently
- B) The rune U+FFFD (replacement character), and the index advances one
  byte
- C) A panic: invalid UTF-8 encoding
- D) The raw byte widened to a rune
### Answer

B

### Why

The spec defines this exactly: on invalid UTF-8, the value is `0xFFFD` (the
Unicode replacement character) and the loop advances a single byte. Go
never validates strings on construction, so this rule is what keeps `range`
total — corrupt input degrades to replacement runes instead of failing.

### Why not

- A) The bad *byte* is consumed one at a time and reported — visible, not
  skipped.
- C) No string operation in the language panics on invalid encoding.
- D) Widening the raw byte is what a `[]byte`-index loop does, not `range`
  over the string.
