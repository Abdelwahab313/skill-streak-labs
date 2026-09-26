---
lesson: rust-L3-05-error-design
title: Library vs application error design
skill: rust
track: error-handling
level: L3
status: verified
version-pin: "Rust 1.98 (edition 2024)"
question-count: 12
updated: 2026-09-26
---

## rust-L3-05-error-design-q01

```yaml
id: rust-L3-05-error-design-q01
skill: rust
level: L3
lesson: rust-L3-05-error-design
format: mcq
difficulty: 3
tags: [error-messages, display, api-guidelines]
source: https://rust-lang.github.io/api-guidelines/interoperability.html#error-types-are-meaningful-and-well-behaved-c-good-err
last-verified: 2026-09-26
status: verified
```

### Stem

A library's error prints through `Display` inside longer reports such
as `loading plugin: <your message>: <cause>`. Which message follows the
Rust API guidelines?

### Options

- A) `Error: The manifest file could not be parsed.` so the message
  reads as a full sentence even when it is shown on its own
- B) `manifest could not be parsed` in lowercase with no trailing
  punctuation, so it can be chained after other messages
- C) `MANIFEST_PARSE_FAILED` as a stable code, so callers can match on
  the printed text without depending on the wording changing
- D) `ManifestError { kind: Parse }` from the derived `Debug`, so the
  `Display` output carries all of the fields of the error value

### Answer

B

### Why

The guidelines: "The error message given by the `Display`
representation of an error type should be lowercase without trailing
punctuation, and typically concise." Reporters join messages with `: `,
so capitals, prefixes and full stops produce `loading plugin: Error:
The manifest ...`.

### Why not

- A) The `Error:` prefix and the period duplicate what the reporter
  adds and break the chained line.
- C) Codes belong in a matchable enum variant or `kind()`, not in the
  human-readable text.
- D) `Display` is for users; `Debug` already exists for field dumps.

## rust-L3-05-error-design-q02

```yaml
id: rust-L3-05-error-design-q02
skill: rust
level: L3
lesson: rust-L3-05-error-design
format: mcq
difficulty: 3
tags: [non-exhaustive, semver, error-enums]
source: https://doc.rust-lang.org/reference/attributes/type_system.html#the-non_exhaustive-attribute
last-verified: 2026-09-26
status: verified
```

### Stem

A library marks its public `pub enum Error` with `#[non_exhaustive]`.
What does that change for code in other crates?

### Options

- A) Nothing outside the crate, because the attribute only turns off
  exhaustiveness warnings inside the crate that defines the enum
- B) Other crates can no longer match on the variants at all, so they
  must go through accessor methods such as `is_io()` on the error
- C) Other crates can build new values of the enum only through the
  `Default` impl, since the variant constructors become private
- D) Other crates must add a wildcard `_` arm when they match, so new
  variants can be added later without a semver-breaking release

### Answer

D

### Why

The Reference: the attribute "indicates that a type or variant may
have more fields or variants added in the future". Outside the defining
crate, a `match` must include a wildcard, which is exactly what lets the
author add `Error::Timeout` in a minor release. Inside the crate, "non_exhaustive
has no effect".

### Why not

- A) It is the other way round: it has no effect inside the defining
  crate and applies to downstream crates.
- B) Variants stay matchable by name; only exhaustiveness is removed.
- C) Construction of `#[non_exhaustive]` *variants* (not the enum) is
  restricted outside the crate, and no `Default` impl is involved.

## rust-L3-05-error-design-q03

```yaml
id: rust-L3-05-error-design-q03
skill: rust
level: L3
lesson: rust-L3-05-error-design
format: what-breaks
difficulty: 4
tags: [error-source, display, error-reports]
source: https://doc.rust-lang.org/std/error/trait.Error.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

`ConfigError` wraps an `io::Error`. The app prints the error and then
walks `source()`. What does the report look like?

### Scenario

```rust
use std::error::Error;
use std::fmt;

#[derive(Debug)]
struct ConfigError(std::io::Error);

impl fmt::Display for ConfigError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "reading config: {}", self.0)
    }
}

impl Error for ConfigError {
    fn source(&self) -> Option<&(dyn Error + 'static)> {
        Some(&self.0)
    }
}

