---
lesson: rust-L2-03-error-propagation
title: "`?`, From & error types"
skill: rust
track: error-handling
level: L2
status: verified
version-pin: "Rust 1.98 (edition 2024)"
question-count: 12
updated: 2026-09-26
---

## rust-L2-03-error-propagation-q01

```yaml
id: rust-L2-03-error-propagation-q01
skill: rust
level: L2
lesson: rust-L2-03-error-propagation
format: debug-snippet
difficulty: 2
tags: [question-mark, from-conversion, e0277]
source: https://doc.rust-lang.org/book/ch09-02-recoverable-errors-with-result.html
last-verified: 2026-09-26
status: verified
```

### Stem

rustc reports `` error[E0277]: `?` couldn't convert the error to
`ParseIntError` `` on line 5: "the trait `From<std::io::Error>` is not
implemented for `ParseIntError`". What is the underlying rule?

### Code

```rust
use std::fs;
use std::num::ParseIntError;

fn read_port(path: &str) -> Result<u16, ParseIntError> {
    let text = fs::read_to_string(path)?;
    let port = text.trim().parse::<u16>()?;
    Ok(port)
}

fn main() {
    println!("{:?}", read_port("port.txt"));
}
```

### Options

- A) `?` may be used only once per function, and the second use on
  line 6 confuses the compiler about the error type on line 5
- B) `?` converts errors via `From` into the function's error type,
  and no `io::Error` to `ParseIntError` conversion exists
- C) `?` needs every error type in the function to implement `Copy`,
  and `io::Error` owns heap data, so it cannot be propagated
- D) `?` on `read_to_string` needs the file to exist at compile time,
  and `port.txt` is missing from the crate's source directory

### Answer

B

### Why

`?` on `Err(e)` returns `Err(From::from(e))`, converting into the error
type in the function's signature. Two different error sources need a
common target: `Box<dyn std::error::Error>`, or your own enum with
`From` impls for both `io::Error` and `ParseIntError`.

### Why not

- A) `?` can appear any number of times; rustc flags line 5 alone.
- C) Errors are moved, not copied; `Copy` is irrelevant to `?`.
- D) File I/O happens at runtime; the compiler never opens `port.txt`.

## rust-L2-03-error-propagation-q02

```yaml
id: rust-L2-03-error-propagation-q02
skill: rust
level: L2
lesson: rust-L2-03-error-propagation
format: fill-blank
difficulty: 2
tags: [from-trait, custom-errors]
source: https://doc.rust-lang.org/reference/expressions/operator-expr.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so `?` can turn a `ParseIntError` into an `AppError`
automatically.

### Code

```rust
use std::num::ParseIntError;

#[derive(Debug)]
enum AppError {
    Parse(ParseIntError),
}

impl ____<ParseIntError> for AppError {
    fn from(e: ParseIntError) -> Self {
        AppError::Parse(e)
    }
}
```

### Answer

`From` (accepted: `std::convert::From`)

### Why

`?` desugars an `Err(e)` into `return Err(From::from(e))`. Implementing
`From<ParseIntError> for AppError` is exactly the conversion it looks
for; `Into` then comes for free through std's blanket impl.

## rust-L2-03-error-propagation-q03

```yaml
id: rust-L2-03-error-propagation-q03
skill: rust
level: L2
lesson: rust-L2-03-error-propagation
format: predict-output
difficulty: 2
tags: [question-mark, custom-errors, debug-format]
source: https://doc.rust-lang.org/reference/expressions/operator-expr.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```rust
use std::num::ParseIntError;

#[derive(Debug)]
enum AppError {
    Parse(ParseIntError),
}

impl From<ParseIntError> for AppError {
    fn from(e: ParseIntError) -> Self {
        AppError::Parse(e)
    }
}

fn port(s: &str) -> Result<u16, AppError> {
    Ok(s.parse::<u16>()?)
}

