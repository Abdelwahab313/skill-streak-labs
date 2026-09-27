---
lesson: rust-L1-03-references-borrowing
title: References & borrowing
skill: rust
track: ownership-borrowing
level: L1
status: verified
version-pin: "Rust 1.98 (edition 2024)"
question-count: 12
updated: 2026-09-26
---

## rust-L1-03-references-borrowing-q01

```yaml
id: rust-L1-03-references-borrowing-q01
skill: rust
level: L1
lesson: rust-L1-03-references-borrowing
format: debug-snippet
difficulty: 1
tags: [mutable-borrow, e0499, aliasing]
source: https://doc.rust-lang.org/book/ch04-02-references-and-borrowing.html
last-verified: 2026-09-26
status: verified
```

### Stem

rustc rejects this with `error[E0499]: cannot borrow `s` as mutable more
than once at a time`. Which rule does it enforce?

### Code

```rust
fn main() {
    let mut s = String::from("hello");
    let r1 = &mut s;
    let r2 = &mut s;
    println!("{r1}, {r2}");
}
```

### Options

- A) While a mutable reference is live, no other reference to the same
  value may exist — so no two writers can alias
- B) A `String` may be borrowed only once in total, so any second
  reference of either kind to `s` is rejected
- C) Mutable references must be created inside their own block, and two
  in the same block are rejected regardless of use
- D) `println!` needs ownership of its arguments, so it cannot accept
  two references to the same underlying value

### Answer

A

### Why

At any given time you can have either one mutable reference or any
number of shared ones. `r1` is still used on line 5, so it is live when
`r2` is created; two live `&mut` to the same data is exactly the
aliasing that enables data races, and Rust rejects it at compile time.

### Why not

- B) Any number of `&s` shared borrows may coexist; the limit applies
  only when one of them is `&mut`.
- C) Blocks are not required; if `r1` were last used before `r2` was
  created, the same block would compile (non-lexical lifetimes).
- D) `println!` takes its arguments by reference; it never needs
  ownership.

## rust-L1-03-references-borrowing-q02

```yaml
id: rust-L1-03-references-borrowing-q02
skill: rust
level: L1
lesson: rust-L1-03-references-borrowing
format: debug-snippet
difficulty: 2
tags: [e0502, vec, reallocation]
source: https://doc.rust-lang.org/book/ch08-01-vectors.html
last-verified: 2026-09-26
status: verified
```

### Stem

`first` only reads element 0 and `push` only touches the end of the
vector, yet rustc reports `error[E0502]: cannot borrow `v` as mutable
because it is also borrowed as immutable`. Why is the rule protecting
real memory here?

### Code

```rust
fn main() {
    let mut v = vec![1, 2, 3];
    let first = &v[0];
    v.push(4);
    println!("first = {first}");
}
```

### Options

- A) `push` sorts the vector after inserting, so element 0 could
  change value while `first` still points at it
- B) `push` takes `self` by value, so `v` is moved into the call and no
  longer exists when `first` is printed
- C) `push` may reallocate the buffer and move every element, leaving
  `first` pointing at freed memory
- D) Indexing with `&v[0]` locks the vector for the rest of `main`,
  like a mutex guard that is held until scope end

### Answer

C

### Why

Vector elements are stored contiguously; when capacity runs out, `push`
allocates a larger buffer, copies the elements over and frees the old
one. A reference taken before that would dangle, so the borrow checker
forbids mutating `v` while `first` is still used on line 5.

### Why not

- A) `push` appends; it never reorders elements.
- B) `push` takes `&mut self`, a mutable borrow — that is precisely why
  the error says "borrow as mutable", not "use of moved value".
- D) The shared borrow ends at `first`'s last use, not at scope end;
  printing before the push would compile.

## rust-L1-03-references-borrowing-q03

```yaml
id: rust-L1-03-references-borrowing-q03
skill: rust
level: L1
lesson: rust-L1-03-references-borrowing
format: predict-output
difficulty: 2
tags: [nll, borrow-scope]
source: https://doc.rust-lang.org/book/ch04-02-references-and-borrowing.html
last-verified: 2026-09-26
status: verified
```

