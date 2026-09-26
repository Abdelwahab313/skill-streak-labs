---
lesson: go-L1-01-syntax-basics
title: Syntax basics
skill: go
track: language-core
level: L1
status: verified
version-pin: "Go 1.23"
question-count: 12
updated: 2026-09-26
---

## go-L1-01-syntax-basics-q01
```yaml
id: go-L1-01-syntax-basics-q01
skill: go
level: L1
lesson: go-L1-01-syntax-basics
format: mcq
difficulty: 1
tags: [short-var-decl, scope]
source: https://go.dev/ref/spec#Short_variable_declarations
last-verified: 2026-09-26
status: verified
```

### Stem

In which scope does Go allow the short variable declaration form `x := 5`?

### Options

- A) Inside function bodies only
- B) Anywhere a `var` declaration is allowed
- C) Inside function bodies and inside `const` blocks
- D) At package level only
### Answer

A

### Why

The spec restricts short variable declarations to inside functions: `:=` may
appear in function bodies and in the init clauses of `if`/`for`/`switch`. At
package level, declarations must use a keyword (`var`, `const`, `type`,
`func`).

### Why not

- B) Assumes `:=` is pure sugar for `var`; it is not valid at package level.
- C) `const` blocks use `=` with the `const` keyword; mixing in `:=` is a
  syntax error.
- D) Reverses the rule — package level is exactly where `:=` is forbidden.
## go-L1-01-syntax-basics-q02
```yaml
id: go-L1-01-syntax-basics-q02
skill: go
level: L1
lesson: go-L1-01-syntax-basics
format: predict-output
difficulty: 2
tags: [for-loop, range-over-int]
source: https://go.dev/doc/go1.22
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print? (Module declares `go 1.23`.)

### Code

```go
package main

import "fmt"

func main() {
	for i := range 3 {
		fmt.Print(i)
	}
}
```

### Answer

`012`

### Why

Since Go 1.22, `for ... range` accepts an integer n and iterates i = 0, 1,
…, n-1. `fmt.Print` adds no separators or newline between calls, so the
digits run together.

## go-L1-01-syntax-basics-q03
```yaml
id: go-L1-01-syntax-basics-q03
skill: go
level: L1
lesson: go-L1-01-syntax-basics
format: fill-blank
difficulty: 1
tags: [var-declaration, zero-values]
source: https://go.dev/ref/spec#Variable_declarations
last-verified: 2026-09-26
status: verified
```

### Stem

Complete this package-level declaration so `count` has type `int` and starts
at its zero value.

### Code

```go
package store

