---
lesson: rust-L3-08-editions-migration
title: Editions & 2024 migration
skill: rust
track: tooling-ecosystem
level: L3
status: verified
version-pin: "Rust 1.98 (edition 2024)"
question-count: 12
updated: 2026-09-26
---

## rust-L3-08-editions-migration-q01

```yaml
id: rust-L3-08-editions-migration-q01
skill: rust
level: L3
lesson: rust-L3-08-editions-migration
format: mcq
difficulty: 3
tags: [editions, interoperability, dependencies]
source: https://doc.rust-lang.org/edition-guide/editions/index.html
last-verified: 2026-09-26
status: verified
```

### Stem

Your application moves to edition 2024, but a key dependency stays on
edition 2018. What does that mean for the build?

### Options

- A) The build fails until the dependency migrates too, because one
  dependency graph must be compiled with a single edition throughout
- B) It builds: each crate is compiled with its own edition, and crates
  of different editions link and call each other as usual
- C) It builds, but only if the dependency's code is recompiled with
  edition 2024 by Cargo, which applies `cargo fix` to it on the fly
- D) It builds, but calls across the boundary go through a shim layer
  that converts types between the two editions at runtime

### Answer

B

### Why

The Edition Guide's central rule: "crates in one edition must seamlessly
interoperate with those compiled with other editions. In other words,
each crate can decide when to migrate to a new edition independently."
Editions change how source is parsed and checked, not the compiled
output's ABI or type system.

### Why not

- A) Mixed-edition graphs are the normal case on crates.io.
- C) Cargo never edits dependency sources; `cargo fix` is run by a
  crate's own author.
- D) There is no runtime difference between editions to bridge.

## rust-L3-08-editions-migration-q02

```yaml
id: rust-L3-08-editions-migration-q02
skill: rust
level: L3
lesson: rust-L3-08-editions-migration
format: command-recall
difficulty: 2
tags: [cargo-fix, migration]
source: https://doc.rust-lang.org/edition-guide/editions/transitioning-an-existing-project-to-a-new-edition.html
last-verified: 2026-09-26
status: verified
```

### Stem

Which Cargo command applies the automatic source fixes that prepare a
crate for the next edition, before you change `edition` in
`Cargo.toml`?

### Answer

`cargo fix --edition` (also accepted: `cargo fix --edition
--all-targets` to include tests and examples)

### Why

`cargo fix --edition` runs the edition-migration lints (for example
`keyword_idents_2024`, `unsafe_attr_outside_unsafe`) and applies their
suggestions while the crate is still on the old edition, so the code
compiles under both. Only then is the `edition` field changed.

## rust-L3-08-editions-migration-q03

```yaml
id: rust-L3-08-editions-migration-q03
skill: rust
level: L3
lesson: rust-L3-08-editions-migration
format: order-steps
difficulty: 3
tags: [migration, cargo-fix, workflow]
source: https://doc.rust-lang.org/edition-guide/editions/transitioning-an-existing-project-to-a-new-edition.html
last-verified: 2026-09-26
status: verified
```

### Stem

Put the Edition Guide's migration steps for an existing project in
order.

### Steps

- A) Edit `Cargo.toml` and set `edition = "2024"`
- B) Run `cargo fix --edition`
- C) Run `cargo build` or `cargo test` to verify the fixes worked
- D) Run `cargo update` to update dependencies to their latest versions
- E) Run `cargo fmt` to reformat the project

### Answer

D, B, A, C, E

### Why

The guide lists: "Run `cargo update` ... Run `cargo fix --edition` ...
Edit `Cargo.toml` and set the edition field ... Run `cargo build` or
`cargo test` to verify the fixes worked. Run `cargo fmt`". `cargo fix`
must run while the old edition is still set, because it compiles the
crate on that edition to find what needs changing; formatting comes last
because the 2024 style edition may reflow the fixed code.

## rust-L3-08-editions-migration-q04