### Stem

Does this compile? If so, what does it print?

### Code

```rust
fn main() {
    let mut s = String::from("hello");
    let r1 = &s;
    let r2 = &s;
    println!("{r1} and {r2}");
    let r3 = &mut s;
    r3.push_str("!");
    println!("{r3}");
}
```

### Answer

It compiles and prints:

```
hello and hello
hello!
```

### Why

A reference's scope runs from where it is created to its *last use*,
not to the end of the block. `r1` and `r2` are last used in the first
`println!`, so by the time `r3` is created no shared borrow is live and
the mutable borrow is allowed.

## rust-L1-03-references-borrowing-q04

```yaml
id: rust-L1-03-references-borrowing-q04
skill: rust
level: L1
lesson: rust-L1-03-references-borrowing
format: debug-snippet
difficulty: 2
tags: [dangling-reference, e0106, return-owned]
source: https://doc.rust-lang.org/book/ch04-02-references-and-borrowing.html
last-verified: 2026-09-26
status: verified
```

### Stem

rustc reports `error[E0106]: missing lifetime specifier` on the return
type. What is the right fix?

### Code

```rust
fn dangle() -> &String {
    let s = String::from("hello");
    &s
}

fn main() {
    let r = dangle();
}
```

### Options

- A) Add `'static`: `fn dangle() -> &'static String`, which tells the
  compiler that the string lives long enough
- B) Return the owned value: `fn dangle() -> String` and end the body
  with `s`, moving it out to the caller
- C) Declare `let s` as `static s` inside the function, so that a
  reference to it may escape the call
- D) Return `&mut s` instead of `&s`, since a mutable borrow transfers
  the value along with the reference

### Answer

B

### Why

`s` is dropped when `dangle` returns, so any reference to it would
dangle; there is no value for the returned reference to borrow from.
Returning `String` moves ownership out and nothing is freed — the Book's
`no_dangle`, and rustc's "more likely" suggestion.

### Why not

- A) The annotation compiles only if the body really returns something
  `'static`; `&s` to a local still fails, now with E0515 "cannot return
  reference to local variable `s`".
- C) `static` items cannot be declared with `let`, and a `static String`
  would need a const initializer — this is the C "return pointer to a
  static buffer" habit.
- D) A mutable borrow is still a borrow of the same dying local; it
  transfers nothing.

## rust-L1-03-references-borrowing-q05

```yaml
id: rust-L1-03-references-borrowing-q05
skill: rust
level: L1
lesson: rust-L1-03-references-borrowing
format: fill-blank
difficulty: 1
tags: [mutable-reference, function-parameters]
source: https://doc.rust-lang.org/book/ch04-02-references-and-borrowing.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so the program prints `hello, world` and `s` stays owned
by `main`.

### Code

```rust
fn change(some_string: ____) {
    some_string.push_str(", world");
}