____ count int
```

### Answer

`var` (only accepted answer — `const` requires an initializer expression, and
`:=` is not allowed at package level)

### Why

`var` declares a variable and, with no initializer, sets it to the type's
zero value (0 for `int`). Constants must be given a value at declaration, so
`var` is the only keyword that fits.

## go-L1-01-syntax-basics-q04
```yaml
id: go-L1-01-syntax-basics-q04
skill: go
level: L1
lesson: go-L1-01-syntax-basics
format: mcq
difficulty: 1
tags: [unused-variables, compile-errors]
source: https://go.dev/doc/faq#unused_variables_and_imports
last-verified: 2026-09-26
status: verified
```

### Stem

A function declares a local variable and never reads it. What does the Go
compiler do?

### Options

- A) Compiles it and panics at runtime on first use of the function
- B) Emits a warning and compiles anyway
- C) Refuses to compile with a "declared and not used" error
- D) Compiles it and lets the optimizer delete the variable silently
### Answer

C

### Why

Go makes unused local variables a hard compile error, not a lint warning —
the FAQ's rationale is that an unused variable may indicate a bug, and that
the compiler reports no warnings at all, only errors ("if it's worth
complaining about, it's worth fixing in the code"). (Package-level variables
and unused *parameters* are exempt.)

### Why not

- A) Confuses a compile-time rule with runtime behavior — nothing about
  unused variables can panic.
- B) Imports the C/Java compiler model where unused-variable diagnostics are
  warnings.
- D) Optimizers in other toolchains do this; Go rejects the code before
  optimization.
## go-L1-01-syntax-basics-q05
```yaml
id: go-L1-01-syntax-basics-q05
skill: go
level: L1
lesson: go-L1-01-syntax-basics
format: predict-output
difficulty: 2
tags: [switch, fallthrough]
source: https://go.dev/ref/spec#Expression_switches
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
	switch n := 1; n {
	case 1:
		fmt.Println("one")
	case 2:
		fmt.Println("two")
	default:
		fmt.Println("other")
	}
}
```

### Options

- A) `one` then `two` then `other`
- B) `one` then `two`
- C) `one`
- D) `other`
### Answer

C

### Why

Go `switch` cases break implicitly: after a matching case's statements run,
control leaves the switch. Falling into the next case requires an explicit
`fallthrough` statement.

### Why not

- A) Assumes full C-style fall-through when `break` is missing.
- B) Assumes one level of C-style fall-through into the next case.
- D) Assumes `default` always runs, like a finally-block; it runs only when
  no case matches.
## go-L1-01-syntax-basics-q06
```yaml
id: go-L1-01-syntax-basics-q06
skill: go
level: L1
lesson: go-L1-01-syntax-basics
format: debug-snippet
difficulty: 2
tags: [semicolons, braces, compile-errors]
source: https://go.dev/ref/spec#Semicolons
last-verified: 2026-09-26
status: verified
```

### Stem

This file fails to compile with `syntax error: unexpected semicolon or
newline before {`. What is wrong?

### Code

```go
package main

import "fmt"

func main()
{
	fmt.Println("hi")
}
```

### Options

- A) `fmt.Println` cannot be the only statement in a function
- B) `main` is missing an explicit `void` return type
- C) `main` must accept an `args []string` parameter
- D) The opening brace must stay on the same line as `func main()`; the lexer
  auto-inserts a semicolon at the end of the `func main()` line
### Answer

D

### Why

Go's grammar formally requires semicolons, and the lexer inserts one at each
line break that ends with a token that could end a statement — including
`)`. Putting `{` on the next line therefore parses as `func main();` followed
by a stray block, which is invalid. Allman-style bracing is impossible in Go.

### Why not

- A) A function body may contain any number of statements, including one.
- B) Go has no `void`; a function with no results simply omits the result
  list.
- C) `main` must take no parameters; arguments come from `os.Args`.
## go-L1-01-syntax-basics-q07
```yaml
id: go-L1-01-syntax-basics-q07
skill: go
level: L1
lesson: go-L1-01-syntax-basics
format: mcq
difficulty: 1
tags: [exported-identifiers, visibility]
source: https://go.dev/ref/spec#Exported_identifiers
last-verified: 2026-09-26
status: verified
```

### Stem

What makes a package-level identifier exported, i.e. accessible from other
packages that import it?

### Options

- A) Its name begins with an uppercase letter
- B) It is declared with an `export` keyword
- C) It is declared with a `public` modifier
- D) It is listed in the package's `go.mod` file
### Answer

A

### Why

Visibility in Go is encoded in the name itself: an identifier is exported
when its first character is an uppercase letter (and it is declared at
package level or is a field/method name). There are no visibility keywords.

### Why not

- B) `export` exists in JavaScript/TypeScript, not Go.
- C) `public`/`private` modifiers come from Java/C#; Go deliberately has
  none.
- D) `go.mod` declares the module path and dependencies, never API surface.
## go-L1-01-syntax-basics-q08
```yaml
id: go-L1-01-syntax-basics-q08
skill: go
level: L1
lesson: go-L1-01-syntax-basics
format: fill-blank
difficulty: 2
tags: [iota, constants]
source: https://go.dev/ref/spec#Iota
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so that `A == 0`, `B == 1`, and `C == 2`.

### Code

```go
const (
	A = ____
	B
	C
)
```

### Answer

`iota`

### Why

Within a `const` block, `iota` is the index of the current ConstSpec,
starting at 0. `B` and `C` have no expression, so they repeat the previous
expression (`iota`) with `iota` now 1 and 2.

## go-L1-01-syntax-basics-q09
```yaml
id: go-L1-01-syntax-basics-q09
skill: go
level: L1
lesson: go-L1-01-syntax-basics
format: predict-output
difficulty: 1
tags: [tuple-assignment, swap]
source: https://go.dev/ref/spec#Assignment_statements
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
	a, b := 1, 2
	a, b = b, a
	fmt.Println(a, b)
}
```

### Answer

`2 1`

### Why

In a tuple assignment, all right-hand operands are evaluated first, then
assigned left to right — so `a, b = b, a` swaps without a temporary
variable.

## go-L1-01-syntax-basics-q10
```yaml
id: go-L1-01-syntax-basics-q10
skill: go
level: L1
lesson: go-L1-01-syntax-basics
format: mcq
difficulty: 1
tags: [for-loop, while-loop]
source: https://go.dev/ref/spec#For_statements
last-verified: 2026-09-26
status: verified
```

### Stem

Which construct expresses a while-style loop ("repeat while a condition
holds") in Go?

### Options

- A) `while condition { }`
- B) `for condition { }`
- C) `do { } while condition`
- D) `loop condition { }`
### Answer