```yaml
id: rust-L3-08-editions-migration-q04
skill: rust
level: L3
lesson: rust-L3-08-editions-migration
format: what-breaks
difficulty: 3
tags: [set-var, newly-unsafe, e0133]
source: https://doc.rust-lang.org/edition-guide/rust-2024/newly-unsafe-functions.html
last-verified: 2026-09-26
status: verified
min-version: "Rust 1.85 (edition 2024)"
```

### Stem

A test helper sets an environment variable. After the switch to
edition 2024, what happens to this code?

### Scenario

```rust
fn main() {
    std::env::set_var("APP_MODE", "test");
    println!("{}", std::env::var("APP_MODE").unwrap());
}
```

### Options

- A) It compiles and prints `test`, because `set_var` is only unsafe
  for code that runs in a crate compiled for a `no_std` target
- B) It compiles with a deprecation warning and prints `test`, because
  `set_var` was replaced by `std::env::set` in edition 2024
- C) E0133: `set_var` is an unsafe function in edition 2024, so the
  call must be wrapped in `unsafe` with the threading caveat checked
- D) It panics at runtime, because edition 2024 forbids changing the
  environment after `main` starts unless running single-threaded

### Answer

C

### Why

The guide: `std::env::set_var` and `remove_var` "are now marked
unsafe" starting in edition 2024, because writing the environment can
race with other threads reading it (for example through libc's
`getenv`). Earlier editions keep calling it safely; in 2024 the caller
must write `unsafe { ... }` and ensure no other threads are running.

### Why not

- A) The unsafety is about threads and libc, not `no_std`.
- B) There is no `std::env::set`; the function is unchanged except for
  its safety.
- D) The change is at compile time; nothing is checked at runtime.

### Verified-output

```text
error[E0133]: call to unsafe function `set_var` is unsafe and requires unsafe block
 --> rust-L3-08-editions-migration-q04.rs:2:5
  |
2 |     std::env::set_var("APP_MODE", "test");
  |     ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^ call to unsafe function
  |
  = note: consult the function's documentation for information on how to avoid undefined behavior

error: aborting due to 1 previous error

For more information about this error, try `rustc --explain E0133`.
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L3-08-editions-migration-q05

```yaml
id: rust-L3-08-editions-migration-q05
skill: rust
level: L3
lesson: rust-L3-08-editions-migration
format: debug-snippet
difficulty: 3
tags: [unsafe-extern, ffi, edition-2024]
source: https://doc.rust-lang.org/edition-guide/rust-2024/unsafe-extern.html
last-verified: 2026-09-26
status: verified
min-version: "Rust 1.85 (edition 2024)"
```

### Stem

An FFI declaration that compiled on edition 2021 fails on 2024 with
"extern blocks must be unsafe". What is the fix?

### Code

```rust
extern "C" {
    fn abs(x: i32) -> i32;
}

fn main() {
    println!("{}", unsafe { abs(-3) });
}
```

### Options

- A) Write `unsafe extern "C" { ... }`, optionally marking items that
  are sound for any input as `safe fn` so calls skip `unsafe`
- B) Write `extern "C-unwind"`, since edition 2024 requires every
  foreign ABI to state whether a panic may unwind across it
- C) Add `#[link(name = "c")]` to the block, since edition 2024 checks
  that every foreign function is linked from a named library
- D) Move the call out of the `unsafe` block, because edition 2024
  makes calls to foreign functions safe once they are declared

### Answer

A

### Why

"extern blocks must now be marked with the `unsafe` keyword", because
the author is responsible for the signatures matching the foreign code.
Inside an `unsafe extern` block, items may be marked `safe fn` (like the
guide's `sqrt`) or `unsafe fn`; unmarked items stay unsafe to call. The
fixed program prints `3`.

### Why not

- B) `C-unwind` is a separate ABI choice; it does not satisfy the
  `unsafe` requirement.
- C) Linking attributes are unrelated to the new keyword rule.
- D) The opposite: the block is marked `unsafe`, and its unmarked
  functions still require `unsafe` to call.

### Verified-output

