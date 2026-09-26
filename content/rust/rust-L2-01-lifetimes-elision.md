---
lesson: rust-L2-01-lifetimes-elision
title: Lifetime annotations & elision
skill: rust
track: ownership-borrowing
level: L2
status: verified
version-pin: "Rust 1.98 (edition 2024)"
question-count: 12
updated: 2026-09-26
---

## rust-L2-01-lifetimes-elision-q01

```yaml
id: rust-L2-01-lifetimes-elision-q01
skill: rust
level: L2
lesson: rust-L2-01-lifetimes-elision
format: debug-snippet
difficulty: 2
tags: [lifetime-annotations, e0106, elision]
source: https://doc.rust-lang.org/book/ch10-03-lifetime-syntax.html
last-verified: 2026-09-26
status: verified
```

### Stem

rustc reports `error[E0106]: missing lifetime specifier`: "the signature
does not say whether it is borrowed from `x` or `y`". Which signature
fixes it?

### Code

```rust
fn longest(x: &str, y: &str) -> &str {
    if x.len() > y.len() { x } else { y }
}

fn main() {
    println!("{}", longest("ab", "c"));
}
```

### Options

- A) `fn longest(x: &'static str, y: &'static str) -> &str`, since
  literals are what the function is called with here
- B) `fn longest<'a>(x: &'a str, y: &'a str) -> &'a str`, tying the
  result to a region both inputs are valid for
- C) `fn longest<'a, 'b>(x: &'a str, y: &'b str) -> &'a str`, giving
  each input its own lifetime and the result the first
- D) `fn longest(x: &str, y: &str) -> String`, which is the only way a
  function can return data borrowed from its inputs

### Answer

B

### Why

With two reference inputs, elision cannot pick an output lifetime, so
you must say how the result relates to the inputs. One shared `'a`
states that the returned slice is valid for a region where both
arguments are valid — exactly what a body returning either `x` or `y`
needs, and rustc's own suggestion.

### Why not

- A) Still E0106 on rustc 1.98 — "the lifetime cannot be derived from
  the arguments" — and `'static` inputs would reject every non-literal
  caller anyway.
- C) The body can return `y`, whose lifetime `'b` is unrelated to
  `'a` — rustc rejects it with "lifetime may not live long enough".
- D) Returning an owned `String` compiles, but it copies instead of
  borrowing; it is not the only way, as B shows.

## rust-L2-01-lifetimes-elision-q02

```yaml
id: rust-L2-01-lifetimes-elision-q02
skill: rust
level: L2
lesson: rust-L2-01-lifetimes-elision
format: debug-snippet
difficulty: 3
tags: [e0597, lifetime-annotations, scopes]
source: https://doc.rust-lang.org/book/ch10-03-lifetime-syntax.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

`result` ends up pointing at `string1` (the longer one), yet rustc
reports ``error[E0597]: `string2` does not live long enough``. Why?

### Code

```rust
fn longest<'a>(x: &'a str, y: &'a str) -> &'a str {
    if x.len() > y.len() { x } else { y }
}

fn main() {
    let string1 = String::from("long string is long");
    let result;
    {
        let string2 = String::from("xyz");
        result = longest(string1.as_str(), string2.as_str());
    }
    println!("{result}");
}
```

### Options

- A) The borrow checker runs the function at compile time, sees that
  `y` is returned for these inputs, and rejects the call
- B) `as_str()` creates a temporary copy of `string2` that is dropped
  at the end of line 10, before `result` is ever used
- C) `result` is declared without a type, so the compiler assigns it
  the lifetime of the innermost value that it could hold
- D) The signature says the result may borrow from either argument, so
  it is limited to the shorter-lived `string2`'s scope

### Answer

D

### Why

Borrow checking uses the signature, not the runtime values: `'a` is the
overlap of both arguments' lifetimes, which ends when `string2` drops at
the inner `}`. Using `result` after that point would be using a
reference that may point at freed memory, so the call is rejected.

