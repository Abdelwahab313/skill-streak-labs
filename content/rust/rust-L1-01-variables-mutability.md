---
lesson: rust-L1-01-variables-mutability
title: Variables, mutability & shadowing
skill: rust
track: types-traits
level: L1
status: verified
version-pin: "Rust 1.98 (edition 2024)"
question-count: 12
updated: 2026-09-26
---

## rust-L1-01-variables-mutability-q01

```yaml
id: rust-L1-01-variables-mutability-q01
skill: rust
level: L1
lesson: rust-L1-01-variables-mutability
format: debug-snippet
difficulty: 1
tags: [immutability, let, e0384]
source: https://doc.rust-lang.org/book/ch03-01-variables-and-mutability.html
last-verified: 2026-09-26
status: verified
```

### Stem

This program fails to compile with `` error[E0384]: cannot assign twice to
immutable variable `x` ``. What is the fix?

### Code

```rust
fn main() {
    let x = 5;
    println!("{x}");
    x = 6;
    println!("{x}");
}
```

### Options

- A) Declare `x` as `const x = 5;` so the compiler treats it as a
  reassignable global value
- B) Declare the binding as `let mut x = 5;` so that later assignments
  to `x` are permitted
- C) Write `x := 6;` on line 4, since plain `=` is reserved for the
  first binding of a name
- D) Add a type annotation `let x: i32 = 5;` so the compiler knows the
  second value fits the slot

### Answer

B

### Why

`let` bindings are immutable by default; assignment after initialization
needs the binding declared `mut`. rustc's own help for E0384 reads
"consider making this binding mutable" and suggests `let mut x = 5;`.

### Why not

- A) Constants are *more* immutable than `let`, not less — a `const` can
  never be assigned, and it also requires a type annotation.
- C) `:=` is Go's short declaration; Rust has no such operator.
- D) The type was never the problem; an annotated immutable binding
  still rejects a second assignment.

## rust-L1-01-variables-mutability-q02

```yaml
id: rust-L1-01-variables-mutability-q02
skill: rust
level: L1
lesson: rust-L1-01-variables-mutability
format: predict-output
difficulty: 2
tags: [shadowing, scopes]
source: https://doc.rust-lang.org/book/ch03-01-variables-and-mutability.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```rust
fn main() {
    let x = 5;
    let x = x + 1;
    {
        let x = x * 2;
        println!("{x}");
    }
    println!("{x}");
}
```

### Answer

```
12
6
```

### Why

Each `let x` creates a new binding that shadows the previous one until
it goes out of scope. The inner block's `x` (12) disappears at the
closing brace, so the outer `x` (6) is visible again — nothing was
mutated.

## rust-L1-01-variables-mutability-q03

```yaml
id: rust-L1-01-variables-mutability-q03
skill: rust
level: L1
lesson: rust-L1-01-variables-mutability
format: debug-snippet
difficulty: 2
tags: [shadowing, mut, type-change]
source: https://doc.rust-lang.org/book/ch03-01-variables-and-mutability.html
last-verified: 2026-09-26
status: verified
```

### Stem

This fails with `error[E0308]: mismatched types` — "expected `&str`,
found `usize`". Which change makes it compile and print `3`?

### Code

```rust
fn main() {
    let mut spaces = "   ";
    spaces = spaces.len();
    println!("{spaces}");
}
```

### Options

- A) Annotate the first line as `let mut spaces: usize = "   ";` so the
  variable has room for the length
- B) Call `spaces.len().to_str()` so the assigned value converts back
  into the `&str` the binding holds
- C) Replace `mut` with `static mut`, which lets a variable change type
  across assignments
- D) Drop `mut` and write `let spaces = spaces.len();` so a new binding
  with a new type shadows the old one

### Answer

D

### Why

A `mut` binding can change its value but never its type. Shadowing with
a second `let` creates a brand-new variable, so it may have a different
type (`usize`) while reusing the name — the Book's exact `spaces`
example.

### Why not

- A) Annotating `usize` makes the *initializer* the mismatch: a string
  literal is not a `usize`.
- B) There is no `to_str()` on `usize`, and a converted `String` would
  still not be a `&str` pointing at data that outlives the statement.
- C) No binding kind changes type; `static mut` is a global and brings
  `unsafe` access on top.

## rust-L1-01-variables-mutability-q04

```yaml
id: rust-L1-01-variables-mutability-q04
skill: rust
level: L1
lesson: rust-L1-01-variables-mutability
format: mcq
difficulty: 2
tags: [integer-overflow, release-mode]
source: https://doc.rust-lang.org/book/ch03-02-data-types.html
last-verified: 2026-09-26
status: verified
```

### Stem

A `u8` holding 255 has 1 added with plain `+`. A debug build panics
with `attempt to add with overflow`. What does a `cargo build --release`
binary do with the same input (default profile settings)?

### Options

- A) Wraps with two's complement, so the result is 0 and execution
  continues silently
- B) Saturates at the type's maximum, so the result stays 255 and
  execution continues
- C) Panics with the same message, because overflow checks are part of
  the language and not the profile
- D) Promotes the result to `u16`, so the expression evaluates to 256
  as it would in C

### Answer

A

### Why

Overflow checks are on in debug builds and off in the release profile
by default; without them, integer overflow performs two's complement
wrapping (255 + 1 == 0 for `u8`). Code that relies on either behavior
should say so with `wrapping_add`, `checked_add` or `saturating_add`.

### Why not

- B) Saturation is only what `saturating_add` does; it is not the
  release-mode default.
- C) The panic comes from `overflow-checks`, a profile setting that is
  `false` for `release` unless you turn it on.
- D) C's integer promotion has no Rust counterpart; the result type of
  `u8 + u8` is `u8`.

## rust-L1-01-variables-mutability-q05

```yaml
id: rust-L1-01-variables-mutability-q05
skill: rust
level: L1
lesson: rust-L1-01-variables-mutability
format: fill-blank
difficulty: 1
tags: [mut, let]
source: https://doc.rust-lang.org/book/ch03-01-variables-and-mutability.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so the program compiles and prints `3`.

