---
lesson: rust-L1-05-option-result-basics
title: Option & Result basics
skill: rust
track: error-handling
level: L1
status: verified
version-pin: "Rust 1.98 (edition 2024)"
question-count: 12
updated: 2026-09-26
---

## rust-L1-05-option-result-basics-q01

```yaml
id: rust-L1-05-option-result-basics-q01
skill: rust
level: L1
lesson: rust-L1-05-option-result-basics
format: debug-snippet
difficulty: 1
tags: [option, null-safety, e0277]
source: https://doc.rust-lang.org/book/ch06-01-defining-an-enum.html
last-verified: 2026-09-26
status: verified
```

### Stem

rustc reports `` error[E0277]: cannot add `Option<i8>` to `i8` ``. What is
the compiler protecting against?

### Code

```rust
fn main() {
    let x: i8 = 5;
    let y: Option<i8> = Some(5);
    let sum = x + y;
    println!("{sum}");
}
```

### Options

- A) Integer overflow: adding two `i8` values could exceed 127, so the
  compiler forbids the addition until one side is widened
- B) A type-inference gap: the compiler cannot tell which integer type
  `Some(5)` holds until an explicit annotation appears on it
- C) Using a value that might be absent: `Option<i8>` is a different
  type from `i8` and must be unwrapped before arithmetic
- D) A borrow conflict: `y` is still borrowed by the `Some`
  constructor, so its payload cannot be read on the following line

### Answer

C

### Why

`Option<T>` and `T` are different types, so a maybe-absent value cannot
be used as if it were present. You must convert `Option<T>` to `T` first
(`match`, `if let`, `unwrap_or`, `?`), which is how Rust removes the
null-dereference class of bugs at compile time.

### Why not

- A) Overflow is checked at runtime in debug builds; it is not a type
  error.
- B) `y` is annotated `Option<i8>`; the mismatch is `Option` vs `i8`,
  not an unknown integer type.
- D) Enum constructors take their argument by value; nothing is
  borrowed.

## rust-L1-05-option-result-basics-q02

```yaml
id: rust-L1-05-option-result-basics-q02
skill: rust
level: L1
lesson: rust-L1-05-option-result-basics
format: predict-output
difficulty: 2
tags: [unwrap-or, option, slices]
source: https://doc.rust-lang.org/std/option/enum.Option.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```rust
fn main() {
    let v: Vec<i32> = Vec::new();
    println!("{}", v.first().copied().unwrap_or(-1));
}
```

### Answer

`-1`

### Why

`first()` returns `Option<&i32>` — `None` for an empty vector instead
of panicking. `copied()` turns it into `Option<i32>`, and `unwrap_or`
returns the contained value or the provided default, here `-1`.

## rust-L1-05-option-result-basics-q03

```yaml
id: rust-L1-05-option-result-basics-q03
skill: rust
level: L1
lesson: rust-L1-05-option-result-basics
format: predict-output
difficulty: 2
tags: [result, parse, debug-format]
source: https://doc.rust-lang.org/std/primitive.str.html#method.parse
last-verified: 2026-09-26
status: verified
```

### Stem

What are the two lines this program prints?

### Code

```rust
fn main() {
    println!("{:?}", "42".parse::<i32>());
    println!("{:?}", "4 2".parse::<i32>());
}
```

### Answer

```
Ok(42)
Err(ParseIntError { kind: InvalidDigit })
```

### Why

`str::parse` returns `Result<F, F::Err>`: it never panics on bad input.
The space in `"4 2"` is not a digit, so the second call returns an `Err`
holding a `ParseIntError` whose kind is `InvalidDigit`. The turbofish
`::<i32>` tells `parse` which type to produce.

## rust-L1-05-option-result-basics-q04

```yaml
id: rust-L1-05-option-result-basics-q04
skill: rust
level: L1
lesson: rust-L1-05-option-result-basics
format: mcq
difficulty: 1
tags: [unwrap, expect, panic]
source: https://doc.rust-lang.org/book/ch09-02-recoverable-errors-with-result.html
last-verified: 2026-09-26
status: verified
```

### Stem

In a code review, you ask for `.expect("config.toml is shipped with the
binary")` instead of `.unwrap()`. What does `expect` add?

### Options

- A) It returns a default value instead of panicking, so the program
  keeps running when the file is missing at startup