### Why not

- A) The checker never evaluates code; it would reject this even if
  `longest` always returned `x`.
- B) `as_str()` borrows `string2`'s buffer; there is no copy, and the
  problem is `string2` itself going out of scope.
- C) `result`'s type is inferred as `&str`; its lifetime comes from the
  signature's `'a`, not from its declaration.

## rust-L2-01-lifetimes-elision-q03

```yaml
id: rust-L2-01-lifetimes-elision-q03
skill: rust
level: L2
lesson: rust-L2-01-lifetimes-elision
format: mcq
difficulty: 2
tags: [lifetime-annotations, semantics]
source: https://doc.rust-lang.org/book/ch10-03-lifetime-syntax.html
last-verified: 2026-09-26
status: verified
```

### Stem

A teammate says `'a` in `fn longest<'a>(x: &'a str, y: &'a str) ->
&'a str` "makes `x` and `y` live longer". What does the annotation
actually express?

### Options

- A) A constraint the caller must satisfy: the result stays valid only
  within the smaller of the two arguments' lifetimes
- B) A request to extend both arguments' storage until the returned
  reference is dropped, the way reference counting would
- C) A hint to the optimizer that `x` and `y` point into the same
  allocation, which lets it skip bounds checks on them
- D) A runtime tag attached to each reference, which is checked on use
  and triggers a panic if the target has been freed

### Answer

A

### Why

Lifetime annotations describe relationships between references; they
never change how long anything lives. The Book: the returned reference's
lifetime is "the same as the smaller of the lifetimes of the values
referred to by the function arguments", and the compiler checks callers
against that.

### Why not

- B) Nothing is kept alive by a lifetime; extending storage is what
  `Rc`/`Arc` do at runtime.
- C) Lifetimes carry no aliasing or bounds-check information; `x` and
  `y` may be unrelated buffers.
- D) Lifetimes are erased after borrow checking; there is no runtime
  check.

## rust-L2-01-lifetimes-elision-q04

```yaml
id: rust-L2-01-lifetimes-elision-q04
skill: rust
level: L2
lesson: rust-L2-01-lifetimes-elision
format: mcq
difficulty: 2
tags: [elision-rules]
source: https://doc.rust-lang.org/reference/lifetime-elision.html
last-verified: 2026-09-26
status: verified
```

### Stem

Why does `fn first_word(s: &str) -> &str` compile with no lifetime
annotations, while `fn pick(a: &str, b: &str) -> &str` does not?

### Options

- A) Functions with one argument are inlined by the compiler, and inlined
  functions do not need lifetimes to be checked
- B) `first_word` returns a subslice, and subslices are copied into
  fresh storage that the caller then owns outright
- C) With exactly one input lifetime, elision assigns it to the output;
  with two inputs there is no rule to pick one
- D) Elision gives every output the `'static` lifetime, which only works
  when there is a single argument to borrow from

### Answer

C

### Why

Elision rules: each elided input gets its own lifetime; if there is
exactly one input lifetime, it is assigned to all elided outputs; for
methods, `&self`'s lifetime is used. `pick` has two input lifetimes and
no `self`, so the output cannot be elided.

### Why not

- A) Inlining is an optimization after type checking; it has no effect
  on lifetime rules.
- B) Subslices borrow the original data; nothing is copied.
- D) Elided outputs get an input's lifetime, not `'static`.

## rust-L2-01-lifetimes-elision-q05

```yaml
id: rust-L2-01-lifetimes-elision-q05
skill: rust
level: L2
lesson: rust-L2-01-lifetimes-elision
format: debug-snippet
difficulty: 3
tags: [elision-rules, methods, self-lifetime]
source: https://doc.rust-lang.org/reference/lifetime-elision.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

rustc reports `lifetime may not live long enough`: "method was supposed
to return data with lifetime `'1` but it is returning data with lifetime
`'i`". Why does the method body not match its signature?

### Code