fn main() {
    println!("{:?}", port("80a"));
}
```

### Answer

`Err(Parse(ParseIntError { kind: InvalidDigit }))`

### Why

`"80a"` fails to parse with a `ParseIntError` of kind `InvalidDigit`.
`?` returns early, passing the error through `From::from`, which wraps
it in `AppError::Parse`; the derived `Debug` prints the nesting.

## rust-L2-03-error-propagation-q04

```yaml
id: rust-L2-03-error-propagation-q04
skill: rust
level: L2
lesson: rust-L2-03-error-propagation
format: mcq
difficulty: 2
tags: [question-mark, desugaring]
source: https://doc.rust-lang.org/reference/expressions/operator-expr.html
last-verified: 2026-09-26
status: verified
```

### Stem

Inside `fn f() -> Result<T, MyError>`, what does `let v = expr?;` do
when `expr` is `Err(e)`?

### Options

- A) Panics with the `Debug` form of `e`, like `unwrap` does, but with a
  shorter message that also includes the caller's line
- B) Assigns `v` the default value for its type and records `e` so that
  the function can return it later at its closing brace
- C) Returns `Err(e)` from `f` unchanged, so the function's error type
  must be exactly the same type as the error in `expr`
- D) Returns `Err(From::from(e))` from `f` immediately, converting the
  error into `MyError` on the way out of the function

### Answer

D

### Why

The Reference: for `Result`, `?` evaluates `Ok(val)` to `val` and turns
`Err(e)` into `return Err(From::from(e))`. The conversion is why one
function can propagate several error types into one return type.

### Why not

- A) That is `unwrap`/`expect`; `?` never panics.
- B) There is no deferred error; `?` returns on the spot.
- C) Identical types work (via the reflexive `From<T> for T`), but they
  are not required.

## rust-L2-03-error-propagation-q05

```yaml
id: rust-L2-03-error-propagation-q05
skill: rust
level: L2
lesson: rust-L2-03-error-propagation
format: predict-output
difficulty: 2
tags: [map-err, display, parse-int-error]
source: https://doc.rust-lang.org/std/error/trait.Error.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```rust
fn main() {
    let r = "abc".parse::<i32>().map_err(|e| e.to_string());
    println!("{r:?}");
}
```

### Answer

`Err("invalid digit found in string")`

### Why

`map_err` transforms only the error side. `to_string()` uses the
error's `Display` impl, whose message for this `ParseIntError` is
"invalid digit found in string" (lowercase, no trailing punctuation, per
the `Error` trait's message conventions). `{:?}` then quotes the
`String`.

## rust-L2-03-error-propagation-q06

```yaml
id: rust-L2-03-error-propagation-q06
skill: rust
level: L2
lesson: rust-L2-03-error-propagation
format: mcq
difficulty: 3
tags: [box-dyn-error, downcasting, api-design]
source: https://doc.rust-lang.org/std/error/trait.Error.html
last-verified: 2026-09-26
status: verified
```

### Stem

A library returns `Result<Config, Box<dyn Error>>`. A caller wants to
retry only on "file not found". What does the boxed error cost them?

### Options

- A) The concrete type is erased, so the caller must `downcast_ref` to
  `io::Error` to inspect it instead of matching an enum
- B) Nothing, because `Box<dyn Error>` can be matched directly on the
  `io::ErrorKind` variants just like an owned enum value
- C) The error message, because boxing an error keeps only its `Debug`
  output and drops the `Display` text and the source chain
- D) Thread safety, because `Box<dyn Error>` can never be sent across
  threads and so cannot be returned from any worker

### Answer

A

### Why

`dyn Error` erases the concrete type: the caller only sees the `Error`
trait's methods. To branch on specifics it must try `downcast_ref::<
io::Error>()` and hope the library did not wrap it. A library-defined
error enum lets callers `match` exhaustively instead.

### Why not

- B) Trait objects cannot be pattern-matched against a concrete type's
  variants.
- C) Both `Display` and `Debug` stay available, and `source()` still
  walks the chain.
- D) `Box<dyn Error>` lacks `Send`, but `Box<dyn Error + Send + Sync>`
  is the common threaded form; it is not inherently impossible.

## rust-L2-03-error-propagation-q07

```yaml
id: rust-L2-03-error-propagation-q07
skill: rust
level: L2
lesson: rust-L2-03-error-propagation
format: debug-snippet
difficulty: 2
tags: [error-trait, display, supertraits]
source: https://doc.rust-lang.org/std/error/trait.Error.html
last-verified: 2026-09-26
status: verified
```

### Stem

rustc reports `` error[E0277]: `ConfigError` doesn't implement
`std::fmt::Display` `` on the `impl` line. What is missing?

### Code

```rust
#[derive(Debug)]
struct ConfigError;