```text
error: extern blocks must be unsafe
 --> rust-L3-08-editions-migration-q05.rs:1:1
  |
1 | / extern "C" {
2 | |     fn abs(x: i32) -> i32;
3 | | }
  | |_^

error: aborting due to 1 previous error
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L3-08-editions-migration-q06

```yaml
id: rust-L3-08-editions-migration-q06
skill: rust
level: L3
lesson: rust-L3-08-editions-migration
format: fill-blank
difficulty: 3
tags: [unsafe-attributes, no-mangle]
source: https://doc.rust-lang.org/edition-guide/rust-2024/unsafe-attributes.html
last-verified: 2026-09-26
status: verified
min-version: "Rust 1.85 (edition 2024)"
```

### Stem

Under edition 2024, fill the blank so this exported symbol compiles.

### Code

```rust
#[____(no_mangle)]
pub extern "C" fn plugin_version() -> u32 {
    3
}

fn main() {
    println!("{}", plugin_version());
}
```

### Answer

`unsafe`

### Why

Edition 2024 requires `export_name`, `link_section` and `no_mangle` to
be written as unsafe attributes: `#[unsafe(no_mangle)]`. An unmangled
symbol can collide with another symbol of the same name at link time,
which the compiler cannot check. The program prints `3`.

### Verified-output

```text
3
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L3-08-editions-migration-q07

```yaml
id: rust-L3-08-editions-migration-q07
skill: rust
level: L3
lesson: rust-L3-08-editions-migration
format: what-breaks
difficulty: 4
tags: [static-mut, static-mut-refs, edition-2024]
source: https://doc.rust-lang.org/edition-guide/rust-2024/static-mut-references.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A legacy counter uses `static mut`. Under edition 2024, what does rustc
do with this program?

### Scenario

```rust
static mut COUNT: u32 = 0;

fn main() {
    unsafe {
        COUNT += 1;
        let r = &COUNT;
        println!("{r}");
    }
}
```

### Options

- A) It compiles and prints `1`, because every access to the `static
  mut` sits inside an `unsafe` block, which is all that is required
- B) It rejects both lines with E0133, because in edition 2024 even a
  plain read of a `static mut` is no longer allowed in `unsafe`
- C) It rejects `COUNT += 1` only, because compound assignment to a
  `static mut` became a hard error, while taking `&COUNT` is fine
- D) It rejects `&COUNT`: the `static_mut_refs` lint denies taking a
  reference to a `static mut`, while `COUNT += 1` is accepted

### Answer

D

### Why

"The `static_mut_refs` lint level is now deny by default. This checks
for taking a shared or mutable reference to a `static mut`." Any live
reference could alias a later write, which is undefined behavior even
if the write happens elsewhere. Direct reads and writes by value, like
`COUNT += 1`, are still allowed in `unsafe`; prefer an `AtomicU32` or
`&raw const COUNT`.

### Why not

- A) `unsafe` suffices for direct access, but the reference is denied
  by the lint in 2024.
- B) Reads and writes by value still compile inside `unsafe`.
- C) It is the other way round: the assignment is fine, the reference
  is not.

### Verified-output

```text
error: creating a shared reference to mutable static
 --> rust-L3-08-editions-migration-q07.rs:6:17
  |
6 |         let r = &COUNT;
  |                 ^^^^^^ shared reference to mutable static
  |
  = note: shared references to mutable statics are dangerous; it's undefined behavior if the static is mutated or if a mutable reference is created for it while the shared reference lives
  = note: for more information, see <https://doc.rust-lang.org/edition-guide/rust-2024/static-mut-references.html>
  = note: `#[deny(static_mut_refs)]` (part of `#[deny(rust_2024_compatibility)]`) on by default
help: use `&raw const` instead to create a raw pointer
  |
6 |         let r = &raw const COUNT;
  |                  +++++++++

error: aborting due to 1 previous error
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L3-08-editions-migration-q08

```yaml
id: rust-L3-08-editions-migration-q08
skill: rust
level: L3
lesson: rust-L3-08-editions-migration
format: predict-output
difficulty: 4
tags: [box-slice, into-iter, edition-2024]
source: https://doc.rust-lang.org/edition-guide/rust-2024/intoiterator-box-slice.html
last-verified: 2026-09-26
status: verified
min-version: "Rust 1.85 (edition 2024)"
trap: true
```

