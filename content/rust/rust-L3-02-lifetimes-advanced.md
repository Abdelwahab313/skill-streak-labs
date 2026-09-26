---
lesson: rust-L3-02-lifetimes-advanced
title: "Lifetimes: HRTBs, 'static & bounds"
skill: rust
track: ownership-borrowing
level: L3
status: verified
version-pin: "Rust 1.98 (edition 2024)"
question-count: 12
updated: 2026-09-26
---

## rust-L3-02-lifetimes-advanced-q01

```yaml
id: rust-L3-02-lifetimes-advanced-q01
skill: rust
level: L3
lesson: rust-L3-02-lifetimes-advanced
format: fill-blank
difficulty: 4
tags: [hrtb, into-iterator, generic-bounds]
source: https://doc.rust-lang.org/reference/trait-bounds.html#higher-ranked-trait-bounds
last-verified: 2026-09-26
status: verified
```

### Stem

`total` should sum any collection that can be iterated by shared
reference (`Vec`, arrays, sets). Fill the blank in the where clause.

### Code

```rust
fn total<C>(c: &C) -> u32
where
    ____ &'a C: IntoIterator<Item = &'a u32>,
{
    let mut n = 0;
    for x in c {
        n += x;
    }
    n
}

fn main() {
    let v = vec![1, 2, 3];
    let a = [10, 20];
    println!("{} {}", total(&v), total(&a));
}
```

### Answer

`for<'a>`

### Why

The borrow `&C` inside `total` has a lifetime that the caller cannot
name, so the bound must hold for every lifetime. The Reference: these
bounds "specify a bound that is true for all lifetimes". The program
prints `6 30`.

### Verified-output

```text
6 30
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L3-02-lifetimes-advanced-q02

```yaml
id: rust-L3-02-lifetimes-advanced-q02
skill: rust
level: L3
lesson: rust-L3-02-lifetimes-advanced
format: mcq
difficulty: 3
tags: [static-bound, owned-data]
source: https://doc.rust-lang.org/reference/trait-bounds.html#lifetime-bounds
last-verified: 2026-09-26
status: verified
```

### Stem

A reviewer objects that `fn register<T: Send + 'static>(job: T)` forces
every job to live until the program exits. What does `T: 'static`
actually require?

### Options

- A) `T` must be stored in a `static` item or leaked with `Box::leak`,
  so its memory is never released while the program runs
- B) `T` must be a reference with the `'static` lifetime, such as a
  string literal, and owned values like `String` are rejected
- C) `T` must not contain references shorter than `'static`; an owned
  `String` qualifies and can still be dropped at any time
- D) `T` must implement `Copy`, so the callee can keep its own copy of
  the value for as long as it wants without any borrowing

### Answer

C

### Why

The Reference: "`T: 'a` means that all lifetime parameters of `T`
outlive `'a`". An owned `String` has no lifetime parameters, so it
satisfies `'static`, and the callee may still drop it whenever it likes.
The bound only rules out types that borrow something shorter-lived.

### Why not

- A) The bound constrains borrowed data inside `T`, not how long the
  value itself exists.
- B) `&'static str` is one `'static` type among many; owned types
  qualify too.
- D) `Copy` is unrelated; `String` is not `Copy` and is `'static`.

## rust-L3-02-lifetimes-advanced-q03

```yaml
id: rust-L3-02-lifetimes-advanced-q03
skill: rust
level: L3
lesson: rust-L3-02-lifetimes-advanced
format: what-breaks
difficulty: 3
tags: [static-bound, e0597, borrowing]
source: https://doc.rust-lang.org/rust-by-example/scope/lifetime/static_lifetime.html
last-verified: 2026-09-26
status: verified
```

### Stem

`remember` boxes values for a debug log. What does rustc say about
`main`?

### Scenario

```rust
use std::fmt::Debug;

fn remember<T: Debug + 'static>(t: T) -> Box<dyn Debug> {
    Box::new(t)
}

fn main() {
    let owned = String::from("k");
    let b1 = remember(owned);
    let local = 5;
    let b2 = remember(&local);
    println!("{b1:?} {b2:?}");
}
```

### Options

- A) E0597 on `&local`: the argument requires `local` to be borrowed
  for `'static`, while the `String` call is accepted
- B) E0597 on `owned`: moving a `String` into a `'static` parameter
  needs the `String` to be a literal known at compile time
- C) It compiles and prints `"k" 5`, because `local` is declared in
  `main` and so is valid for the whole run of the program
