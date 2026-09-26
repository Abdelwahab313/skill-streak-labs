---
lesson: go-L1-06-packages-modules
title: Packages & modules
skill: go
track: tooling
level: L1
status: verified
version-pin: "Go 1.23"
question-count: 12
updated: 2026-09-26
---

## go-L1-06-packages-modules-q01
```yaml
id: go-L1-06-packages-modules-q01
skill: go
level: L1
lesson: go-L1-06-packages-modules
format: command-recall
difficulty: 1
tags: [go-mod, modules, cli]
source: https://go.dev/ref/mod#go-mod-init
last-verified: 2026-09-26
status: verified
```

### Stem

You are starting a new project in an empty directory. Which command creates
its `go.mod`, with module path `example.com/hello`?

### Answer

`go mod init example.com/hello` (the module path argument may be omitted
only when it can be inferred, e.g. inside GOPATH — giving it explicitly is
the norm)

### Why

`go mod init` writes a new `go.mod` in the current directory, recording the
module path that import paths of packages inside the module are resolved
against.

## go-L1-06-packages-modules-q02
```yaml
id: go-L1-06-packages-modules-q02
skill: go
level: L1
lesson: go-L1-06-packages-modules
format: command-recall
difficulty: 2
tags: [go-mod-tidy, modules, cli]
source: https://go.dev/ref/mod#go-mod-tidy
last-verified: 2026-09-26
status: verified
```

### Stem

After adding and removing imports across the codebase, which command makes
`go.mod` match the source — adding missing module requirements and dropping
unused ones?

### Answer

`go mod tidy`

### Why

`go mod tidy` walks every package in the module, adds requirements needed to
build them, and removes requirements nothing imports anymore; it also
updates `go.sum`. It is the standard "make the module files true" step
before committing.

## go-L1-06-packages-modules-q03
```yaml
id: go-L1-06-packages-modules-q03
skill: go
level: L1
lesson: go-L1-06-packages-modules
format: mcq
difficulty: 1
tags: [package-main, executables]
source: https://go.dev/ref/spec#Program_execution
last-verified: 2026-09-26
status: verified
```

### Stem

What makes a Go program compile to a runnable executable rather than a
library?

### Options

- A) It is `package main` and declares `func main()`
- B) Any package works, as long as it contains a `main` function
- C) Its entry file is named `main.go`
- D) Its `go.mod` contains a `main` directive
### Answer

A

### Why

The spec ties program execution to a complete package called `main`
declaring a no-argument, no-result function `main`. Both halves are
required; everything else builds as an importable package.

### Why not

- B) A `main` function in another package is just an ordinary function.
- C) File names are irrelevant to the build; `main.go` is convention only.
- D) `go.mod` has `module`, `go`, `require` and friends — no entry-point
  directive.
## go-L1-06-packages-modules-q04
```yaml
id: go-L1-06-packages-modules-q04
skill: go
level: L1
lesson: go-L1-06-packages-modules
format: mcq
difficulty: 2
tags: [packages, directories]
source: https://go.dev/doc/code
last-verified: 2026-09-26
status: verified
```

### Stem

How many packages may the `.go` files in one directory declare (leaving
aside `_test` packages)?

### Options

- A) Any number, grouped by build tags
- B) Exactly one — all files in a directory share the same `package` clause
- C) One per file — each `.go` file declares its own package, the way
  Java ties one public class to each source file
- D) Two: one library package plus an optional `main`
### Answer

B

### Why

A package is defined as the set of source files in a single directory that
share a package name; the go tool refuses to build a directory whose files
disagree. One directory = one package is the structural rule of Go code
layout.

### Why not

- A) Build tags select which files compile, but the selected files must
  still agree on the package name.
- C) Java's one-public-class-per-file model; Go packages span files freely.
- D) A `main` package in the same directory as a library package is exactly
  the mixed-package error.
## go-L1-06-packages-modules-q05
```yaml
id: go-L1-06-packages-modules-q05
skill: go
level: L1
lesson: go-L1-06-packages-modules
format: cloze-config
difficulty: 2
tags: [go-mod, go-directive]
source: https://go.dev/ref/mod#go-mod-file-go
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank: this `go.mod` directive declares the language version the
module is written for.

### Config

```
module example.com/hello