### Stem

Compiled with edition 2024, what does this program print?

### Code

```rust
fn main() {
    let b: Box<[i32]> = vec![1, 2].into_boxed_slice();
    for x in b.into_iter() {
        print!("{} ", std::any::type_name_of_val(&x));
    }
    println!();
}
```

### Answer

`i32 i32` (followed by a trailing space)

### Why

In edition 2024, `boxed_slice.into_iter()` "changes meaning to call
`IntoIterator::into_iter`", which consumes the box and yields `i32` by
value. In editions before 2024 the method call still auto-derefs to
`&[i32]` and yields `&i32`, so the same line prints `&i32 &i32`.

### Verified-output

```text
i32 i32
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L3-08-editions-migration-q09

```yaml
id: rust-L3-08-editions-migration-q09
skill: rust
level: L3
lesson: rust-L3-08-editions-migration
format: mcq
difficulty: 3
tags: [gen-keyword, raw-identifiers]
source: https://doc.rust-lang.org/edition-guide/rust-2024/gen-keyword.html
last-verified: 2026-09-26
status: verified
```

### Stem

A crate has `fn gen() -> u64` and calls `rng.gen()` on a random-number
generator. What does moving to edition 2024 require?

### Options

- A) Nothing, because `gen` only becomes a keyword inside `async`
  blocks, where generator syntax may appear in the future
- B) Renaming the function in the crate and upgrading the dependency,
  because `gen` can no longer appear as an identifier in any form
- C) Writing it as `r#gen` in both places, because `gen` is a reserved
  keyword in 2024 and a raw identifier keeps the old name usable
- D) Adding `#![allow(keyword_idents)]` at the crate root, because the
  reservation is only a lint that warns about the old identifier

### Answer

C

### Why

The guide: "`gen` is a reserved keyword", and "Rust supports the `r#`
prefix for a raw identifier, which allows identifiers to overlap with
keywords." `cargo fix --edition` rewrites uses to `r#gen`, and a
dependency on an older edition can still define a method named `gen`
that 2024 code calls as `rng.r#gen()`.

### Why not

- A) The reservation applies everywhere in 2024 code.
- B) Raw identifiers avoid any renaming; the dependency can keep its
  edition and its name.
- D) In edition 2024 it is a hard keyword; the lint only drives the
  migration from older editions.

## rust-L3-08-editions-migration-q10

```yaml
id: rust-L3-08-editions-migration-q10
skill: rust
level: L3
lesson: rust-L3-08-editions-migration
format: predict-output
difficulty: 4
tags: [tail-expressions, temporaries, drop-order]
source: https://doc.rust-lang.org/edition-guide/rust-2024/temporary-tail-expr-scope.html
last-verified: 2026-09-26
status: verified
min-version: "Rust 1.85 (edition 2024)"
```

### Stem

Compiled with edition 2024, what happens?

### Code

```rust
use std::cell::RefCell;

fn len() -> usize {
    let c = RefCell::new(String::from("abc"));
    c.borrow().len()
}

fn main() {
    println!("{}", len());
}
```

### Answer

It compiles and prints `3`.

### Why

In edition 2024, temporaries in a block's tail expression "may now be
dropped before local variables". The `Ref` from `c.borrow()` is dropped
before `c`, so the borrow does not outlive the cell. Before 2024 the
temporary outlived the locals and the same code failed with E0597:
"`c` does not live long enough".

### Verified-output

```text
3
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L3-08-editions-migration-q11

```yaml
id: rust-L3-08-editions-migration-q11
skill: rust
level: L3
lesson: rust-L3-08-editions-migration
format: what-breaks
difficulty: 3
tags: [unsafe-op-in-unsafe-fn, lints]
source: https://doc.rust-lang.org/edition-guide/rust-2024/unsafe-op-in-unsafe-fn.html
last-verified: 2026-09-26
status: verified
```

### Stem

An `unsafe fn` calls another unsafe function directly in its body.
Under edition 2024, what does the compiler do?

### Scenario

```rust
unsafe fn first(v: &[u8]) -> u8 {
    *v.get_unchecked(0)
}