impl std::error::Error for ConfigError {}

fn main() {}
```

### Options

- A) A `description()` method, because `Error` has no provided methods
  and every implementation must write each one out
- B) A `source()` method returning `None`, because the compiler must
  know whether the error wraps a lower-level cause
- C) An `impl std::fmt::Display for ConfigError`, because `Error` has
  `Debug` and `Display` as supertraits
- D) A `#[derive(Error)]` attribute, because std's `Error` trait can
  only be implemented through its built-in derive macro

### Answer

C

### Why

`pub trait Error: Debug + Display`: every error type must be printable
both for developers (`Debug`, derived here) and for users (`Display`,
missing). All `Error` methods have defaults, so once `Display` exists
the empty impl block compiles.

### Why not

- A) `description` is provided (and deprecated); nothing must be
  written in the impl body.
- B) `source` is provided with a default of `None`.
- D) std ships no `Error` derive; that comes from crates such as
  `thiserror`.

## rust-L2-03-error-propagation-q08

```yaml
id: rust-L2-03-error-propagation-q08
skill: rust
level: L2
lesson: rust-L2-03-error-propagation
format: what-breaks
difficulty: 3
tags: [ok-method, error-context, option]
source: https://doc.rust-lang.org/book/ch09-02-recoverable-errors-with-result.html
last-verified: 2026-09-26
status: verified
```

### Stem

To make a function compile, a PR changes it to return `Option<Config>`
and uses `.ok()?`. What breaks for the on-call engineer?

### Scenario

```rust
fn load(path: &str) -> Option<Config> {
    let text = std::fs::read_to_string(path).ok()?;
    parse_config(&text)
}
```

The config file sometimes has the wrong permissions in production.

### Options

- A) The program now panics on a permission error, because `.ok()`
  unwraps the `Result` before `?` gets a chance to see it
- B) The cause is discarded: a permissions failure and a missing file
  both come back as `None`, with nothing to log or match on
- C) Compilation fails, because `?` on an `Option` is not allowed in a
  function whose return type is also `Option`
- D) Every call now reads the file twice, because `.ok()` clones the
  `Result` so that the original error can still be dropped

### Answer

B

### Why

`Result::ok` converts `Err(e)` into `None`, dropping `e`. The function
still compiles and propagates absence, but the `io::Error` (and its
`ErrorKind::PermissionDenied`) is gone — the caller cannot tell "no
file" from "unreadable file". Keep a `Result` and convert with
`map_err`/`?` instead.

### Why not

- A) `.ok()` never panics; it is a lossy conversion.
- C) `?` on `Option` in an `Option`-returning function is exactly what
  is allowed; only mixing `Result` and `Option` is not.
- D) `ok()` consumes the `Result`; there is no clone and no second read.

## rust-L2-03-error-propagation-q09

```yaml
id: rust-L2-03-error-propagation-q09
skill: rust
level: L2
lesson: rust-L2-03-error-propagation
format: predict-output
difficulty: 3
tags: [main-result, termination, exit-status]
source: https://doc.rust-lang.org/std/process/trait.Termination.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

What does this program write to stderr, and with what exit status does
it end?

### Code

```rust
fn main() -> Result<(), String> {
    println!("starting");
    Err(String::from("boom"))
}
```

### Options

- A) stderr gets `Error: "boom"` — the error's `Debug` form, quotes
  included — and the process exits with status 1
- B) stderr gets `Error: boom` — the error's `Display` form without
  quotes — and the process exits with status 1
- C) stderr gets `thread 'main' panicked` followed by `boom`, and the
  process exits with status 101 as a panic does
- D) stderr gets nothing at all; the `Err` is only reflected in the
  exit status, which is set to 1 for any error

### Answer

A

### Why

`main` may return any `Result<T, E>` with `E: Debug`. std's
`Termination` impl for `Result` (std/src/process.rs, lines 2718–2728 in
1.98) prints `Error: {err:?}` to stderr and returns
`ExitCode::FAILURE` — `1` on Linux. For a `String` the `Debug` form
includes the quotes, which is why friendlier binaries print their own
message instead.

### Why not

- B) The bound is `E: Debug`, not `Display`; `Display` is never used
  here.
- C) Returning `Err` is not a panic — no unwinding, no status 101.
- D) The error is printed; only `Ok(())` is silent.

## rust-L2-03-error-propagation-q10

```yaml
id: rust-L2-03-error-propagation-q10
skill: rust
level: L2
lesson: rust-L2-03-error-propagation
format: debug-snippet
difficulty: 2
tags: [question-mark, option-to-result, ok-or]
source: https://doc.rust-lang.org/book/ch09-02-recoverable-errors-with-result.html
last-verified: 2026-09-26
status: verified
```

### Stem

rustc reports ``the `?` operator can only be used on `Result`s, not
`Option`s, in a function that returns `Result` ``. Which fix keeps the
early return and yields `Err("empty input")` for `""`?

### Code

```rust
fn first_char(s: &str) -> Result<char, String> {
    let c = s.chars().next()?;
    Ok(c)
}

