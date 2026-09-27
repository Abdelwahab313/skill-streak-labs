---
lesson: rust-L2-02-traits-generics
title: Traits & generics
skill: rust
track: types-traits
level: L2
status: verified
version-pin: "Rust 1.98 (edition 2024)"
question-count: 12
updated: 2026-09-26
---

## rust-L2-02-traits-generics-q01

```yaml
id: rust-L2-02-traits-generics-q01
skill: rust
level: L2
lesson: rust-L2-02-traits-generics
format: debug-snippet
difficulty: 2
tags: [trait-bounds, e0369, partialord]
source: https://doc.rust-lang.org/book/ch10-01-syntax.html
last-verified: 2026-09-26
status: verified
```

### Stem

rustc reports `` error[E0369]: binary operation `>` cannot be applied to
type `&T` ``. What is the fix?

### Code

```rust
fn largest<T>(list: &[T]) -> &T {
    let mut largest = &list[0];
    for item in list {
        if item > largest {
            largest = item;
        }
    }
    largest
}

fn main() {
    println!("{}", largest(&[3, 9, 4]));
}
```

### Options

- A) Add `T: Copy`, because comparing two values requires the compiler
  to copy both operands out of the slice first
- B) Replace `>` with `.gt()`, because comparison operators are not
  defined on references and need the method form
- C) Add the bound `T: PartialOrd`, so the body may only use `T` values
  for which ordering comparisons are defined
- D) Change `T` to `impl Ord` in the slice type, since generic type
  parameters cannot carry bounds in a function header

### Answer

C

### Why

An unbounded `T` could be any type, so the body may only use operations
every type supports. `>` comes from `std::cmp::PartialOrd`; bounding
`T: PartialOrd` limits callers to comparable types and lets the body
compare — rustc's help suggests exactly that.

### Why not

- A) Copying does not provide comparison; the error names a missing
  operator, not a move.
- B) `.gt()` is the `PartialOrd` method itself; without the bound it
  is equally unavailable.
- D) Generic parameters take bounds directly (`<T: PartialOrd>`) or in
  a `where` clause; that is the normal form.

## rust-L2-02-traits-generics-q02

```yaml
id: rust-L2-02-traits-generics-q02
skill: rust
level: L2
lesson: rust-L2-02-traits-generics
format: predict-output
difficulty: 2
tags: [default-methods, traits]
source: https://doc.rust-lang.org/book/ch10-02-traits.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```rust
trait Summary {
    fn author(&self) -> String;
    fn summarize(&self) -> String {
        format!("(Read more from {}...)", self.author())
    }
}

struct Tweet;

impl Summary for Tweet {
    fn author(&self) -> String {
        String::from("@rust")
    }
}

fn main() {
    println!("{}", Tweet.summarize());
}
```

### Answer

`(Read more from @rust...)`

### Why

`summarize` has a default body, so `Tweet` inherits it without writing
one. Default methods may call other trait methods — even required ones
with no default — and dispatch reaches `Tweet`'s own `author`.

## rust-L2-02-traits-generics-q03

```yaml
id: rust-L2-02-traits-generics-q03
skill: rust
level: L2
lesson: rust-L2-02-traits-generics
format: debug-snippet
difficulty: 2
tags: [orphan-rule, e0117, newtype]
source: https://doc.rust-lang.org/book/ch20-02-advanced-traits.html#implementing-external-traits-with-the-newtype-pattern
last-verified: 2026-09-26
status: verified
```

### Stem

rustc reports `error[E0117]: only traits defined in the current crate
can be implemented for types defined outside of the crate`. What is the
standard workaround?

### Code

```rust
use std::fmt;

impl fmt::Display for Vec<i32> {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        write!(f, "{} items", self.len())
    }
}

fn main() {}
```

### Options

- A) Wrap the vector in a local tuple struct such as
  `struct Items(Vec<i32>);` and implement `Display` for that
- B) Mark the impl `unsafe impl fmt::Display for Vec<i32>`, which
  lifts the coherence check for types from the standard library
- C) Move the impl into a `mod display { ... }` inside the crate, so
  that the impl is local to a module the crate owns
- D) Add `#[allow(orphan_impls)]` above the impl, which turns the
  coherence error into a warning for the current crate

### Answer

A

### Why

The orphan rule forbids implementing an external trait (`Display`) on an
external type (`Vec`), so two crates can never supply conflicting impls.
A newtype makes the type local, and then any trait may be implemented on
it, at no runtime cost.

### Why not