- D) E0373 on both calls: `remember` must be given `move` closures when
  its type parameter is bounded by `'static`

### Answer

A

### Why

Rust by Example: "any owned data always passes a `'static` lifetime
bound, but a reference to that owned data generally does not". `&local`
has the lifetime of `main`'s stack frame, which is not `'static` even
though `main` runs until the end — locals are dropped when `main`
returns.

### Why not

- B) `String` owns its data; it satisfies `'static` wherever it came
  from.
- C) A local in `main` still has a scope that ends; only `static` items
  and leaked data borrow for `'static`.
- D) No closures are involved; E0373 is about closures that may outlive
  borrowed captures.

### Verified-output

```text
error[E0597]: `local` does not live long enough
  --> rust-L3-02-lifetimes-advanced-q03.rs:11:23
   |
10 |     let local = 5;
   |         ----- binding `local` declared here
11 |     let b2 = remember(&local);
   |              ---------^^^^^^-
   |              |        |
   |              |        borrowed value does not live long enough
   |              argument requires that `local` is borrowed for `'static`
12 |     println!("{b1:?} {b2:?}");
13 | }
   | - `local` dropped here while still borrowed
   |
note: requirement that the value outlives `'static` introduced here
  --> rust-L3-02-lifetimes-advanced-q03.rs:3:24
   |
 3 | fn remember<T: Debug + 'static>(t: T) -> Box<dyn Debug> {
   |                        ^^^^^^^

error: aborting due to 1 previous error

For more information about this error, try `rustc --explain E0597`.
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L3-02-lifetimes-advanced-q04

```yaml
id: rust-L3-02-lifetimes-advanced-q04
skill: rust
level: L3
lesson: rust-L3-02-lifetimes-advanced
format: debug-snippet
difficulty: 4
tags: [mutable-references, reborrow, self-lifetime]
source: https://doc.rust-lang.org/nomicon/lifetimes.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

rustc says "method was supposed to return data with lifetime `'a` but
it is returning data with lifetime `'1`". Which change compiles and keeps
returning `&'a [u8]`?

### Code

```rust
struct Cursor<'a> {
    buf: &'a mut Vec<u8>,
}

impl<'a> Cursor<'a> {
    fn peek(&self) -> &'a [u8] {
        &self.buf[..]
    }
}

fn main() {
    let mut v = vec![1, 2, 3];
    let c = Cursor { buf: &mut v };
    println!("{:?}", c.peek());
}
```

### Options

- A) Clone the vector inside `peek` and return a slice of the clone,
  so that no borrow of the `&mut` field leaves the method
- B) Change `buf` to `&'a Vec<u8>` and keep `&self`, because a shared
  field reference can be copied out of the struct as it is
- C) Add `where Self: 'a` to `peek`, which tells the compiler that the
  cursor itself outlives the vector borrow held in its field
- D) Return `self.buf.as_slice()` instead of indexing, because the
  method call reborrows the field with its full lifetime

### Answer

B

### Why

Through `&self` you can only reach `&mut Vec` as a reborrow no longer
than `&self`; handing out a longer `&'a` would alias a live `&mut`. A
shared `&'a Vec<u8>` is `Copy`, so copying it out of the struct keeps
the full `'a`. If `buf` must stay `&mut`, consume the cursor instead:
`fn into_slice(self) -> &'a [u8]`.

### Why not

- A) The clone is a local of `peek`; rustc rejects it with E0515,
  "cannot return value referencing local variable".
- C) `Self: 'a` is already implied and says nothing about reborrows
  through `&self`.
- D) `as_slice` goes through the same `&self` reborrow and fails the
  same way.

### Verified-output

```text
error: lifetime may not live long enough
 --> rust-L3-02-lifetimes-advanced-q04.rs:7:9
  |
5 | impl<'a> Cursor<'a> {
  |      -- lifetime `'a` defined here
6 |     fn peek(&self) -> &'a [u8] {
  |             - let's call the lifetime of this reference `'1`
7 |         &self.buf[..]
  |         ^^^^^^^^^^^^^ method was supposed to return data with lifetime `'a` but it is returning data with lifetime `'1`

error: aborting due to 1 previous error
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L3-02-lifetimes-advanced-q05

```yaml
id: rust-L3-02-lifetimes-advanced-q05
skill: rust
level: L3
lesson: rust-L3-02-lifetimes-advanced
format: debug-snippet
difficulty: 4
tags: [closures, hrtb, return-lifetime]
source: https://doc.rust-lang.org/reference/types/closure.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