```rust
struct Parser {
    name: String,
}

impl Parser {
    fn first<'i>(&self, input: &'i str) -> &str {
        &input[..1]
    }
}

fn main() {
    let p = Parser { name: String::from("p") };
    println!("{} {}", p.name, p.first("xyz"));
}
```

### Options

- A) String slicing with `[..1]` returns an owned `String`, and an owned
  value cannot be returned where the signature says `&str`
- B) The elided output takes `&self`'s lifetime, but the body returns
  data from `input`; writing `-> &'i str` fixes it
- C) Methods cannot declare their own lifetime parameters, so `'i` is
  ignored and `input` is treated as a temporary value
- D) `input` is a string literal at the call site, and literals cannot
  be sliced inside methods that also borrow `self`

### Answer

B

### Why

For methods, elision gives every elided output the lifetime of `&self`
(rule 3), so the signature promises a borrow from the `Parser`. The body
actually returns a slice of `input`, which has lifetime `'i`. Declaring
the return type `&'i str` states the real relationship, as rustc's help
suggests.

### Why not

- A) `&input[..1]` is a `&str` borrowed from `input`; nothing is
  allocated.
- C) Methods may declare lifetime parameters, as `first<'i>` does; it is
  the *output* that was elided.
- D) `&'static str` literals coerce to any shorter lifetime and can be
  sliced anywhere.

## rust-L2-01-lifetimes-elision-q06

```yaml
id: rust-L2-01-lifetimes-elision-q06
skill: rust
level: L2
lesson: rust-L2-01-lifetimes-elision
format: predict-output
difficulty: 2
tags: [struct-lifetimes, str-split]
source: https://doc.rust-lang.org/book/ch10-03-lifetime-syntax.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```rust
struct Excerpt<'a> {
    part: &'a str,
}

impl<'a> Excerpt<'a> {
    fn level(&self) -> usize {
        self.part.len()
    }
}

fn main() {
    let novel = String::from("Call me Ishmael. Some years ago...");
    let first = novel.split(".").next().unwrap();
    let e = Excerpt { part: first };
    println!("{} {}", e.part, e.level());
}
```

### Answer

`Call me Ishmael 15`

### Why

`split(".")` yields slices of `novel` without the separator; the first
is `Call me Ishmael` (15 bytes). `Excerpt<'a>` stores that borrowed
slice, and the annotation guarantees the struct cannot outlive `novel`,
which it does not here.

## rust-L2-01-lifetimes-elision-q07

```yaml
id: rust-L2-01-lifetimes-elision-q07
skill: rust
level: L2
lesson: rust-L2-01-lifetimes-elision
format: fill-blank
difficulty: 2
tags: [struct-lifetimes, e0106]
source: https://doc.rust-lang.org/book/ch10-03-lifetime-syntax.html
last-verified: 2026-09-26
status: verified
```

### Stem

`struct User { name: &str }` fails with E0106. Fill the blank with the
generic parameter list that makes this declaration compile.

### Code

```rust
struct User____ {
    name: &'a str,
}
```

### Answer

`<'a>`

### Why

A struct that holds a reference must declare a lifetime parameter and
use it on the field; there is no elision inside type definitions. The
annotation means a `User` cannot outlive the string its `name` borrows
from.

## rust-L2-01-lifetimes-elision-q08

```yaml
id: rust-L2-01-lifetimes-elision-q08
skill: rust
level: L2
lesson: rust-L2-01-lifetimes-elision
format: what-breaks
difficulty: 3
tags: [e0621, lifetime-annotations, refactoring]
source: https://doc.rust-lang.org/error_codes/E0621.html
last-verified: 2026-09-26
status: verified
```

### Stem

A PR "simplifies" a signature by removing one annotation. The body is
unchanged. What happens?

### Scenario

```rust
// before
fn longest<'a>(x: &'a str, y: &'a str) -> &'a str {
    if x.len() > y.len() { x } else { y }
}
// after
fn longest<'a>(x: &'a str, y: &str) -> &'a str {
    if x.len() > y.len() { x } else { y }
}
```