- B) `unsafe impl` is for unsafe traits such as `Send`; it does not
  relax coherence.
- C) "Local" means defined in this crate, not in this module; moving the
  impl changes nothing.
- D) E0117 is a hard error, not a lint; no `allow` attribute can
  silence it.

## rust-L2-02-traits-generics-q04

```yaml
id: rust-L2-02-traits-generics-q04
skill: rust
level: L2
lesson: rust-L2-02-traits-generics
format: mcq
difficulty: 2
tags: [monomorphization, generics-performance]
source: https://doc.rust-lang.org/book/ch10-01-syntax.html
last-verified: 2026-09-26
status: verified
```

### Stem

`fn largest<T: PartialOrd>(list: &[T]) -> &T` is called with `&[i32]`
and `&[char]`. How does the compiled binary implement those calls?

### Options

- A) One shared function that receives a hidden table of comparison
  function pointers for each type, looked up on every call
- B) One shared function that boxes every element into a heap object of
  a common type before comparing them at runtime
- C) One shared function that is specialized at program start by a
  just-in-time compiler for each type it sees
- D) Two separate functions, one for `i32` and one for `char`, generated
  at compile time with the concrete types filled in

### Answer

D

### Why

Rust monomorphizes generics: the compiler stamps out a copy of the
function for each concrete type used, so generic code runs as fast as
hand-duplicated code. The tradeoff is compile time and binary size, not
runtime cost.

### Why not

- A) That is dynamic dispatch — what `dyn Trait` does, not a generic
  `T`.
- B) Boxing to a common type is the Java-style erased-generics model.
- C) Rust has no JIT; all specialization happens ahead of time.

## rust-L2-02-traits-generics-q05

```yaml
id: rust-L2-02-traits-generics-q05
skill: rust
level: L2
lesson: rust-L2-02-traits-generics
format: fill-blank
difficulty: 2
tags: [trait-bounds, display]
source: https://doc.rust-lang.org/book/ch10-02-traits.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank with the bound that lets the body format each item with
`{i}`.

### Code

```rust
use std::fmt::Display;

fn print_all<T: ____>(items: &[T]) {
    for i in items {
        println!("{i}");
    }
}

fn main() {
    print_all(&[1, 2]);
}
```

### Answer

`Display` (accepted: `std::fmt::Display`)

### Why

The `{}` placeholder formats with the `Display` trait, so the body needs
`T: Display` to be generic over printable types. `Debug` would only
permit `{:?}`.

## rust-L2-02-traits-generics-q06

```yaml
id: rust-L2-02-traits-generics-q06
skill: rust
level: L2
lesson: rust-L2-02-traits-generics
format: debug-snippet
difficulty: 2
tags: [e0046, trait-impl]
source: https://doc.rust-lang.org/error_codes/E0046.html
last-verified: 2026-09-26
status: verified
```

### Stem

rustc reports ``error[E0046]: not all trait items implemented, missing:
`name` ``. What does the compiler require?

### Code

```rust
trait Shape {
    fn area(&self) -> f64;
    fn name(&self) -> String;
}

struct Square(f64);

impl Shape for Square {
    fn area(&self) -> f64 {
        self.0 * self.0
    }
}

fn main() {}
```

### Options

- A) A call to `Square::name` somewhere in `main`, because unused trait
  methods are pruned and then reported as missing
- B) A body for every trait item without a default: add `fn name(&self)
  -> String` inside `impl Shape for Square`
- C) A `#[derive(Shape)]` on `Square`, because user traits are derived
  like `Debug` and the derive fills in any missing methods
- D) A second `impl Shape for Square` block containing `name`, since one
  impl block may define at most one method of a trait

### Answer

B

### Why

An `impl Trait for Type` must provide every required item — methods,
associated types and constants that have no default. `area` is
provided; `name` has no default body, so it must be written in the
impl.

### Why not

- A) Unused methods are never "pruned" into errors; E0046 is about the
  impl, not call sites.
- C) Only traits with a derive macro (std's `Debug`, `Clone`, ... or a
  proc-macro) can be derived; a plain user trait cannot.
- D) A type may implement a trait only once, and one impl block holds
  all its items.

## rust-L2-02-traits-generics-q07

```yaml
id: rust-L2-02-traits-generics-q07
skill: rust
level: L2
lesson: rust-L2-02-traits-generics
format: predict-output
difficulty: 3
tags: [fully-qualified-syntax, associated-functions]
source: https://doc.rust-lang.org/book/ch20-02-advanced-traits.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

What does this program print?

### Code

```rust
trait Animal {
    fn baby_name() -> String;
}