### Code

```rust
fn main() {
    let ____ count = 0;
    for _ in 0..3 {
        count += 1;
    }
    println!("{count}");
}
```

### Answer

`mut`

### Why

`+=` assigns to `count`, and assignment after initialization is only
allowed on a binding declared `let mut`. Shadowing cannot help here,
because the updates happen inside the loop body, not in a new `let`.

## rust-L1-01-variables-mutability-q06

```yaml
id: rust-L1-01-variables-mutability-q06
skill: rust
level: L1
lesson: rust-L1-01-variables-mutability
format: mcq
difficulty: 2
tags: [const, type-annotation]
source: https://doc.rust-lang.org/book/ch03-01-variables-and-mutability.html
last-verified: 2026-09-26
status: verified
```

### Stem

`const MAX_POINTS = 100_000;` is rejected by rustc 1.98 with "missing
type for `const` item". What rule does it break?

### Options

- A) Constant names must be written in lowercase snake case, and the
  uppercase name fails the check
- B) Constants must be declared inside `fn main`, so a top-level `const`
  is rejected until it is moved there
- C) A `const` item must always carry an explicit type annotation; type
  inference does not apply to it
- D) Underscores inside numeric literals are only valid in `let`
  initializers, not in `const` items

### Answer

C

### Why

The Book: constants are declared with `const` and "the type of the
value *must* be annotated". Items like `const` and `static` are part of
a crate's interface and are checked independently of any use site, so
rustc does not infer their types (it only suggests one: `: i32`).

### Why not

- A) The convention is the opposite — `SCREAMING_SNAKE_CASE` — and
  naming is a lint warning, not this error.
- B) `const` is valid at module scope; that is where most constants
  live.
- D) `100_000` digit separators are valid in any integer literal.

## rust-L1-01-variables-mutability-q07