This closure fails with "lifetime may not live long enough". Which
change makes it compile?

### Code

```rust
fn main() {
    let first = |v: &Vec<u32>| &v[0];
    let data = vec![7, 8];
    println!("{}", first(&data));
}
```

### Options

- A) Add a return type, `|v: &Vec<u32>| -> &u32 { &v[0] }`, so the
  elision rules tie the output to the input reference
- B) Pass the closure through `fn annotate<F: Fn(&Vec<u32>) -> &u32>(f:
  F) -> F { f }`, so its signature comes from a higher-ranked bound
- C) Add `move` to the closure, so that it takes ownership of the
  vector and can return a reference into its own storage
- D) Annotate the parameter as `v: &'static Vec<u32>`, because the
  parameters of a closure cannot carry any lifetime other than `'static`

### Answer

B

### Why

Elision rules apply to `fn` signatures, not closures: rustc infers two
separate lifetimes (`'1` for the argument, `'2` for the result) and
cannot relate them. A `Fn(&Vec<u32>) -> &u32` bound is sugar for
`for<'a> Fn(&'a Vec<u32>) -> &'a u32`, so passing the closure through
that bound gives it the linked signature. The program then prints `7`.

### Why not

- A) The written return type also gets its own inferred lifetime; rustc
  1.98 reports the same error.
- C) `move` affects captures; `v` is a parameter, not a capture.
- D) `&data` is not `'static`, so the call would fail instead.

### Verified-output

```text
error: lifetime may not live long enough
 --> rust-L3-02-lifetimes-advanced-q05.rs:2:32
  |
2 |     let first = |v: &Vec<u32>| &v[0];
  |                     -        - ^^^^^ returning this value requires that `'1` must outlive `'2`
  |                     |        |
  |                     |        return type of closure is &'2 u32
  |                     let's call the lifetime of this reference `'1`

error: aborting due to 1 previous error
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L3-02-lifetimes-advanced-q06

```yaml
id: rust-L3-02-lifetimes-advanced-q06
skill: rust
level: L3
lesson: rust-L3-02-lifetimes-advanced
format: fill-blank
difficulty: 3
tags: [outlives-bounds, lifetime-subtyping]
source: https://doc.rust-lang.org/reference/trait-bounds.html#lifetime-bounds
last-verified: 2026-09-26
status: verified
```

### Stem

`pick` returns its first argument under the second argument's lifetime.
Fill the where clause so it compiles.

### Code

```rust
fn pick<'a, 'b>(x: &'a str, _y: &'b str) -> &'b str
where
    ____,
{
    x
}

fn main() {
    let a = String::from("long");
    let b = String::from("b");
    println!("{}", pick(&a, &b));
}
```

### Answer

`'a: 'b`

### Why

"`'a: 'b` means that `'a` lasts at least as long as `'b`, so a reference
`&'a ()` is valid whenever `&'b ()` is valid." With the bound, `&'a str`
is a subtype of `&'b str` and can be returned as one. Without it, rustc
suggests exactly this bound. The program prints `long`.

### Verified-output

```text
long
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L3-02-lifetimes-advanced-q07

```yaml
id: rust-L3-02-lifetimes-advanced-q07
skill: rust
level: L3
lesson: rust-L3-02-lifetimes-advanced
format: mcq
difficulty: 4
tags: [default-object-lifetime, trait-objects]
source: https://doc.rust-lang.org/reference/lifetime-elision.html#default-trait-object-lifetimes
last-verified: 2026-09-26
status: verified
```

### Stem

A function takes `sink: &'r dyn Log`, and `Log` declares no lifetime
bounds. What object lifetime does the compiler fill in?

### Options

- A) `&'r (dyn Log + 'static)`, because every trait object without a
  written bound defaults to the `'static` lifetime
- B) `&'r (dyn Log + 'r)`, because the reference type requires its
  pointee to outlive `'r` and the default takes that bound
- C) A fresh anonymous lifetime `'_` for the object, chosen by the
  caller independently of `'r` at every call site
- D) No default applies here, and rustc reports an error until the
  object lifetime is written out as part of the parameter type

### Answer

B

### Why

The default object lifetime comes from the containing type first. The
Reference gives the example `type T3<'a> = &'a dyn Foo;` equals
`&'a (dyn Foo + 'a)`, "because `&'a T` requires `T: 'a`". So a borrowed
trait object may itself borrow data for `'r`; a boxed one defaults to
`'static`.