fn main() {
    let e = ConfigError(std::fs::read_to_string("/nope").unwrap_err());
    println!("error: {e}");
    let mut cur = e.source();
    while let Some(s) = cur {
        println!("caused by: {s}");
        cur = s.source();
    }
}
```

### Options

- A) The OS message appears twice, once inside the top line and once
  as `caused by`, because `Display` and `source` both expose it
- B) Only `error: reading config` appears, because a `source` that is
  set replaces the inner text that `Display` would otherwise print
- C) The loop never ends, because `source()` on the `io::Error` hands
  back the same `ConfigError` that wrapped it, forming a cycle
- D) It fails to compile, because `source` must return an owned
  `Box<dyn Error>` and cannot lend out a reference to a field

### Answer

A

### Why

std: the underlying error "should be either returned by the outer
error’s `Error::source()`, or rendered by the outer error’s `Display`
implementation, but not both." Here it is both, so any reporter that
walks the chain (anyhow, eyre, the loop above) prints `No such file or
directory (os error 2)` twice. Keep `Display` to `reading config`.

### Why not

- B) `Display` and `source` are independent; one never suppresses the
  other.
- C) `io::Error::source` returns its own inner cause (`None` here), not
  the wrapper.
- D) The signature returns `Option<&(dyn Error + 'static)>` — a borrow
  is exactly what it asks for.

### Verified-output

```text
error: reading config: No such file or directory (os error 2)
caused by: No such file or directory (os error 2)
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L3-05-error-design-q04

```yaml
id: rust-L3-05-error-design-q04
skill: rust
level: L3
lesson: rust-L3-05-error-design
format: predict-output
difficulty: 3
tags: [thiserror, derive, from]
source: https://docs.rs/thiserror/2.0.21/thiserror/
last-verified: 2026-09-26
status: verified
```

### Stem

A library defines its error with `thiserror` 2. What does this program
print?

### Code

```rust
use std::error::Error;
use thiserror::Error;

#[derive(Error, Debug)]
enum LoadError {
    #[error("invalid port {0}")]
    Port(u32),
    #[error("reading manifest")]
    Io(#[from] std::io::Error),
}

fn load() -> Result<String, LoadError> {
    Ok(std::fs::read_to_string("/nope")?)
}

fn main() {
    println!("{}", LoadError::Port(70000));
    let e = load().unwrap_err();
    println!("{e} | {}", e.source().is_some());
}
```

### Answer

```
invalid port 70000
reading manifest | true
```

### Why

`#[error("...")]` generates `Display`, with `{0}` naming the tuple
field. `#[from]` generates `From<io::Error>` — which is what makes `?`
work in `load` — and also marks the field as the `source()`. The
message follows the "not both" rule: the OS text is reachable through
`source`, not repeated in `Display`.

### Verified-output

```text
invalid port 70000
reading manifest | true
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu), tokio 1.53.1 (cargo, features = ["full"])

## rust-L3-05-error-design-q05

```yaml
id: rust-L3-05-error-design-q05
skill: rust
level: L3
lesson: rust-L3-05-error-design
format: fill-blank
difficulty: 3
tags: [anyhow, context, application-errors]
source: https://docs.rs/anyhow/1.0.104/anyhow/trait.Context.html
last-verified: 2026-09-26
status: verified
```

### Stem

An application uses `anyhow`. Fill the blank so the failure says what
the program was doing when the I/O error happened.

### Code

```rust
use anyhow::{Context, Result};

fn read_config(path: &str) -> Result<String> {
    let text = std::fs::read_to_string(path)
        .____(format!("reading config {path}"))?;
    Ok(text)
}

fn main() {
    if let Err(e) = read_config("/etc/app.toml") {
        println!("{e:#}");
    }
}
```

### Answer

`context` (also accepted: `with_context(|| ...)` with a closure
argument)

### Why

`Context::context` wraps the error in a new layer whose message is the
given value and whose `source` is the original `io::Error`. With `{:#}`
anyhow prints the chain joined by `: `, here
`reading config /etc/app.toml: No such file or directory (os error 2)`.
`with_context` takes a closure, so the `format!` only runs on failure.

### Verified-output

```text
reading config /etc/app.toml: No such file or directory (os error 2)
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu), tokio 1.53.1 (cargo, features = ["full"])

## rust-L3-05-error-design-q06

```yaml
id: rust-L3-05-error-design-q06
skill: rust
level: L3
lesson: rust-L3-05-error-design
format: predict-output
difficulty: 4
tags: [anyhow, formatting, error-chains]
source: https://docs.rs/anyhow/1.0.104/anyhow/struct.Error.html#display-representations
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

What does this program print?

### Code

```rust
use anyhow::{anyhow, Context, Result};

fn step() -> Result<()> {
    Err(anyhow!("disk full"))
}

fn run() -> Result<()> {
    step().context("writing cache")?;
    Ok(())
}

fn main() {
    let e = run().unwrap_err();
    println!("[{e}]");
    println!("[{e:#}]");
}
```

### Answer

```
[writing cache]
[writing cache: disk full]
```

### Why

anyhow's docs: with `{}` "only the outermost underlying error or
context is printed, not any of the lower level causes", while "the
alternate selector `{:#}`" appends the causes. Logging `{e}` therefore
silently drops the root cause; log `{e:#}` or `{e:?}` (which adds a
`Caused by:` list).

### Verified-output

```text
[writing cache]
[writing cache: disk full]
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu), tokio 1.53.1 (cargo, features = ["full"])

## rust-L3-05-error-design-q07

```yaml
id: rust-L3-05-error-design-q07
skill: rust
level: L3
lesson: rust-L3-05-error-design
format: mcq
difficulty: 4
tags: [anyhow, library-api, matchability]
source: https://docs.rs/anyhow/1.0.104/anyhow/struct.Error.html
last-verified: 2026-09-26
status: verified
```

### Stem

A library author wants to return `anyhow::Result<T>` from every public
function to save time. Which argument best defends a typed error enum
instead?

### Options

- A) `anyhow::Error` is not `Send`, so errors from the library could
  not be sent back from worker threads to the thread that handles them
- B) `anyhow::Error` cannot carry a source chain, so callers would lose
  the underlying cause that led to the failure in the first place
- C) Callers cannot match on an opaque `anyhow::Error`; they must guess
  types to downcast to, and that guess is not part of the API contract
- D) `anyhow::Error` disables `?` in callers that return their own
  error enums, since it does not implement `std::error::Error`

### Answer

C

### Why

An application only reports errors, so an opaque type is fine there. A
library's callers need to *branch* on failures — retry on timeout, 404
versus 500 — and an enum makes those cases part of the typed, versioned
API. With `anyhow::Error` the only way in is `downcast_ref::<T>()`,
which compiles against any `T` and silently fails when the library
changes its internals.

### Why not

- A) `anyhow::Error` requires `Send + Sync` of what it wraps and is
  itself `Send + Sync`.
- B) Context layers and `source` chains are anyhow's main feature.
- D) `anyhow::Error` deliberately does not implement `Error`, but
  callers can still convert it — for example into their own enum via a
  `From` impl, or with `.map_err`.

## rust-L3-05-error-design-q08

```yaml
id: rust-L3-05-error-design-q08
skill: rust
level: L3
lesson: rust-L3-05-error-design
format: debug-snippet
difficulty: 3
tags: [send-sync, error-types, threads]
source: https://rust-lang.github.io/api-guidelines/interoperability.html#error-types-are-meaningful-and-well-behaved-c-good-err
last-verified: 2026-09-26
status: verified
```

### Stem

A worker thread returns `Result<(), ParseError>` and `thread::spawn`
rejects it: "`Rc<str>` cannot be sent between threads safely". What is
the right fix in the error type?

### Code

```rust
use std::rc::Rc;
use std::thread;

#[derive(Debug)]
struct ParseError {
    line: Rc<str>,
}

fn parse(input: &str) -> Result<(), ParseError> {
    Err(ParseError { line: Rc::from(input) })
}

fn main() {
    let h = thread::spawn(|| parse("x=1"));
    println!("{:?}", h.join().unwrap());
}
```

### Options

- A) Add `unsafe impl Send for ParseError {}`, since the error value
  is only ever read by the thread that joins the worker thread
- B) Return `Box<dyn Error>` from `parse`, which erases the concrete
  type so that thread-safety bounds no longer apply to the error
- C) Store `line` as `String` (or `Arc<str>`), so the error is `Send +
  Sync` like the API guidelines ask of every error type
- D) Move the call to `parse` outside the thread and only send the
  input text into the spawned thread through a channel instead

### Answer

C

### Why

The guidelines: "error types should implement the `Send` and `Sync`
traits. An error that is not `Send` cannot be returned by a thread run
with `thread::spawn`." `Rc`'s non-atomic count makes the whole struct
`!Send`. With `String` the error is `Send + Sync + 'static`, which also
lets it go into `Box<dyn Error + Send + Sync>` and `io::Error::new`.

### Why not

- A) The `Rc` count could still be touched from two threads (a clone
  kept in the worker), so this is unsound.
- B) `Box<dyn Error>` without `+ Send` is itself `!Send`; the spawn
  still fails.
- D) It avoids this call site but leaves every other caller with an
  error type that cannot cross threads.