fn main() {
    println!("{:?}", first_char(""));
}
```

### Options

- A) Change the return type to `Option<char>` and keep the body, so
  that the empty case is reported as `Err` by the caller's `?`
- B) Replace `?` with `.unwrap()`, which returns early from the
  function with an error when the iterator yields nothing
- C) Replace `?` with `.ok()?`, which converts the `Option` into the
  `Result` that the function's return type expects
- D) Write `s.chars().next().ok_or("empty input")?` so a `None` becomes
  an `Err` before `?` propagates it

### Answer

D

### Why

`?` does not convert between `Option` and `Result`. `ok_or` turns
`None` into `Err("empty input")`; `?` then returns it, converting the
`&str` into the function's `String` error through `From`. The program
prints `Err("empty input")`.

### Why not

- A) The function would return `None`, never an `Err`, and the caller
  may not use `?` at all.
- B) `unwrap` panics on `None`; it does not return anything.
- C) `ok()` is a `Result` method that makes an `Option`; `Option` has no
  `ok()` method at all.

## rust-L2-03-error-propagation-q11

```yaml
id: rust-L2-03-error-propagation-q11
skill: rust
level: L2
lesson: rust-L2-03-error-propagation
format: predict-output
difficulty: 3
tags: [unwrap-or, eager-evaluation, unwrap-or-else]
source: https://doc.rust-lang.org/std/option/enum.Option.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

What does this program print?

### Code

```rust
fn fallback() -> i32 {
    println!("computing fallback");
    0
}

fn main() {
    let a = Some(1).unwrap_or(fallback());
    let b = Some(2).unwrap_or_else(fallback);
    println!("{a} {b}");
}
```

### Answer

```
computing fallback
1 2
```

### Why

Arguments to `unwrap_or` are evaluated eagerly, before the method runs,
so `fallback()` executes even though the `Option` is `Some`.
`unwrap_or_else` takes a closure and calls it only on `None` — the std
docs recommend it whenever the fallback is a function call.

## rust-L2-03-error-propagation-q12

```yaml
id: rust-L2-03-error-propagation-q12
skill: rust
level: L2
lesson: rust-L2-03-error-propagation
format: mcq
difficulty: 3
tags: [error-source, error-chains]
source: https://doc.rust-lang.org/std/error/trait.Error.html
last-verified: 2026-09-26
status: verified
```

### Stem

Your `ConfigError::Io(io::Error)` variant prints "failed to load
config". What should its `Error::source()` return?

### Options

- A) `None`, because `source()` is reserved for errors that were
  created by a panic and caught by the runtime afterwards
- B) A new `String` containing the inner error's message, so that the
  caller can print both messages on separate lines
- C) `Some(&inner_io_error)`, exposing the lower-level cause so that a
  reporter can walk and print the whole chain
- D) `Some(self)`, so that a reporter walking the chain always finds at
  least one error behind the current one

### Answer

C

### Why

`source()` returns "the lower-level source of this error, if any" as
`Option<&(dyn Error + 'static)>`. Returning the wrapped `io::Error` lets
reporters print "failed to load config: permission denied". The std
docs add: render the inner error via `source()` *or* in `Display`, not
both, to avoid duplicate text.

### Why not

- A) Panics are not `Error` values; `source()` is for wrapped causes.
- B) The return type is a reference to an error, not a `String`.
- D) Returning `self` makes chain walkers loop forever.