____ 1.23.0
```

### Answer

`go`

### Why

The `go` directive records the minimum Go toolchain/language version the
module expects; it gates versioned language changes (like the 1.22 loop
variable semantics) per module.

## go-L1-06-packages-modules-q06
```yaml
id: go-L1-06-packages-modules-q06
skill: go
level: L1
lesson: go-L1-06-packages-modules
format: mcq
difficulty: 2
tags: [go-sum, module-verification]
source: https://go.dev/ref/mod#go-sum-files
last-verified: 2026-09-26
status: verified
```

### Stem

What does the `go.sum` file store?

### Options

- A) An index of the local build cache
- B) Version constraints like `>=1.2, <2.0` for each dependency
- C) The authoritative list of the module's dependencies
- D) Cryptographic checksums of module versions, used to verify downloads
### Answer

D

### Why

`go.sum` records SHA-256-based hashes of module content and their `go.mod`
files so later downloads can be verified bit-for-bit — it is a security
artifact, not a dependency list. The dependency requirements live in
`go.mod`.

### Why not

- A) The build cache lives under `GOCACHE`, unrelated to either file.
- B) npm/cargo-style range constraints don't exist; Go records exact minimum
  versions in `go.mod`.
- C) Mixing up the two files; `require` directives in `go.mod` are the
  dependency record.
## go-L1-06-packages-modules-q07
```yaml
id: go-L1-06-packages-modules-q07
skill: go
level: L1
lesson: go-L1-06-packages-modules
format: command-recall
difficulty: 2
tags: [go-run, cli]
source: https://pkg.go.dev/cmd/go#hdr-Compile_and_run_Go_program
last-verified: 2026-09-26
status: verified
```

### Stem

Which command compiles and immediately runs the `main` package in the
current directory, without leaving a binary behind?

### Answer

`go run .` (accepted: `go run main.go` when the package is a single file)

### Why

`go run` builds the named package to a temporary location and executes it —
the edit-run loop command. `go build` is its artifact-producing sibling.

## go-L1-06-packages-modules-q08
```yaml
id: go-L1-06-packages-modules-q08
skill: go
level: L1
lesson: go-L1-06-packages-modules
format: mcq
difficulty: 2
tags: [blank-imports, init, side-effects]
source: https://go.dev/ref/spec#Import_declarations
last-verified: 2026-09-26
status: verified
```

### Stem

Why would code import a package as `import _ "image/png"`?

### Options

- A) To speed up compilation: the blank name tells the compiler to
  skip type checking the package's exports and link it in without
  the usual analysis pass
- B) To mark the dependency as optional at runtime
- C) To run the package's `init` side effects (e.g. registering the PNG
  decoder) without referencing its exports
- D) To import only the package's types, not its functions
### Answer

C

### Why

A blank import compiles and initializes the package solely for its side
effects — `image/png`'s `init` registers its format with the `image`
package. Without `_`, importing a package you never mention is a compile
error.

### Why not

- A) The package is fully compiled and initialized; nothing is skipped.
- B) Go has no optional-dependency mechanism; all imports are linked in.
- D) There is no types-only import; that is TypeScript's `import type`.
## go-L1-06-packages-modules-q09
```yaml
id: go-L1-06-packages-modules-q09
skill: go
level: L1
lesson: go-L1-06-packages-modules
format: debug-snippet
difficulty: 2
tags: [import-paths, package-names, compile-errors]
source: https://go.dev/ref/spec#Qualified_identifiers
last-verified: 2026-09-26
status: verified
```

### Stem

This fails to compile with `undefined: random`. Why?

### Code

```go
package main

import (
	"fmt"
	"math/rand"
)

func main() {
	fmt.Println(random.Int())
}
```

### Options

- A) Code refers to a package by its package name (`rand`), which need not
  match other words in the import path — write `rand.Int()`
- B) Nested import paths always require an explicit alias
- C) `rand.Int` requires seeding before it is defined
- D) `math/rand` must be imported as two separate packages — one line
  for `math` and another for its `rand` subpackage, each resolved
  independently
### Answer

A

### Why

The import path (`"math/rand"`) locates the package; qualified identifiers
then use the package's declared name, `rand`. By convention the name is the
last path element — never some other word like `random`.

### Why not

- B) Aliases are optional and needed only for name collisions or clarity.
- C) Seeding affects values at runtime, never symbol resolution (and since
  Go 1.20 the global generator is auto-seeded).
- D) `math/rand` is one package whose path has two elements.
## go-L1-06-packages-modules-q10
```yaml
id: go-L1-06-packages-modules-q10
skill: go
level: L1
lesson: go-L1-06-packages-modules
format: predict-output
difficulty: 2
tags: [init, package-initialization]
source: https://go.dev/ref/spec#Package_initialization
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```go
package main

import "fmt"

var x = f()

func f() int {
	fmt.Print("var ")
	return 1
}

func init() {
	fmt.Print("init ")
}

func main() {
	fmt.Print("main")
}
```

### Answer

`var init main`

### Why

Package initialization order is: package-level variable initializers first,
then `init` functions, and only then does `main` run. So `f()` prints
before `init`, which prints before `main`.

## go-L1-06-packages-modules-q11
```yaml
id: go-L1-06-packages-modules-q11
skill: go
level: L1
lesson: go-L1-06-packages-modules
format: fill-blank
difficulty: 2
tags: [import-aliases, imports]
source: https://go.dev/ref/spec#Import_declarations
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so the package can be referred to as `ht` in the code below.

### Code

```go
import ____ "net/http/httptest"

func newServer() {
	_ = ht.NewServer(nil)
}
```

### Answer

`ht`

### Why

An identifier before the import path declares a local alias for the package
name; all qualified references in the file then use the alias instead of the
default name `httptest`.

## go-L1-06-packages-modules-q12
```yaml
id: go-L1-06-packages-modules-q12
skill: go
level: L1
lesson: go-L1-06-packages-modules
format: command-recall
difficulty: 2
tags: [go-get, dependencies, cli]
source: https://go.dev/ref/mod#go-get
last-verified: 2026-09-26
status: verified
```

### Stem

Which command adds `github.com/google/uuid` as a dependency of the current
module (updating `go.mod`) at its latest version?

### Answer

`go get github.com/google/uuid` (accepted:
`go get github.com/google/uuid@latest` — with no version, `go get` uses
the `@upgrade` query, which for a module not yet required resolves to the
same version as `@latest`)

### Why

In module mode, `go get` resolves the requested module version, downloads
it, and updates `go.mod`/`go.sum`. Pinning uses the `@version` suffix
(`@v1.6.0`), the same syntax as upgrades and downgrades.