### Verified-output

```text
error[E0277]: `Rc<str>` cannot be sent between threads safely
  --> rust-L3-05-error-design-q08.rs:14:13
   |
14 |     let h = thread::spawn(|| parse("x=1"));
   |             ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^ `Rc<str>` cannot be sent between threads safely
   |
   = help: within `Result<(), ParseError>`, the trait `Send` is not implemented for `Rc<str>`
note: required because it appears within the type `ParseError`
  --> rust-L3-05-error-design-q08.rs:5:8
   |
 5 | struct ParseError {
   |        ^^^^^^^^^^
note: required because it appears within the type `Result<(), ParseError>`
  --> /rustc/48a229ceaefd4985c50990b14116b6d856af0985/library/core/src/result.rs:557:9
note: required by a bound in `spawn`
  --> /rustc/48a229ceaefd4985c50990b14116b6d856af0985/library/std/src/thread/functions.rs:125:0

error: aborting due to 1 previous error

For more information about this error, try `rustc --explain E0277`.
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L3-05-error-design-q09

```yaml
id: rust-L3-05-error-design-q09
skill: rust
level: L3
lesson: rust-L3-05-error-design
format: what-breaks
difficulty: 4
tags: [public-dependencies, semver, from-impls]
source: https://rust-lang.github.io/api-guidelines/necessities.html#public-dependencies-of-a-stable-crate-are-stable-c-stable
last-verified: 2026-09-26
status: verified
```

### Stem

Your 1.x crate keeps its error private (`pub struct Error { inner:
ErrorImpl }`) but adds `impl From<http::Error> for Error` so callers
can use `?`. What does that `From` impl change?

### Scenario

```rust
pub struct Error {
    inner: ErrorImpl,
}