### Why not

- A) `'static` is the default for `Box<dyn Trait>`, where `Box` puts no
  bound on its contents.
- C) `'_` follows ordinary elision only when written explicitly.
- D) An error arises only when the containing type has several bounds,
  as in the Reference's `TwoBounds` example.

## rust-L3-02-lifetimes-advanced-q08

```yaml
id: rust-L3-02-lifetimes-advanced-q08
skill: rust
level: L3
lesson: rust-L3-02-lifetimes-advanced
format: mcq
difficulty: 3
tags: [implied-bounds, outlives-inference, structs]
source: https://doc.rust-lang.org/reference/trait-bounds.html#implied-bounds
last-verified: 2026-09-26
status: verified
```

### Stem

An old codebase writes `struct Ref<'a, T: 'a>(&'a T);`. A newcomer
deletes `T: 'a` and it still compiles. Why?

### Options

- A) Since edition 2024, generic parameters of a struct default to
  `'static`, which satisfies any lifetime bound it could need
- B) The bound was never needed, because a reference field can outlive
  its pointee as long as the struct is never read after that
- C) The compiler moves the check to every use site, and each function
  that builds a `Ref` has to restate `T: 'a` in its own signature
- D) The compiler infers `T: 'a` from the field `&'a T`, since that
  field type is only well-formed when `T` outlives `'a`

### Answer

D

### Why

The Reference: "Lifetime bounds are also inferred for type definitions
and impl blocks for any type", with `field: &'a T` as the example. The
inference came from RFC 2093 (inferred outlives requirements), which
made explicit `T: 'a` on structs optional.

### Why not

- A) Type parameters have no `'static` default in any edition.
- B) A reference that outlives its pointee is exactly what the bound
  prevents; the bound still exists, just inferred.
- C) Functions do not restate it either: implied bounds are added for
  their parameter types too.

## rust-L3-02-lifetimes-advanced-q09

```yaml
id: rust-L3-02-lifetimes-advanced-q09
skill: rust
level: L3
lesson: rust-L3-02-lifetimes-advanced
format: predict-output
difficulty: 3
tags: [static-bound, drop, owned-data]
source: https://doc.rust-lang.org/rust-by-example/scope/lifetime/static_lifetime.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

`hold` requires `T: 'static`. What does this program print?

### Code

```rust
struct Noisy;

impl Drop for Noisy {
    fn drop(&mut self) {
        println!("dropped");
    }
}

fn hold<T: 'static>(_t: T) {
    println!("held");
}

fn main() {
    hold(Noisy);
    println!("after");
}
```

### Answer

```
held
dropped
after
```

### Why

`Noisy` owns no references, so it satisfies `'static`, and `hold` takes
it by value. The parameter is dropped when `hold` returns, before
`after` is printed. A `'static` bound says the value *may* be kept
forever, not that it *is*.

### Verified-output

```text
held
dropped
after
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L3-02-lifetimes-advanced-q10

```yaml
id: rust-L3-02-lifetimes-advanced-q10
skill: rust
level: L3
lesson: rust-L3-02-lifetimes-advanced
format: mcq
difficulty: 4
tags: [hrtb, fn-traits, elision]
source: https://doc.rust-lang.org/nomicon/hrtb.html
last-verified: 2026-09-26
status: verified
```

### Stem

In `fn call<F>(f: F) where F: Fn(&str) -> usize`, which lifetime does
the elided `&str` in the bound stand for?

### Options

- A) Every lifetime: the bound means `for<'a> Fn(&'a str) -> usize`, so
  `call` may pass `f` a borrow of its own local data
- B) One lifetime picked by the caller of `call`, as if `call` had an
  extra generic parameter `'a` listed on the function itself
- C) The `'static` lifetime, because a bound on a generic parameter
  cannot mention a lifetime that is shorter than the program
- D) The lifetime of `f` itself, so the `&str` argument has to live
  exactly as long as the closure value stored in `f`

### Answer

A

### Why

Elided lifetimes in `Fn` bounds desugar to a higher-ranked bound. The
Rustonomicon: "`for<'a>` can be read as “for all choices of `'a`”, and
basically produces an infinite list of trait bounds that F must
satisfy." That is what lets `call` pass a reference to a local that no
caller could name.

### Why not

- B) A caller-chosen `'a` would outlive `call`'s body, so `call` could
  not pass borrows of its own locals.