```yaml
id: rust-L1-01-variables-mutability-q07
skill: rust
level: L1
lesson: rust-L1-01-variables-mutability
format: predict-output
difficulty: 2
tags: [integer-division, remainder]
source: https://doc.rust-lang.org/reference/expressions/operator-expr.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```rust
fn main() {
    let (a, b) = (7 / 2, -7 % 3);
    println!("{a} {b}");
}
```

### Answer

`3 -1`

### Why

Integer division truncates toward zero, so `7 / 2` is 3. The remainder
takes the sign of the dividend (Reference: remainder is defined with
truncating division), so `-7 % 3` is -1, not the 2 that a mathematical
modulo would give — use `rem_euclid` for that.

## rust-L1-01-variables-mutability-q08

```yaml
id: rust-L1-01-variables-mutability-q08
skill: rust
level: L1
lesson: rust-L1-01-variables-mutability
format: predict-output
difficulty: 2
tags: [char, unicode, size-of]
source: https://doc.rust-lang.org/book/ch03-02-data-types.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```rust
fn main() {
    println!("{}", std::mem::size_of::<char>());
}
```

### Options

- A) `1`, because a `char` stores one byte of text the same way as a
  C `char`
- B) `2`, because a `char` stores one UTF-16 code unit like a Java or
  C# `char`
- C) `4`, because a `char` stores one Unicode scalar value of up to 21
  significant bits
- D) `8`, because a `char` is a pointer-sized handle into an interned
  table of code points

### Answer

C

### Why

Rust's `char` is 4 bytes and represents a Unicode scalar value, so it
can hold any code point outside the surrogate range. Text in a `String`
is UTF-8, which is why a `String` of 3 chars can be 3 to 12 bytes long.

### Why not

- A) That is C's `char`; Rust's single-byte type is `u8`.
- B) That is the Java/C# UTF-16 model, which needs surrogate pairs for
  code points above U+FFFF.
- D) No interning exists; `char` is a plain value type.

## rust-L1-01-variables-mutability-q09

```yaml
id: rust-L1-01-variables-mutability-q09
skill: rust
level: L1
lesson: rust-L1-01-variables-mutability
format: debug-snippet
difficulty: 2
tags: [arrays, bounds-checking, panic]
source: https://doc.rust-lang.org/book/ch03-02-data-types.html
last-verified: 2026-09-26
status: verified
```

### Stem

Run with no command-line arguments, `i` is 3. What happens at
`a[i]`?

### Code

```rust
fn main() {
    let a = [10, 20, 30];
    let i = std::env::args().count() + 2;
    let v = a[i];
    println!("{v}");
}
```

### Options

- A) The program panics at runtime with "index out of bounds: the len
  is 3 but the index is 3"
- B) It reads whatever integer lies in memory just past the array and
  prints that value
- C) The compiler rejects the program because the index can exceed the
  length of the array
- D) It prints `0`, since out-of-range reads on an array return the
  element type's default value

### Answer

A

### Why

Indexing checks `i < len` at runtime and panics when the check fails —
memory past the array is never read. The compiler cannot reject this
program because `i` depends on runtime input; use `a.get(i)` to get an
`Option` instead of a panic.

### Why not

- B) That is C's undefined behavior; safe Rust bounds-checks every
  index.
- C) Only indices the compiler can evaluate at compile time (e.g. a
  literal `a[3]`) are rejected early; runtime values are checked at
  runtime.
- D) Defaulting on miss is `get(i).copied().unwrap_or_default()`, a
  choice you write explicitly — indexing does not do it.

## rust-L1-01-variables-mutability-q10

```yaml
id: rust-L1-01-variables-mutability-q10
skill: rust
level: L1
lesson: rust-L1-01-variables-mutability
format: mcq
difficulty: 1
tags: [type-inference, defaults, integers]
source: https://doc.rust-lang.org/book/ch03-02-data-types.html
last-verified: 2026-09-26
status: verified
```

### Stem

`let x = 42;` and `let y = 2.5;` appear with no other constraint on
their types. Which types does the compiler pick?

### Options

- A) `x: isize` and `y: f32`, because both follow the target's native
  word size
- B) `x: i64` and `y: f64`, because both use the widest built-in type
  available
- C) `x: u32` and `y: f32`, because unsigned and single precision are
  the cheapest types
- D) `x: i32` and `y: f64`, because those are the language's fallback
  numeric types

### Answer

D

### Why

When nothing else constrains an integer literal it falls back to `i32`;
float literals fall back to `f64`, which on modern CPUs is about as fast
as `f32` with more precision. Any later use (e.g. passing `x` to a
`fn(u64)`) changes the inferred type instead.

### Why not

- A) `isize` is only chosen when context demands it (e.g. pointer
  offsets); word size does not drive the fallback.
- B) `i64` is a C#/Java `long`-style assumption; the integer fallback is
  the 32-bit type.
- C) Signedness is not chosen for cost; unsigned literals need an
  explicit type or suffix.

## rust-L1-01-variables-mutability-q11

```yaml
id: rust-L1-01-variables-mutability-q11
skill: rust
level: L1
lesson: rust-L1-01-variables-mutability
format: debug-snippet
difficulty: 1
tags: [if-expression, type-checking]
source: https://doc.rust-lang.org/book/ch03-05-control-flow.html
last-verified: 2026-09-26
status: verified
```

### Stem

rustc reports `error[E0308]: `if` and `else` have incompatible types`
on this line. What is the underlying rule?

### Code

```rust
fn main() {
    let condition = true;
    let number = if condition { 5 } else { "six" };
    println!("{number}");
}
```

### Options

- A) An `if` used as a value needs parentheses around the whole
  expression before it can be assigned
- B) `if` is an expression, so every branch must evaluate to one single
  type that `number` can hold
- C) The condition must be a literal `true` or `false`; a variable in
  that position is not allowed
- D) Branches with different types are allowed only if `number` is
  declared as `let number: dyn Any`

### Answer

B

### Why

Blocks evaluate to their last expression, and an `if` expression's
value is whichever branch runs — so both branches must share one type
known at compile time. The fix is to make both arms the same type
(e.g. both integers).

### Why not

- A) `let x = if c { 1 } else { 2 };` is idiomatic with no parentheses.
- C) Any `bool` expression works as a condition; a `bool` variable is
  the most common case.
- D) `dyn Any` is unsized and cannot be a local's type; boxing would be
  needed, and that is a different program, not the rule here.

## rust-L1-01-variables-mutability-q12

```yaml
id: rust-L1-01-variables-mutability-q12
skill: rust
level: L1
lesson: rust-L1-01-variables-mutability
format: predict-output
difficulty: 2
tags: [loop, break-value]
source: https://doc.rust-lang.org/book/ch03-05-control-flow.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```rust
fn main() {
    let mut counter = 0;
    let result = loop {
        counter += 1;
        if counter == 10 {
            break counter * 2;
        }
    };
    println!("{result}");
}
```

### Answer

`20`

### Why

`loop` is an expression, and `break <value>` makes that value the
result of the whole loop. The body increments `counter` to 10, then
breaks with `10 * 2`. Of the three loop kinds, only `loop` can carry a
break value; `while` and `for` always evaluate to `()` (`break 5` inside
a `while` is error E0571).