B

### Why

`for` is Go's only loop keyword. With just a condition it behaves exactly
like `while`; with nothing at all (`for { }`) it loops forever.

### Why not

- A) `while` is a keyword in C/Java/Python; Go removed it as redundant.
- C) Go has no `do`/`while` post-test loop; that shape needs a `for` with a
  conditional `break`.
- D) `loop` comes from Rust; Go has no such keyword.
## go-L1-01-syntax-basics-q11
```yaml
id: go-L1-01-syntax-basics-q11
skill: go
level: L1
lesson: go-L1-01-syntax-basics
format: debug-snippet
difficulty: 2
tags: [unused-imports, compile-errors]
source: https://go.dev/doc/faq#unused_variables_and_imports
last-verified: 2026-09-26
status: verified
```

### Stem

Why does this file fail to compile?

### Code

```go
package main

import (
	"fmt"
	"os"
)

func main() {
	fmt.Println("ready")
}
```

### Options

- A) Grouped import blocks require one package per file
- B) `os` is imported but never referenced — an unused import is a compile
  error
- C) `fmt.Println` needs at least two arguments
- D) `main` must call `os.Exit` before returning
### Answer

B

### Why

Unused imports are compile errors in Go, for build-speed and hygiene
reasons. Remove the import, use it, or — only for intentional side-effect
imports — alias it to the blank identifier (`_ "os"`).

### Why not

- A) Grouped (factored) import blocks are the standard style; any number of
  packages may appear.
- C) `Println` is variadic and accepts any number of arguments, including
  zero.
- D) Returning from `main` ends the program with status 0; `os.Exit` is
  optional.
## go-L1-01-syntax-basics-q12
```yaml
id: go-L1-01-syntax-basics-q12
skill: go
level: L1
lesson: go-L1-01-syntax-basics
format: mcq
difficulty: 2
tags: [string-literals, raw-strings]
source: https://go.dev/ref/spec#String_literals
last-verified: 2026-09-26
status: verified
```

### Stem

Which Go string literal form can span multiple source lines and leaves
backslashes uninterpreted?

### Options

- A) A triple-quoted literal `"""..."""`
- B) A double-quoted literal containing `\n` escapes
- C) A single-quoted literal `'...'`
- D) A raw string literal delimited by backquotes
### Answer

D

### Why

Raw string literals (`` `...` ``) take their content verbatim: backslashes
are ordinary characters and literal newlines are allowed, which is why they
are used for regexps and multi-line templates. Interpreted (double-quoted)
literals process escapes and cannot contain raw newlines.

### Why not

- A) Triple-quoted strings are Python syntax; Go has no such form.
- B) `\n` escapes produce newlines in the *value*, but the literal itself
  still cannot span source lines, and backslashes are interpreted.
- C) Single quotes delimit rune literals — exactly one character, not a
  string.
