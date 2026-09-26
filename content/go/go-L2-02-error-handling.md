---
lesson: go-L2-02-error-handling
title: Error handling
skill: go
track: language-core
level: L2
status: verified
version-pin: "Go 1.23"
question-count: 12
updated: 2026-09-26
---

## go-L2-02-error-handling-q01
```yaml
id: go-L2-02-error-handling-q01
skill: go
level: L2
lesson: go-L2-02-error-handling
format: mcq
difficulty: 2
tags: [error-conventions, multiple-returns]
source: https://go.dev/blog/error-handling-and-go
last-verified: 2026-09-26
status: verified
```

### Stem

What is the conventional way a Go function reports a recoverable failure to
its caller?

### Options

- A) Throw an exception the caller catches
- B) Set a package-level `Errno` variable that the caller inspects
  right after the call, the way C's standard library reports failure
- C) Panic, and let the caller recover
- D) Return an `error` as the last return value; callers check `err != nil`
### Answer

D

### Why

Errors are ordinary values returned alongside results; the `if err != nil`
check at the call site is the language's error-handling idiom. Control flow
stays explicit and local instead of jumping to a distant handler.

### Why not

- A) Go has no exceptions; panic/recover exists but is not for expected
  failures.
- B) The C errno model — racy and implicit; Go rejected it.
- C) Panics are reserved for programmer errors and unrecoverable states, not
  routine failures like a missing file.
## go-L2-02-error-handling-q02
```yaml
id: go-L2-02-error-handling-q02
skill: go
level: L2
lesson: go-L2-02-error-handling
format: fill-blank
difficulty: 2
tags: [sentinel-errors, errors-new]
source: https://pkg.go.dev/errors#New
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank to create a package-level sentinel error.

### Code

```go
var ErrNotFound = ____("not found")
```

### Answer

`errors.New`

### Why

`errors.New` constructs a fresh error value with a fixed message; each call
returns a distinct value, so a package-level `var` gives callers a stable
identity to match with `errors.Is`.

## go-L2-02-error-handling-q03
```yaml
id: go-L2-02-error-handling-q03
skill: go
level: L2
lesson: go-L2-02-error-handling
format: mcq
difficulty: 2
tags: [error-wrapping, fmt-errorf]
source: https://pkg.go.dev/fmt#Errorf
last-verified: 2026-09-26
status: verified
```

### Stem

Which `fmt.Errorf` verb wraps an underlying error so that `errors.Is` and
`errors.As` can still see it through the new message?

### Options

- A) `%s`
- B) `%e`
- C) `%w`
- D) `%v`
### Answer

C

### Why

`%w` (Go 1.13+) makes the returned error implement `Unwrap() error`,
chaining it to the operand; `Is`/`As` walk that chain. `%v`/`%s` flatten the
error into text and sever the chain.

### Why not

- A) `%s` likewise stringifies without wrapping.
- B) `%e` formats floating-point numbers in scientific notation; it has
  nothing to do with errors.
- D) `%v` renders the message only — the most common accidental way to break
  `errors.Is`.
## go-L2-02-error-handling-q04
```yaml
id: go-L2-02-error-handling-q04
skill: go
level: L2
lesson: go-L2-02-error-handling
format: predict-output
difficulty: 2
tags: [errors-is, error-wrapping]
source: https://pkg.go.dev/errors#Is
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```go
package main

import (
	"errors"
	"fmt"
)

func main() {
	base := errors.New("base")
	wrapped := fmt.Errorf("ctx: %w", base)
	fmt.Println(errors.Is(wrapped, base))
}
```

### Answer

`true`

### Why

`errors.Is` compares its target against every error in the chain produced by
repeatedly calling `Unwrap`. `%w` put `base` in `wrapped`'s chain, so the
match succeeds even though `wrapped != base`.

## go-L2-02-error-handling-q05
```yaml
id: go-L2-02-error-handling-q05
skill: go
level: L2
lesson: go-L2-02-error-handling
format: mcq
difficulty: 3
tags: [errors-as, errors-is]
source: https://pkg.go.dev/errors#As
last-verified: 2026-09-26
status: verified
```

### Stem

When do you reach for `errors.As` instead of `errors.Is`?

### Options

- A) When the error has been wrapped more than once — `errors.Is`
  checks only one level deep, while `errors.As` walks the whole
  chain regardless of how many layers of wrapping surround it
- B) When you need to extract an error of a specific *type* from the chain
  into a variable, to read its fields