enum ErrorImpl {
    Io(std::io::Error),
    Http(http::Error),
}

impl From<http::Error> for Error {
    fn from(e: http::Error) -> Self {
        Error { inner: ErrorImpl::Http(e) }
    }
}
```

### Options

- A) `http` becomes a public dependency: moving to a new `http` major
  changes your public `From` impl and is a breaking change for you
- B) Nothing about compatibility, because `ErrorImpl` is private, so
  the `http` crate still never appears anywhere in your crate's public API
- C) Callers must now add `http` to their own `Cargo.toml` in order to
  compile any code at all that uses your crate's `Error` type
- D) It breaks coherence: `From` for a foreign error type can only be
  written inside the crate that defines that foreign error type

### Answer

A

### Why

The API guidelines use nearly this code: the private enum is fine, but
"Oh no! This puts other_crate into the public API of the current crate"
via the `From` impl. Callers can write `Error::from(some_http_error)`,
so if `http` 2.0 changes that type, your impl changes too — a breaking
change in a minor release of yours. Convert inside the crate instead.

### Why not

- B) Trait impls on public types are public API even when the fields
  are private.
- C) Callers only need `http` if they name its types themselves.
- D) `impl From<Foreign> for Local` is allowed: the implementing type is
  local, which satisfies the orphan rule.

### Verified-output

```text
(compiles without errors)
warning: field `inner` is never read
 --> src/bin/rust-L3-05-error-design-q09.rs:2:5
  |