### Options

- A) Compilation fails with E0621 "explicit lifetime required in the
  type of `y`", because the body can return `y`
- B) It compiles, and callers now get a result tied only to `x`, so
  some previously rejected call sites start compiling
- C) It compiles, but returning `y` becomes a runtime panic whenever
  `y` has been freed by the caller before the result is used
- D) Compilation fails with E0106 "missing lifetime specifier", since a
  signature must annotate every reference once it annotates one

### Answer

A

### Why

The signature now promises the result lives for `'a`, but `y` has an
unrelated anonymous lifetime and the body may return it. The checker
compares the body's data flow with the signature and reports E0621;
the fix is either to give `y` the `'a` lifetime or to stop returning it.

### Why not

- B) The signature would be unsound for this body, so it is never
  accepted; loosened call sites are only possible if the body returns
  `x` alone.
- C) Lifetimes are compile-time only; there is no runtime freed-check.
- D) Mixing annotated and elided inputs is allowed — the output is
  annotated, so no E0106 arises.

## rust-L2-01-lifetimes-elision-q09

```yaml
id: rust-L2-01-lifetimes-elision-q09
skill: rust
level: L2
lesson: rust-L2-01-lifetimes-elision
format: mcq
difficulty: 3
tags: [static-lifetime, trait-bounds]
source: https://doc.rust-lang.org/rust-by-example/scope/lifetime/static_lifetime.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

`std::thread::spawn` requires its closure to be `'static`. Can a
closure that owns a freshly built `String` (moved in with `move`)
satisfy `F: 'static`?

### Options

- A) No, because `'static` means the value must be stored in the binary
  for the program's whole run, like a string literal
- B) No, because `'static` values have to be leaked with `Box::leak`
  before any thread is allowed to take ownership of them
- C) Yes, but only if the `String` is also wrapped in an `Arc`, since
  `'static` means shared ownership across threads
- D) Yes, because `T: 'static` means the type holds no non-`'static`
  borrows, and owned data like `String` meets that

### Answer

D

### Why

As a bound, `T: 'static` means the type contains no references that
could expire; the value itself may be dropped at any time. Owned data
always passes, which is why `move` closures that own their captures are
accepted by `thread::spawn`, while a closure borrowing a local is not.

### Why not

- A) That describes the reference type `&'static T` (e.g. literals), not
  the `T: 'static` bound.
- B) Leaking produces a `&'static` reference; it is unnecessary for
  owned values.
- C) `Arc` is for sharing between threads; a single owner moving a
  `String` in needs no `Arc`.

## rust-L2-01-lifetimes-elision-q10

```yaml
id: rust-L2-01-lifetimes-elision-q10
skill: rust
level: L2
lesson: rust-L2-01-lifetimes-elision
format: predict-output
difficulty: 2
tags: [e0597, dangling-reference]
source: https://doc.rust-lang.org/book/ch10-03-lifetime-syntax.html
last-verified: 2026-09-26
status: verified
```

### Stem

What happens when this program is compiled?

### Code

```rust
fn main() {
    let r;
    {
        let x = 5;
        r = &x;
    }
    println!("{r}");
}
```

### Options

- A) It compiles and prints `5`, because `x` is an integer and the
  reference silently copies it into `r` at assignment
- B) It compiles and prints an unspecified value, because the stack
  slot of `x` may be reused after the inner block ends
- C) It fails with E0597 "`x` does not live long enough", because `r`
  is used after `x` is dropped at the inner `}`
- D) It fails with E0381 "used binding `r` isn't initialized", because
  the assignment inside the block does not count outside it

### Answer

C

### Why

`r` borrows `x`, but `x` is dropped at the end of the inner block while
`r` is still used in `println!`. The borrow checker compares the
borrow's required region with `x`'s scope and rejects the dangling
reference at compile time.

### Why not

- A) `&x` is a reference, not a copy — `Copy` applies to `x`, not to a
  borrow of it.