struct Dog;

impl Dog {
    fn baby_name() -> String {
        String::from("Spot")
    }
}

impl Animal for Dog {
    fn baby_name() -> String {
        String::from("puppy")
    }
}

fn main() {
    println!("{} {}", Dog::baby_name(), <Dog as Animal>::baby_name());
}
```

### Answer

`Spot puppy`

### Why

`Dog::baby_name()` resolves to the inherent associated function first.
To reach the trait's version of a function with no `self`, you need
fully qualified syntax, `<Dog as Animal>::baby_name()`, which names both
the type and the trait.

## rust-L2-02-traits-generics-q08

```yaml
id: rust-L2-02-traits-generics-q08
skill: rust
level: L2
lesson: rust-L2-02-traits-generics
format: what-breaks
difficulty: 3
tags: [impl-trait, trait-objects, e0308]
source: https://doc.rust-lang.org/book/ch10-02-traits.html
last-verified: 2026-09-26
status: verified
```

### Stem

A PR changes a factory that used to return only `Circle` so that it can
also return `Square`, keeping the `impl Shape` return type. What
happens?

### Scenario

```rust
fn make(round: bool) -> impl Shape {
    if round { Circle(1.0) } else { Square(1.0) }
}
```

Both `Circle` and `Square` implement `Shape`.

### Options

- A) It compiles, and the compiler generates a hidden enum wrapping
  `Circle` and `Square` for the opaque return type
- B) It compiles, and each call returns whichever type the branch picks,
  dispatched by a vtable the compiler adds implicitly
- C) It fails with E0308 "`if` and `else` have incompatible types",
  because `impl Shape` stands for one concrete type
- D) It fails with E0277 "`Square` doesn't implement `Shape`", since
  the first branch fixes the trait implementation used

### Answer

C

### Why

Return-position `impl Trait` hides a *single* concrete type chosen by
the function body; both branches must produce that one type. For a
runtime choice between types, return `Box<dyn Shape>` and box each
branch — rustc's help proposes exactly that.

### Why not

- A) The compiler never synthesizes enums; crates like `enum_dispatch`
  exist precisely because this is manual.
- B) Vtables come only with `dyn Trait`, which must be written
  explicitly.
- D) `Square` does implement `Shape`; the error is about two different
  types, not a missing impl.

## rust-L2-02-traits-generics-q09

```yaml
id: rust-L2-02-traits-generics-q09
skill: rust
level: L2
lesson: rust-L2-02-traits-generics
format: mcq
difficulty: 2
tags: [blanket-impls, to-string, display]
source: https://doc.rust-lang.org/book/ch10-02-traits.html
last-verified: 2026-09-26
status: verified
```

### Stem

You implemented only `Display` for your `Money` type, yet
`money.to_string()` works. Why?

### Options

- A) std has a blanket `impl<T: Display> ToString for T`, so every type
  implementing `Display` gets `to_string` for free
- B) `to_string` is an inherent method that the compiler adds to every
  user-defined struct, whether or not it implements `Display`
- C) `#[derive(Debug)]` is applied implicitly to types that implement
  `Display`, and `to_string` uses that `Debug` output
- D) `Display` has a supertrait `ToString`, so implementing `Display`
  requires, and auto-generates, the `ToString` impl

### Answer

A

### Why

A blanket implementation implements a trait for every type meeting a
bound. std's `impl<T: Display> ToString for T` (the Book's example) is
why implementing `Display` is the idiomatic way to get `to_string` —
you should not implement `ToString` directly.

### Why not

- B) There are no compiler-injected inherent methods; a type without
  `Display` has no `to_string`.
- C) Nothing is derived implicitly, and `to_string` uses `Display`
  formatting, not `Debug`.
- D) The relationship is the reverse: `ToString` is implemented *in
  terms of* `Display`, and `Display` has no supertrait.

## rust-L2-02-traits-generics-q10

```yaml
id: rust-L2-02-traits-generics-q10
skill: rust
level: L2
lesson: rust-L2-02-traits-generics
format: predict-output
difficulty: 3
tags: [generic-impls, concrete-impls, e0599]
source: https://doc.rust-lang.org/book/ch10-01-syntax.html
last-verified: 2026-09-26
status: verified
```

### Stem

What happens when this program is compiled?

### Code