1 | pub struct Error {
  |            ----- field in this struct
2 |     inner: ErrorImpl,
  |     ^^^^^
  |
  = note: `#[warn(dead_code)]` (part of `#[warn(unused)]`) on by default

warning: field `0` is never read
 --> src/bin/rust-L3-05-error-design-q09.rs:7:10
  |
7 |     Http(http::Error),
  |     ---- ^^^^^^^^^^^
  |     |
  |     field in this variant
  |
help: consider changing the field to be of unit type to suppress this warning while preserving the field numbering, or remove the field
  |
7 -     Http(http::Error),
7 +     Http(()),
  |

warning: variant `Io` is never constructed
 --> src/bin/rust-L3-05-error-design-q09.rs:6:5
  |
5 | enum ErrorImpl {
  |      --------- variant in this enum
6 |     Io(std::io::Error),
  |     ^^
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu), tokio 1.53.1 (cargo, features = ["full"])

## rust-L3-05-error-design-q10

```yaml
id: rust-L3-05-error-design-q10
skill: rust
level: L3
lesson: rust-L3-05-error-design
format: mcq
difficulty: 3
tags: [panic-vs-result, library-design]
source: https://doc.rust-lang.org/book/ch09-03-to-panic-or-not-to-panic.html
last-verified: 2026-09-26
status: verified
```

### Stem

A parsing library has `fn parse_header(bytes: &[u8]) -> Header`. It
receives network input, and malformed headers are common. What should
it do on a malformed header?

### Options

- A) Panic with a clear message, because a malformed header means the
  sender broke the protocol and the process state is now untrusted
- B) Return `Result<Header, HeaderError>`, because malformed input is
  an expected outcome that the caller must be able to handle itself
- C) Return a `Header::default()` and log a warning, so one bad packet
  never interrupts the flow of the caller that asked for the header
- D) Call `std::process::exit(1)` with an error code, so the operator
  sees the failure at once instead of a panic's backtrace output

### Answer

B

### Why

The Book: "when failure is expected, it’s more appropriate to return a
`Result` than to make a `panic!` call. Examples include a parser being
given malformed data". Panics are for broken invariants — bugs — while
bad input from outside is a normal case that the caller decides about.

### Why not

- A) The *library's* state is not corrupted by bad input; panicking
  hands a remote peer a way to crash the process.
- C) A made-up default hides the failure and can pass garbage on as if
  it were valid.
- D) A library must never end its host process on bad input.

## rust-L3-05-error-design-q11

```yaml
id: rust-L3-05-error-design-q11
skill: rust
level: L3
lesson: rust-L3-05-error-design
format: predict-output
difficulty: 3
tags: [io-error-kind, opaque-errors]
source: https://doc.rust-lang.org/std/io/struct.Error.html#method.kind
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print on Linux?

### Code

```rust
use std::io::ErrorKind;

fn main() {
    let e = std::fs::File::open("/definitely/missing").unwrap_err();
    match e.kind() {
        ErrorKind::NotFound => println!("missing: {:?}", e.raw_os_error()),
        ErrorKind::PermissionDenied => println!("denied"),
        other => println!("other: {other:?}"),
    }
}
```

### Answer

`missing: Some(2)`

### Why

`io::Error` is an opaque struct; callers branch on `kind()`, which
returns the `#[non_exhaustive]` enum `ErrorKind`. `ENOENT` (errno 2)
maps to `NotFound`, and `raw_os_error` keeps the original code. This
opaque-struct-plus-kind shape is a common library design when the set
of underlying causes is large.

### Verified-output

```text
missing: Some(2)
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L3-05-error-design-q12

```yaml
id: rust-L3-05-error-design-q12
skill: rust
level: L3
lesson: rust-L3-05-error-design
format: fill-blank
difficulty: 3
tags: [error-source, static, downcast]
source: https://doc.rust-lang.org/std/error/trait.Error.html#method.source
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the signature of `source` in this `Error` impl.

### Code

```rust
use std::error::Error;
use std::fmt;

#[derive(Debug)]
struct QueryError {
    cause: std::num::ParseIntError,
}

impl fmt::Display for QueryError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "bad query")
    }
}

impl Error for QueryError {
    fn source(&self) -> Option<&(dyn Error + ____)> {
        Some(&self.cause)
    }
}

fn main() {
    let e = QueryError { cause: "x".parse::<u8>().unwrap_err() };
    let s = e.source().unwrap();
    println!("{e}: {s} {}", s.is::<std::num::ParseIntError>());
}
```

### Answer

`'static`

### Why

The trait declares `fn source(&self) -> Option<&(dyn Error + 'static)>`.
The `'static` bound on the object is what allows `downcast_ref` and
`is` on a source, because `TypeId` only exists for `'static` types. The
guidelines add that "`Error + Send + Sync + 'static` will be the most
useful for callers". The program prints
`bad query: invalid digit found in string true`.

### Verified-output

```text
bad query: invalid digit found in string true
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)