- C) Bounds may mention any lifetime; the elided one is not `'static`.
- D) The closure's own lifetime and its argument's lifetime are
  unrelated.

## rust-L3-02-lifetimes-advanced-q11

```yaml
id: rust-L3-02-lifetimes-advanced-q11
skill: rust
level: L3
lesson: rust-L3-02-lifetimes-advanced
format: what-breaks
difficulty: 4
tags: [hrtb, e0521, closures]
source: https://doc.rust-lang.org/reference/trait-bounds.html#higher-ranked-trait-bounds
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A helper walks lines and calls back for each one. A caller tries to
collect the lines it is given. What happens?

### Scenario

```rust
fn each_line<F: FnMut(&str)>(text: &str, mut f: F) {
    for line in text.lines() {
        f(line);
    }
}

fn main() {
    let mut seen: Vec<&str> = Vec::new();
    let text = String::from("a\nb");
    each_line(&text, |line| seen.push(line));
    println!("{seen:?}");
}
```

### Options

- A) It compiles and prints `["a", "b"]`, because `line` points into
  `text`, which outlives `seen` in `main` anyway
- B) It fails with E0499, because the closure borrows `seen` mutably
  while the later `println!` also tries to read it after the call
- C) It fails with E0521: `line` is only known to be valid inside the
  closure body, so pushing it into `seen` lets it escape
- D) It fails with E0382, because `each_line` takes `f` by value and
  `seen` is moved into the closure along with it

### Answer

C

### Why

`FnMut(&str)` means `for<'a> FnMut(&'a str)`: the closure must accept a
`&str` of *any* lifetime, including one shorter than `seen`. So `line`
cannot be stored in `seen`. The fix is on the helper side — tie the
lifetimes, `fn each_line<'t, F: FnMut(&'t str)>(text: &'t str, f: F)`.

### Why not

- A) Callers know where the strings come from, but the signature does
  not promise it, and the borrow checker goes by the signature.
- B) The closure's borrow of `seen` ends after `each_line` returns.
- D) The closure captures `seen` by mutable reference, not by move.

### Verified-output

```text
error[E0521]: borrowed data escapes outside of closure
  --> rust-L3-02-lifetimes-advanced-q11.rs:10:29
   |
 8 |     let mut seen: Vec<&str> = Vec::new();
   |         -------- `seen` declared here, outside of the closure body
 9 |     let text = String::from("a\nb");
10 |     each_line(&text, |line| seen.push(line));
   |                       ----  ^^^^^^^^^^^^^^^ `line` escapes the closure body here
   |                       |
   |                       `line` is a reference that is only valid in the closure body
   |
   = note: requirement occurs because of a mutable reference to `Vec<&str>`
   = note: mutable references are invariant over their type parameter
   = help: see <https://doc.rust-lang.org/nomicon/subtyping.html> for more information about variance

error: aborting due to 1 previous error

For more information about this error, try `rustc --explain E0521`.
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L3-02-lifetimes-advanced-q12

```yaml
id: rust-L3-02-lifetimes-advanced-q12
skill: rust
level: L3
lesson: rust-L3-02-lifetimes-advanced
format: mcq
difficulty: 3
tags: [box-leak, static-str, runtime-strings]
source: https://doc.rust-lang.org/std/boxed/struct.Box.html#method.leak
last-verified: 2026-09-26
status: verified
```

### Stem

A CLI builds a service name once at startup and must pass it to an API
that takes `&'static str`. Which expression produces that reference?

### Options

- A) `name.as_str()` after declaring `name` inside `main`, since
  `main`'s locals stay alive for as long as the whole program runs
- B) `name.as_str() as &'static str`, a cast that extends the borrow
  out to the longer lifetime that the called API asks for
- C) `&*name` after calling `std::mem::forget(&name)`, which stops the
  `String` from being dropped at the end of its enclosing scope
- D) `Box::leak(name.into_boxed_str())`, which gives up the allocation
  so the returned reference is valid until the process exits

### Answer

D

### Why

`Box::leak` consumes the box and returns `&'a mut T` for any `'a`
including `'static`; the memory is never freed, which is fine for a
value built once per process. `String::leak` (since 1.72) is a shorter
form of the same thing.

### Why not

- A) The borrow checker gives `main`'s locals an ordinary scope; they
  are dropped when `main` returns.
- B) `as` cannot extend a borrow; the borrow of `name` still ends with
  its scope, so rustc reports E0597.
- C) Forgetting a *reference* does nothing to the `String`, and the
  borrow of `name` is still scoped.