fn main() {
    let mut s = String::from("hello");
    change(&mut s);
    println!("{s}");
}
```

### Answer

`&mut String`

### Why

`push_str` needs to modify the string, and the caller passes `&mut s`,
so the parameter must be a mutable reference. The signature documents
that `change` mutates what it borrows, while ownership stays in `main`.

## rust-L1-03-references-borrowing-q06

```yaml
id: rust-L1-03-references-borrowing-q06
skill: rust
level: L1
lesson: rust-L1-03-references-borrowing
format: mcq
difficulty: 1
tags: [borrowing-rules, shared-reference]
source: https://doc.rust-lang.org/book/ch04-02-references-and-borrowing.html
last-verified: 2026-09-26
status: verified
```

### Stem

A reviewer asks you to state the borrowing rule the compiler enforces
for any one value at any one moment. What do you say?

### Options

- A) Any number of `&mut` references may coexist as long as each one
  is created inside a separate function
- B) Exactly one reference of any kind is allowed, shared or mutable,
  and it must end before another begins
- C) Any number of references may coexist, provided that at most one
  of them is actually used to write
- D) Either one mutable reference or any number of shared references,
  and every reference must stay valid

### Answer

D

### Why

The Book's two-line recap: at any given time, either one mutable
reference or any number of immutable references; references must always
be valid. The first rule prevents data races and iterator invalidation;
the second prevents dangling pointers.

### Why not

- A) Function boundaries do not relax the rule; the checker tracks
  borrows across calls through signatures.
- B) Shared references are unlimited — reading through many `&T` at
  once is safe.
- C) That is a runtime-discipline model (like a single-writer
  convention); Rust forbids even *holding* a `&T` while a `&mut T` is
  live.

## rust-L1-03-references-borrowing-q07

```yaml
id: rust-L1-03-references-borrowing-q07
skill: rust
level: L1
lesson: rust-L1-03-references-borrowing
format: predict-output
difficulty: 1
tags: [dereference, mutable-reference]
source: https://doc.rust-lang.org/book/ch04-02-references-and-borrowing.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```rust
fn main() {
    let mut x = 5;
    {
        let r = &mut x;
        *r += 10;
    }
    x += 1;
    println!("{x}");
}
```

### Answer

`16`

### Why

`*r += 10` writes through the mutable reference into `x` itself (5 →
15). The borrow ends with the block, so `x` can be used directly again
and becomes 16. A reference is an alias, not a copy.

## rust-L1-03-references-borrowing-q08

```yaml
id: rust-L1-03-references-borrowing-q08
skill: rust
level: L1
lesson: rust-L1-03-references-borrowing
format: debug-snippet
difficulty: 2
tags: [dereference, e0368]
source: https://doc.rust-lang.org/book/ch08-01-vectors.html
last-verified: 2026-09-26
status: verified
```

### Stem

This fails with `` error[E0368]: binary assignment operation `+=` cannot
be applied to type `&mut i32` ``. What is the fix?

### Code

```rust
fn bump(n: &mut i32) {
    n += 1;
}