- C) When you need to compare error message strings
- D) When converting an error to a string
### Answer

B

### Why

`Is` answers "is this specific sentinel value in the chain?"; `As` answers
"is there a `*PathError` (or other concrete type) in the chain?" and, if so,
assigns it through the target pointer so you can inspect fields like
`Path` or `Op`.

### Why not

- A) Both walk arbitrarily deep chains; wrap depth doesn't choose between
  them.
- C) Neither function looks at messages; message matching is the
  anti-pattern both exist to replace.
- D) Stringification is `err.Error()` or `fmt.Sprint(err)`.
## go-L2-02-error-handling-q06
```yaml
id: go-L2-02-error-handling-q06
skill: go
level: L2
lesson: go-L2-02-error-handling
format: debug-snippet
difficulty: 3
tags: [sentinel-errors, string-matching, errors-is]
source: https://go.dev/blog/go1.13-errors
last-verified: 2026-09-26
status: verified
```

### Stem

This code works today but breaks whenever an upstream layer rewords or wraps
the error. What is the robust replacement?

### Code

```go
f, err := os.Open(path)
if err != nil && err.Error() == "open config.yaml: no such file or directory" {
	return defaults(), nil
}
if err != nil {
	return nil, err
}
defer f.Close()
```

### Options

- A) Check `f == nil` instead of inspecting the error
- B) Match the sentinel through the chain: `errors.Is(err, fs.ErrNotExist)`
- C) Compare directly: `err == fs.ErrNotExist`
- D) Loosen the match: `strings.Contains(err.Error(), "no such file")`
### Answer

B

### Why

Error *messages* are not API; they change with paths, locales, wrapping and
Go releases. `os.Open` errors carry `fs.ErrNotExist` in their chain, and
`errors.Is` matches it regardless of how many `%w` layers surround it.

### Why not

- A) A nil file tells you *that* it failed, not *why*; the not-exist case
  becomes indistinguishable from permission errors.
- C) `==` fails the moment anyone wraps the error — `os.Open` already
  returns a `*PathError`, not the bare sentinel.
- D) Still string matching: quieter, but equally unstable across platforms
  and messages.
## go-L2-02-error-handling-q07
```yaml
id: go-L2-02-error-handling-q07
skill: go
level: L2
lesson: go-L2-02-error-handling
format: predict-output
difficulty: 3
tags: [errors-join, errors-is]
source: https://pkg.go.dev/errors#Join
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```go
package main

import (
	"errors"
	"fmt"
)

func main() {
	errA := errors.New("a")
	errB := errors.New("b")
	err := errors.Join(errA, errB)
	fmt.Println(errors.Is(err, errB))
}
```

### Answer

`true`

### Why

`errors.Join` (Go 1.20+) combines multiple errors into one whose chain
contains all of them; `errors.Is` reports true if the target matches *any*
joined error. This is the stdlib way to accumulate independent failures.

## go-L2-02-error-handling-q08
```yaml
id: go-L2-02-error-handling-q08
skill: go
level: L2
lesson: go-L2-02-error-handling
format: mcq
difficulty: 2
tags: [sentinel-errors, naming-conventions]
source: https://go.dev/blog/go1.13-errors
last-verified: 2026-09-26
status: verified
```

### Stem

What is the conventional form of an exported sentinel error in a Go package?

### Options

- A) `var ErrNotFound = errors.New("widget: not found")` at package level
- B) `const ErrNotFound = "widget: not found"`
- C) `type ErrNotFound string`
- D) `func ErrNotFound() error { return errors.New("not found") }`
### Answer

A

### Why

Sentinels are package-level `var`s named with the `Err` prefix, created once
with `errors.New` — a single stable value callers can match via
`errors.Is(err, pkg.ErrNotFound)`.

### Why not

- B) A string constant isn't an `error` and invites message comparison.
- C) A named type is the *custom error type* pattern (for `errors.As`), and
  its convention is a `...Error` suffix, not `Err...`.
- D) A constructor returns a *different* value each call, so identity
  matching breaks.
## go-L2-02-error-handling-q09
```yaml
id: go-L2-02-error-handling-q09
skill: go
level: L2
lesson: go-L2-02-error-handling
format: fill-blank
difficulty: 2
tags: [error-interface, custom-errors]
source: https://go.dev/ref/spec#Errors
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so `*parseError` satisfies the built-in `error` interface.

### Code

```go
type parseError struct {
	line int
	msg  string
}

func (e *parseError) ____() string {
	return fmt.Sprintf("line %d: %s", e.line, e.msg)
}
```