fn main() {
    println!("{}", unsafe { first(&[7, 8]) });
}
```

### Options

- A) It rejects the body with E0133, because in edition 2024 an
  `unsafe fn` body is treated as safe code with no exceptions
- B) It compiles and prints `7`, but warns that the call needs an
  `unsafe {}` block inside the body of the `unsafe fn`
- C) It compiles and prints `7` silently, because the body of an
  `unsafe fn` is an unsafe context in every edition of Rust
- D) It refuses to compile the caller, because an `unsafe fn` can no
  longer be called from `main` without an `#[allow]` attribute

### Answer

B

### Why

"The `unsafe_op_in_unsafe_fn` lint now warns by default." In 2024 an
`unsafe fn` no longer implicitly makes its whole body an unsafe block,
so each unsafe operation should get its own `unsafe {}` with a safety
comment. It is a warning, not an error, so the program still prints
`7`.

### Why not

- A) It is a warning (rustc prints it as `warning[E0133]`), not an
  error, so the build succeeds.
- C) That was the behavior before 2024, where the lint was allow by
  default.
- D) Calling an `unsafe fn` from an `unsafe` block is unchanged.

### Verified-output

```text
[rustc]
warning[E0133]: call to unsafe function `core::slice::<impl [T]>::get_unchecked` is unsafe and requires unsafe block
 --> rust-L3-08-editions-migration-q11.rs:2:6
  |
2 |     *v.get_unchecked(0)
  |      ^^^^^^^^^^^^^^^^^^ call to unsafe function
  |
  = note: consult the function's documentation for information on how to avoid undefined behavior
note: an unsafe function restricts its caller, but its body is safe by default
 --> rust-L3-08-editions-migration-q11.rs:1:1
  |
1 | unsafe fn first(v: &[u8]) -> u8 {
  | ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
  = note: for more information, see <https://doc.rust-lang.org/edition-guide/rust-2024/unsafe-op-in-unsafe-fn.html>
  = note: `#[warn(unsafe_op_in_unsafe_fn)]` (part of `#[warn(rust_2024_compatibility)]`) on by default

warning: 1 warning emitted

For more information about this error, try `rustc --explain E0133`.
[run]
7
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L3-08-editions-migration-q12

```yaml
id: rust-L3-08-editions-migration-q12
skill: rust
level: L3
lesson: rust-L3-08-editions-migration
format: mcq
difficulty: 4
tags: [macro-fragments, expr-2021]
source: https://doc.rust-lang.org/edition-guide/rust-2024/macro-fragment-specifiers.html
last-verified: 2026-09-26
status: verified
```

### Stem

A macro has two rules, `($e:expr) => ...` then `(const $b:block) =>
...`. After moving to 2024, `m!(const { 1 })` hits the first rule.
Which change keeps the 2021 behavior?

### Options

- A) Change the first rule's fragment to `$e:expr_2021`, which matches
  expressions the way `expr` did before edition 2024
- B) Change the first rule's fragment to `$e:tt`, which matches any
  expression while refusing to match a `const` block
- C) Add `#[macro_edition = "2021"]` above the macro, which makes every
  fragment in the macro use the 2021 matching rules
- D) Nothing can restore it in 2024 code, so the rules have to be
  reordered with the `const` rule first in the macro

### Answer

A

### Why

"The `expr` fragment specifier now also supports `const` and `_`
expressions. The `expr_2021` fragment specifier has been added for
backwards compatibility." `cargo fix --edition` rewrites `expr` to
`expr_2021` where the difference matters. Reordering the rules would
also work, but it is a manual redesign, not the drop-in fix.

### Why not

- B) `tt` matches one token tree, so it matches the `const` keyword
  alone and fails on multi-token expressions like `1 + 1`.
- C) There is no such attribute; the fragment specifier is the knob.
- D) `expr_2021` exists exactly for this.