fn main() {
    let mut x = 1;
    bump(&mut x);
    println!("{x}");
}
```

### Options

- A) Declare the parameter as `mut n: &mut i32` so that the reference
  itself becomes writable inside the body
- B) Write `n.add_assign(1);` because compound operators only work on
  owned values and need the method form
- C) Write `*n += 1;` to apply `+=` to the `i32` the reference points
  at, rather than to the reference
- D) Change the call to `bump(x)` so the function receives the integer
  and updates the caller's copy directly

### Answer

C

### Why

`n` has type `&mut i32`; `+=` is defined for `i32`, not for references
to it. Dereferencing with `*n` names the pointed-to integer, which is
what rustc's help suggests. Method calls auto-dereference; operators
like `+=` do not.

### Why not

- A) `mut n` would let you re-point `n` at another `i32`; the operator
  is still applied to the reference type.
- B) As written this fails with E0599 because `std::ops::AddAssign` is
  not in scope; and the premise is wrong — `+=` works on any `i32`
  place, including `*n`.
- D) `i32` is `Copy`, so the function would get its own copy and the
  caller's `x` would stay 1.

## rust-L1-03-references-borrowing-q09

```yaml
id: rust-L1-03-references-borrowing-q09
skill: rust
level: L1
lesson: rust-L1-03-references-borrowing
format: mcq
difficulty: 2
tags: [auto-deref, method-calls]
source: https://doc.rust-lang.org/book/ch05-03-method-syntax.html
last-verified: 2026-09-26
status: verified
```

### Stem

`r` is a `&String`, and `r.len()` compiles without writing `(*r).len()`
or using a `->` operator. What makes that work?

### Options

- A) Method calls use automatic referencing and dereferencing: Rust
  adds `&`, `&mut` or `*` to match the receiver
- B) `&String` implements every `String` method again as a separate
  copy that the standard library generates by macro
- C) The `.` operator always dereferences its left side, so every
  method call is really made on an owned value
- D) References are implicitly converted into owned clones whenever a
  method is called on them, and dropped afterward

### Answer

A

### Why

Because a method's receiver type (`&self`, `&mut self`, `self`) is
known, Rust inserts the needed `&`, `&mut` or `*` so the object matches
the signature — C's `->` is unnecessary. `len` takes `&self`, so `r` is
passed as is.

### Why not

- B) No duplicate impls exist; one `impl String` serves both via
  auto-deref.
- C) `.` adjusts in both directions (it can add `&`), and it never
  requires an owned value.
- D) No hidden cloning happens; auto-deref only adjusts the reference
  level.

## rust-L1-03-references-borrowing-q10

```yaml
id: rust-L1-03-references-borrowing-q10
skill: rust
level: L1
lesson: rust-L1-03-references-borrowing
format: mcq
difficulty: 1
tags: [e0596, mut-binding]
source: https://doc.rust-lang.org/book/ch04-02-references-and-borrowing.html
last-verified: 2026-09-26
status: verified
```

### Stem

`let s = String::new(); let r = &mut s;` fails with
`error[E0596]: cannot borrow `s` as mutable, as it is not declared as
mutable`. What is required?

### Options

- A) The type must be annotated, `let s: String = String::new();`,
  before the compiler can create any reference to it
- B) The binding must be declared `let mut s`, since a mutable borrow
  needs a binding that allows mutation
- C) The reference must be written `&s mut` instead of `&mut s`, with
  the keyword after the variable name
- D) `String::new()` must be replaced with `String::from("")`, because
  an empty string has no buffer to lend

### Answer

B

### Why

You can only borrow mutably from a place that is itself mutable; an
immutable binding promises its value never changes, and `&mut s` would
break that promise. rustc's help reads "consider changing this to be
mutable" and suggests `let mut s`.

### Why not

- A) The type is already inferred; annotations do not grant mutability.
- C) `&mut expr` is the only syntax for a mutable borrow.
- D) Borrowing does not depend on whether the `String` has allocated;
  an empty `String` is a valid value.

## rust-L1-03-references-borrowing-q11

```yaml
id: rust-L1-03-references-borrowing-q11
skill: rust
level: L1
lesson: rust-L1-03-references-borrowing
format: predict-output
difficulty: 2
tags: [slices, ranges]
source: https://doc.rust-lang.org/book/ch04-03-slices.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```rust
fn main() {
    let a = [1, 2, 3, 4, 5];
    let part = &a[1..3];
    println!("{:?} {}", part, part.len());
}
```

### Answer

`[2, 3] 2`

### Why

A range `start..end` includes `start` and excludes `end`, so `1..3`
selects indices 1 and 2. The slice `&[i32]` is a borrowed view — a
pointer plus a length of 2 — into `a`, not a copy.

## rust-L1-03-references-borrowing-q12

```yaml
id: rust-L1-03-references-borrowing-q12
skill: rust
level: L1
lesson: rust-L1-03-references-borrowing
format: mcq
difficulty: 2
tags: [nll, borrow-scope]
source: https://doc.rust-lang.org/book/ch04-02-references-and-borrowing.html
last-verified: 2026-09-26
status: verified
```

### Stem

In edition 2024 Rust, where does the borrow held by `let r = &v;` end
for the purposes of the borrow checker?

### Options

- A) At the closing brace of the block where `r` was declared, whether
  or not `r` is used again after that point
- B) At the end of the enclosing function, because references to locals
  live exactly as long as the stack frame
- C) At the next statement after the one that creates it, so a borrow
  can span only a single line of code
- D) At the last point where `r` is used, even if the block that
  declared `r` continues running after that

### Answer

D

### Why

Borrows are non-lexical: a reference's scope runs from its creation to
its last use. That is why `let r1 = &s; println!("{r1}"); let r3 = &mut
s;` compiles — the shared borrow is dead before the mutable one begins.

### Why not

- A) That was the pre-2018 lexical model; non-lexical lifetimes made
  borrows end at last use.
- B) The stack frame bounds how long a borrow *may* live, not how long
  it *does*.
- C) Borrows routinely span many statements while the reference keeps
  being used.