### Answer

`Error`

### Why

The predeclared interface is `type error interface { Error() string }`; any
type with that one method is an error. Custom types add structured fields
(here `line`) that callers retrieve with `errors.As`.

## go-L2-02-error-handling-q10
```yaml
id: go-L2-02-error-handling-q10
skill: go
level: L2
lesson: go-L2-02-error-handling
format: what-breaks
difficulty: 3
tags: [error-wrapping, errors-is, api-compatibility]
source: https://go.dev/blog/go1.13-errors
last-verified: 2026-09-26
status: verified
```

### Stem

A library function currently returns
`fmt.Errorf("load %s: %w", name, err)`. A refactor changes the verb to `%v`
"to simplify the message". What breaks for callers?

### Scenario

Callers today handle missing files with
`errors.Is(err, fs.ErrNotExist)` and extract `*fs.PathError` with
`errors.As`.

### Options

- A) `errors.Is` and `errors.As` stop matching — the underlying error is
  flattened into text and the chain is cut
- B) Only the message text changes; the underlying error still rides
  along inside the formatted string, so `errors.Is` and `errors.As`
  matching is unaffected by which verb produced the message
- C) `errors.Is` starts panicking on the new error
- D) The code no longer compiles at the callers
### Answer

A

### Why

`%w` is what records the wrapped error and produces the `Unwrap` method;
with `%v` the result is a plain error whose chain ends at itself. Callers'
sentinel and type matching silently return false — behavior changes with no
compile-time signal, which is why unwrapping is part of a function's API
contract.

### Why not

- B) Mistakes `%w` for a formatting nicety; the rendered message is actually
  identical — the *chain* is what differs.
- C) `errors.Is` never panics on ordinary errors; it just stops finding the
  target.
- D) Both verbs produce an `error`; signatures are unchanged.
## go-L2-02-error-handling-q11
```yaml
id: go-L2-02-error-handling-q11
skill: go
level: L2
lesson: go-L2-02-error-handling
format: mcq
difficulty: 2
tags: [error-interface]
source: https://go.dev/ref/spec#Errors
last-verified: 2026-09-26
status: verified
```

### Stem

What is the definition of the built-in `error` interface?

### Options

- A) `interface { String() string }`
- B) A struct with `Code int` and `Message string` fields
- C) `interface { Error() string }`
- D) `interface { Err() error }`
### Answer

C

### Why

The spec predeclares `error` as the single-method interface `Error()
string`. Its smallness is the design: anything that can describe itself as a
string can be an error, and richer data lives in concrete types behind it.

### Why not

- A) `String() string` is `fmt.Stringer` — adjacent and often confused, but
  a different interface.
- B) Structured code/message shapes are gRPC/HTTP-API conventions, not the
  language definition.
- D) `Err() error` is a method some types (like `context.Context`) have; it
  is not the error interface.
## go-L2-02-error-handling-q12
```yaml
id: go-L2-02-error-handling-q12
skill: go
level: L2
lesson: go-L2-02-error-handling
format: debug-snippet
difficulty: 3
tags: [shadowing, short-var-decl, compile-errors]
source: https://go.dev/ref/spec#Short_variable_declarations
last-verified: 2026-09-26
status: verified
```

### Stem

The author intended to store the computed value in the package-level
`result`, but the build fails with `declared and not used: result`. What
happened?

### Code

```go
package job

var result string

func compute() (string, error) {
	return "done", nil
}

func run() error {
	result, err := compute()
	return err
}
```

### Options

- A) `err` needed a prior `var err error` declaration for `:=` to
  work: with two names on the left, the compiler requires every one
  of them to have been declared beforehand
- B) `compute` must be called with `go` to populate package state
- C) Package-level variables are read-only inside functions
- D) `:=` declared a *new local* `result` that shadows the package variable
  and is never read — assign instead: `var err error` then
  `result, err = compute()`
### Answer

D

### Why

Because at least one new variable (`err`) appears on the left, `:=` is legal
— but it creates new variables for *every* plain identifier on the left in
this scope, including a fresh local `result`. The package variable is
untouched and the unused local trips the compiler. Using `=` (with `err`
declared separately) targets the package variable.

### Why not

- A) Backwards: `:=` is what *doesn't* need prior declaration; the problem
  is that it declares too much.
- B) `go` changes scheduling, not scoping.
- C) Functions assign to package variables freely; that is what mutable
  package state is.