- B) It panics exactly like `unwrap` on `Err`, but with your message,
  which records why the call was expected to succeed
- C) It logs the error to stderr and converts it into `None`, letting
  later code decide whether the missing file matters
- D) It retries the operation once before panicking, which covers
  transient failures such as a file still being written

### Answer

B

### Why

`expect` behaves like `unwrap` — `Ok` yields the value, `Err` panics —
but lets you choose the panic message. The Book notes most Rustaceans
prefer it in production code because the message documents the
assumption and speeds up debugging when it breaks.

### Why not

- A) That is `unwrap_or` / `unwrap_or_default`, which never panic.
- C) Converting to `Option` is `.ok()`; `expect` logs nothing and never
  swallows the error.
- D) No std combinator retries; `expect` evaluates the `Result` it is
  given, once.

## rust-L1-05-option-result-basics-q05

```yaml
id: rust-L1-05-option-result-basics-q05
skill: rust
level: L1
lesson: rust-L1-05-option-result-basics
format: fill-blank
difficulty: 1
tags: [result, match]
source: https://doc.rust-lang.org/book/ch09-02-recoverable-errors-with-result.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so the `match` is exhaustive and falls back to 8080 on a
parse failure.

### Code

```rust
fn main() {
    let port: u16 = match "80x".parse::<u16>() {
        Ok(p) => p,
        ____(_) => 8080,
    };
    println!("{port}");
}
```

### Answer

`Err`

### Why

`Result<T, E>` has exactly two variants, `Ok(T)` and `Err(E)`, both in
the prelude. Covering both makes the `match` exhaustive; the program
prints `8080` because `"80x"` does not parse.

## rust-L1-05-option-result-basics-q06

```yaml
id: rust-L1-05-option-result-basics-q06
skill: rust
level: L1
lesson: rust-L1-05-option-result-basics
format: debug-snippet
difficulty: 2
tags: [question-mark, main-result, e0277]
source: https://doc.rust-lang.org/book/ch09-02-recoverable-errors-with-result.html
last-verified: 2026-09-26
status: verified
```

### Stem

rustc reports ``error[E0277]: the `?` operator can only be used in a
function that returns `Result` or `Option` (or another type that
implements `FromResidual`)``. What is the fix that keeps the `?`?

### Code

```rust
use std::fs;

fn main() {
    let text = fs::read_to_string("config.toml")?;
    println!("{text}");
}
```

### Options

- A) Declare `fn main() -> Result<(), Box<dyn std::error::Error>>` and
  end the body with `Ok(())`
- B) Wrap the call in `try { ... }`, since `?` is only allowed inside
  a try block in a function that returns `()`
- C) Replace `use std::fs;` with `use std::io::Result;` so that `?`
  finds the `Result` type it needs in scope
- D) Add `#[allow(unused_must_use)]` to `main` so that the error value
  from `?` may be discarded at the call site

### Answer

A

### Why

`?` returns early with the error, so the enclosing function's return
type must be able to carry it. `main` may return `Result<(), E>`; with
`Box<dyn Error>` any error type converts via `?`, and an `Err` exits
with a nonzero status. rustc's help suggests this exact signature.

### Why not

- B) `try` blocks are unstable (nightly only); on stable 1.98 this does
  not compile.
- C) Imports do not change `main`'s return type, which is still `()`.
- D) Lints silence warnings; this is a type error that no `allow` can
  suppress.

## rust-L1-05-option-result-basics-q07