- B) That is the C/C++ dangling-pointer outcome; safe Rust rejects the
  program instead.
- D) `r` is definitely assigned on the only path; initialization is
  tracked across blocks.

## rust-L2-01-lifetimes-elision-q11

```yaml
id: rust-L2-01-lifetimes-elision-q11
skill: rust
level: L2
lesson: rust-L2-01-lifetimes-elision
format: debug-snippet
difficulty: 3
tags: [impl-trait, edition-2024, precise-capturing]
source: https://doc.rust-lang.org/edition-guide/rust-2024/rpit-lifetime-capture.html
last-verified: 2026-09-26
status: verified
trap: true
min-version: "Rust 1.85 (edition 2024)"
```

### Stem

This compiled under edition 2021. After switching the crate to edition
2024 it fails with E0502 on `v.push(4)`. What changed, and what restores
the old behavior?

### Code

```rust
fn indices(v: &Vec<i32>) -> impl Iterator<Item = usize> {
    0..v.len()
}

fn main() {
    let mut v = vec![1, 2, 3];
    let it = indices(&v);
    v.push(4);
    println!("{}", it.count());
}
```

### Options

- A) In 2024, return-position `impl Trait` captures all in-scope
  lifetimes, so `it` borrows `v`; `+ use<>` opts out
- B) In 2024, `Vec::push` needs an exclusive lock on the vector, so
  `it` must be collected into a new `Vec` before pushing
- C) In 2024, `0..v.len()` borrows `v` for the whole range, so it
  must be `0..v.clone().len()` to avoid holding the borrow
- D) In 2024, iterators are lazy by default, so `it.count()` must be
  called before `push` for the borrow checker to accept it

### Answer

A

### Why

Edition 2024 changed RPIT capture rules: with no `use<..>` bound, the
hidden type captures every in-scope generic parameter, including the
anonymous lifetime of `v`. `it` is therefore treated as borrowing `v`
until its last use. `impl Iterator<Item = usize> + use<>` (precise
capturing, stable since 1.82) captures nothing, restoring the 2021
behavior; rustc's help suggests exactly that.

### Why not

- B) `push` needs `&mut v` in every edition; the question is why `it`
  still holds a shared borrow.
- C) The range holds two `usize`s; `v.len()` is evaluated immediately
  and the range never borrows `v`.
- D) Iterators have always been lazy; reordering avoids the error but
  does not explain the edition change.

## rust-L2-01-lifetimes-elision-q12

```yaml
id: rust-L2-01-lifetimes-elision-q12
skill: rust
level: L2
lesson: rust-L2-01-lifetimes-elision
format: mcq
difficulty: 2
tags: [static-lifetime, compiler-suggestions]
source: https://doc.rust-lang.org/book/ch10-03-lifetime-syntax.html
last-verified: 2026-09-26
status: verified
```

### Stem

A borrow error in a PR ends with rustc suggesting `&'static str`, and
the author applied it. What should the reviewer usually check first?

### Options

- A) Whether the crate enables the `static_lifetimes` feature, since
  `'static` on a parameter is a nightly-only extension
- B) Whether the code creates a dangling reference or mismatched
  lifetimes, since that is usually what the hint is masking
- C) Whether the value is `Copy`, since only `Copy` types can be
  borrowed for `'static` without the program leaking them
- D) Whether the function is `pub`, since private functions cannot
  have `'static` references in their signatures at all

### Answer

B

### Why

The Book warns that most error messages suggesting `'static` result from
trying to create a dangling reference or a mismatch of available
lifetimes, and "the solution is to fix those problems, not to specify
the `'static` lifetime". A `'static` bound silently rejects every
caller that passes a non-literal.

### Why not

- A) `'static` is stable, ordinary syntax; no feature flag exists.
- C) `Copy` has nothing to do with lifetimes; literals are `'static`
  because they live in the binary.
- D) Visibility and lifetimes are unrelated.