```rust
struct Point<T> {
    x: T,
    y: T,
}

impl Point<f32> {
    fn distance_from_origin(&self) -> f32 {
        (self.x.powi(2) + self.y.powi(2)).sqrt()
    }
}

fn main() {
    let p = Point { x: 3, y: 4 };
    println!("{}", p.distance_from_origin());
}
```

### Options

- A) It compiles and prints `5`, because the integer literals are
  inferred as `f32` to satisfy the method's impl block
- B) It compiles and prints `5.0`, because the integers are converted
  to `f32` implicitly when the method is called on them
- C) It fails with E0308 "mismatched types", because `3` and `4` must
  be written `3.0` and `4.0` in any struct literal
- D) It fails with E0599 "no method named `distance_from_origin`",
  because the method exists only for `Point<f32>`

### Answer

D

### Why

`impl Point<f32>` defines the method only for that instantiation. The
literals default to integers, so `p` is `Point<{integer}>`, which has no
such method; rustc even notes "the method was found for `Point<f32>`".
Method lookup does not drive integer literals to become floats.

### Why not

- A) Integer literals can never be inferred as a float type; `3` is not
  a valid `f32` literal.
- B) Rust has no implicit numeric conversions.
- C) The struct literal itself is fine as `Point<i32>`; the failure is
  the method call.

## rust-L2-02-traits-generics-q11

```yaml
id: rust-L2-02-traits-generics-q11
skill: rust
level: L2
lesson: rust-L2-02-traits-generics
format: mcq
difficulty: 3
tags: [associated-types, iterator]
source: https://doc.rust-lang.org/book/ch20-02-advanced-traits.html
last-verified: 2026-09-26
status: verified
```

### Stem

Why does `Iterator` declare `type Item;` instead of being generic as
`Iterator<T>`?

### Options

- A) Associated types are resolved at runtime, so each call to `next`
  can yield a different element type from the one before
- B) A type can implement `Iterator` only once, so `next` has a single
  element type and callers never annotate which impl they mean
- C) Generic trait parameters cannot appear in method return types, so
  `next` could not return `Option<T>` if `T` were a parameter
- D) Associated types are faster to dispatch, because the compiler
  stores them in the vtable rather than monomorphizing each use

### Answer

B

### Why

With a generic parameter, `Counter` could implement `Iterator<u32>` and
`Iterator<String>` at once, and every `next()` call would need an
annotation to pick one. An associated type fixes one `Item` per
implementing type, which is what an iterator means.

### Why not

- A) Associated types are compile-time; one impl has exactly one `Item`.
- C) Generic parameters appear in return types all the time, e.g.
  `trait From<T>` / `Into<T>`.
- D) Neither form involves vtables unless `dyn` is used; this is about
  API shape, not speed.

## rust-L2-02-traits-generics-q12

```yaml
id: rust-L2-02-traits-generics-q12
skill: rust
level: L2
lesson: rust-L2-02-traits-generics
format: debug-snippet
difficulty: 2
tags: [trait-in-scope, e0599, io-write]
source: https://doc.rust-lang.org/std/io/trait.Write.html
last-verified: 2026-09-26
status: verified
```

### Stem

`File` definitely has a `write_all` method, but rustc reports
``error[E0599]: no method named `write_all` found for struct `File` in
the current scope``. What is missing?

### Code

```rust
use std::fs::File;

fn main() -> std::io::Result<()> {
    let mut f = File::create("/tmp/out.txt")?;
    f.write_all(b"hello")?;
    Ok(())
}
```

### Options

- A) The trait that provides it: `use std::io::Write;` — trait methods
  are callable only when the trait is in scope
- B) A mutable borrow at the call site: `(&mut f).write_all(...)`,
  since method syntax cannot auto-borrow a `File` mutably
- C) A buffered wrapper: `BufWriter::new(f)`, since `File` only has
  `write` and `write_all` is defined on buffered writers
- D) A `std` feature flag in `Cargo.toml`, since file writing helpers
  are compiled only when the `io` feature is enabled

### Answer

A

### Why

`write_all` belongs to the `std::io::Write` trait, which is not in the
prelude. Trait methods resolve only when the trait is in scope — rustc
says "trait `Write` which provides `write_all` is implemented but not in
scope" — so add `use std::io::Write;` (or `use std::io::prelude::*;`).

### Why not

- B) Method calls auto-borrow `&mut` from a `mut` binding; the method is
  not found at all, before borrowing matters.
- C) `File` implements `Write` directly; `BufWriter` is for batching
  small writes, not for gaining methods.
- D) `std` has no user-facing `io` feature; the trait import is the only
  missing piece.