```yaml
id: rust-L1-05-option-result-basics-q07
skill: rust
level: L1
lesson: rust-L1-05-option-result-basics
format: predict-output
difficulty: 2
tags: [and-then, option-combinators]
source: https://doc.rust-lang.org/std/option/enum.Option.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```rust
fn main() {
    let r = Some(4).and_then(|x| if x > 5 { Some(x) } else { None });
    println!("{r:?}");
}
```

### Answer

`None`

### Why

`and_then` calls the closure with the wrapped value and returns
whatever `Option` the closure returns (a flat-map). `4 > 5` is false, so
the closure returns `None`, and that becomes the result.

## rust-L1-05-option-result-basics-q08

```yaml
id: rust-L1-05-option-result-basics-q08
skill: rust
level: L1
lesson: rust-L1-05-option-result-basics
format: mcq
difficulty: 2
tags: [panic-vs-result, api-design]
source: https://doc.rust-lang.org/book/ch09-03-to-panic-or-not-to-panic.html
last-verified: 2026-09-26
status: verified
```

### Stem

You are writing a library function that parses user-supplied config
text, where malformed input is a normal occurrence. How should it
report a malformed line?

### Options

- A) Call `panic!` with a descriptive message, since a panic is the
  standard way to report bad input to the caller
- B) Print the problem with `eprintln!` and return a partially filled
  config, so the caller can keep running regardless
- C) Call `std::process::exit(1)` after printing the line number, since
  a library should stop the program on bad input
- D) Return `Err` with a value describing the line, so the caller
  decides whether to recover, retry, or panic

### Answer

D

### Why

The Book: when failure is expected — "a parser being given malformed
data" is its own example — return `Result`. That gives the calling code
options, including turning it into a panic itself. Panics are for
broken invariants and contract violations, not for ordinary bad input.

### Why not

- A) Panicking takes the decision away from the caller for a failure
  that is expected; it is the exception-throwing habit from other
  languages.
- B) Silently returning partial data hides the error from the caller's
  control flow.
- C) Exiting from a library kills the host program — worse than a panic,
  which at least unwinds.

## rust-L1-05-option-result-basics-q09

```yaml
id: rust-L1-05-option-result-basics-q09
skill: rust
level: L1
lesson: rust-L1-05-option-result-basics
format: debug-snippet
difficulty: 2
tags: [unwrap, move, as-deref]
source: https://doc.rust-lang.org/std/option/enum.Option.html
last-verified: 2026-09-26
status: verified
```

### Stem

This fails with `` error[E0382]: borrow of moved value: `name` ``, and
rustc notes that `Option::<T>::unwrap` takes ownership of `self`. Which
change prints `ann Some("ann")`?

### Code

```rust
fn main() {
    let name: Option<String> = Some(String::from("ann"));
    let n = name.unwrap();
    println!("{n} {name:?}");
}
```

### Options

- A) Replace `unwrap()` with `expect("name")`, which reads the value
  without consuming the `Option` it is called on
- B) Replace line 3 with `let n = name.as_deref().unwrap();` so `n` is a
  `&str` borrowed from the `String` still inside `name`
- C) Replace line 3 with `let n = &name.unwrap();` so the unwrapped
  value is only borrowed and `name` stays in place
- D) Declare `let mut name`, so that `unwrap` can take the value out
  and leave a copy of it behind in the `Option`

### Answer

B

### Why

`unwrap` takes `self` by value, consuming the `Option<String>`. `as_deref`
converts `&Option<String>` into `Option<&str>`, leaving the original in
place; unwrapping that yields a borrow (`as_ref()` gives `&String`
similarly). `name` stays intact for the `{name:?}` print.

### Why not

- A) `expect` also takes `self`; it only changes the panic message.
- C) The `&` applies to the *result* of `unwrap()`, which has already
  moved out of `name`.
- D) Mutability does not stop the move; `take()` would leave `None`,
  not a copy, behind.

## rust-L1-05-option-result-basics-q10

```yaml
id: rust-L1-05-option-result-basics-q10
skill: rust
level: L1
lesson: rust-L1-05-option-result-basics
format: mcq
difficulty: 2
tags: [ok-or, option-to-result]
source: https://doc.rust-lang.org/std/option/enum.Option.html
last-verified: 2026-09-26
status: verified
```

### Stem

A function returns `Result<u32, String>` and holds an `Option<u32>` from
a map lookup. Which method turns `None` into `Err("missing".into())`
so that `?` can be applied?

### Options

- A) `unwrap_or("missing")`, which replaces `None` with the given value
  and keeps the result wrapped as an `Option`
- B) `map_err(|_| "missing")`, which rewrites the absent case of the
  `Option` into an error with the message given
- C) `ok_or(String::from("missing"))`, which maps `Some(v)` to `Ok(v)`
  and `None` to `Err` with that value
- D) `expect("missing")`, which turns the `None` case into an `Err`
  instead of letting it propagate unchanged

### Answer

C

### Why

`ok_or` transforms `Option<T>` into `Result<T, E>`: `Some(v)` → `Ok(v)`,
`None` → `Err(err)`. Its argument is evaluated eagerly; use `ok_or_else`
when building the error is costly. The result can then be propagated
with `?`.

### Why not

- A) `unwrap_or` returns a plain `T` (not an `Option`), and here the
  default would have to be a `u32`, not a message.
- B) `map_err` exists on `Result`, not on `Option`.
- D) `expect` panics on `None`; it never produces an `Err`.

## rust-L1-05-option-result-basics-q11

```yaml
id: rust-L1-05-option-result-basics-q11
skill: rust
level: L1
lesson: rust-L1-05-option-result-basics
format: predict-output
difficulty: 1
tags: [unwrap, panic-message]
source: https://doc.rust-lang.org/std/option/enum.Option.html
last-verified: 2026-09-26
status: verified
```

### Stem

What happens when this program runs?

### Code

```rust
fn main() {
    let v: Vec<u32> = Vec::new();
    let first = v.first().copied();
    println!("{}", first.unwrap());
}
```

### Options

- A) It panics with "called `Option::unwrap()` on a `None` value" and
  prints nothing to stdout
- B) It prints `0`, because unwrapping `None` yields the default value
  of the element type `u32`
- C) It prints an empty line, because `None` is formatted as an empty
  string by the `{}` placeholder
- D) It prints `None`, because unwrapping an absent value passes the
  `Option` through without change

### Answer

A

### Why

`first()` on an empty vector is `None`, and `unwrap` panics if the value
is `None` — the message on stderr is ``called `Option::unwrap()` on a
`None` value``, and the process exits with status 101 before the
`println!` produces anything.

### Why not

- B) Defaulting is `unwrap_or_default()`, a different method.
- C) `Option` does not implement `Display` at all; formatting is never
  reached.
- D) `unwrap` never returns an `Option`; on `None` it cannot return at
  all.

## rust-L1-05-option-result-basics-q12

```yaml
id: rust-L1-05-option-result-basics-q12
skill: rust
level: L1
lesson: rust-L1-05-option-result-basics
format: predict-output
difficulty: 2
tags: [question-mark, option, early-return]
source: https://doc.rust-lang.org/book/ch09-02-recoverable-errors-with-result.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```rust
fn first_even_doubled(v: &[i32]) -> Option<i32> {
    let x = v.iter().find(|n| *n % 2 == 0)?;
    Some(x * 2)
}

fn main() {
    println!("{:?} {:?}", first_even_doubled(&[1, 4, 6]), first_even_doubled(&[1, 3]));
}
```

### Answer

`Some(8) None`

### Why

In a function returning `Option`, `?` unwraps `Some(v)` to `v` and
returns `None` early from the function on `None`. The first call finds
4 (the first even element) and returns `Some(8)`; the second finds
nothing and returns at the `?`.
