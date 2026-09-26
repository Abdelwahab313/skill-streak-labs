---
lesson: rust-L4-05-variance-phantomdata
title: Variance & PhantomData
skill: rust
track: memory-unsafe-internals
level: L4
status: verified
version-pin: "Rust 1.98 (edition 2024)"
question-count: 12
updated: 2026-09-26
---

## rust-L4-05-variance-phantomdata-q01

```yaml
id: rust-L4-05-variance-phantomdata-q01
skill: rust
level: L4
lesson: rust-L4-05-variance-phantomdata
format: mcq
difficulty: 4
tags: [variance, references, mutable-references]
source: https://doc.rust-lang.org/reference/subtyping.html#variance
last-verified: 2026-09-26
status: verified
```

### Stem

What is the variance of `&'a mut T` in `'a` and in `T`?

### Options

- A) Covariant in both, the same as `&'a T`, because a mutable
  reference is only a shared reference that also allows writes
- B) Invariant in both, because a unique borrow must match its lifetime
  and its type exactly for the borrow checker to accept it
- C) Covariant in `'a` but invariant in `T`, because writing through it
  could store a shorter-lived value into the longer-lived place
- D) Contravariant in `T` and covariant in `'a`, because the reference
  consumes values of type `T` when a write is made through it

### Answer

C

### Why

The Reference's table: `&'a mut T` is "covariant" in `'a` and
"invariant" in `T`. Shrinking the borrow's own lifetime is harmless,
but if `&mut &'static str` could become `&mut &'a str`, a write could
put a short-lived `&str` where a `'static` one is expected.

### Why not

- A) That is the variance of `&'a T`, which permits no writes.
- B) The outer lifetime can shrink; only `T` is locked.
- D) Contravariance applies to function arguments, `fn(T)`, not to
  `&mut T`, which both reads and writes `T`.

## rust-L4-05-variance-phantomdata-q02

```yaml
id: rust-L4-05-variance-phantomdata-q02
skill: rust
level: L4
lesson: rust-L4-05-variance-phantomdata
format: what-breaks
difficulty: 4
tags: [invariance, e0597, mutable-references]
source: https://doc.rust-lang.org/nomicon/subtyping.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A generic helper assigns through `&mut T`. What does rustc do with
this program?

### Scenario

```rust
fn assign<T>(input: &mut T, val: T) {
    *input = val;
}

fn main() {
    let mut hello: &'static str = "hello";
    {
        let world = String::from("world");
        assign(&mut hello, &world);
    }
    println!("{hello}");
}
```

### Options

- A) E0597: `T` must be `&'static str` because `&mut T` is invariant,
  so `&world` would have to live for `'static`, and it does not
- B) It compiles and prints `world`, because `T` is inferred as a
  shorter `&'a str` that both the arguments can be coerced into
- C) It compiles and prints `hello`, because the assignment inside
  `assign` only changes a copy of the reference, not `hello` itself
- D) E0308: `&'static str` and `&str` are two distinct types, and the
  compiler never unifies a generic `T` across lifetimes like these

### Answer

A

### Why

This is the Rustonomicon's own example. `&mut hello` is
`&mut &'static str`; because `&mut T` is invariant in `T`, `T` is fixed
as `&'static str`, and `val: T` then needs `&world: &'static str`.
If `T` could shrink, `hello` would dangle once `world` is dropped.

### Why not

- B) Shrinking `T` is exactly what invariance forbids, and the reason
  is the dangling `hello` it would create.
- C) `input` points at `hello` itself, so the write would change it.
- D) Lifetimes are unified through subtyping all the time; the error is
  about how long `world` lives.

### Verified-output

```text
error[E0597]: `world` does not live long enough
  --> rust-L4-05-variance-phantomdata-q02.rs:9:28
   |
 6 |     let mut hello: &'static str = "hello";
   |                    ------------ type annotation requires that `world` is borrowed for `'static`
 7 |     {
 8 |         let world = String::from("world");
   |             ----- binding `world` declared here
 9 |         assign(&mut hello, &world);
   |                            ^^^^^^ borrowed value does not live long enough
10 |     }
   |     - `world` dropped here while still borrowed

error: aborting due to 1 previous error

For more information about this error, try `rustc --explain E0597`.
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L4-05-variance-phantomdata-q03

```yaml
id: rust-L4-05-variance-phantomdata-q03
skill: rust
level: L4
lesson: rust-L4-05-variance-phantomdata
format: predict-output
difficulty: 3
tags: [covariance, vec, lifetimes]
source: https://doc.rust-lang.org/reference/subtyping.html#variance
last-verified: 2026-09-26
status: verified
```

### Stem

`count` wants both arguments to share one lifetime `'a`. What happens?

### Code

```rust
fn count<'a>(words: Vec<&'a str>, extra: &'a str) -> usize {
    words.len() + extra.len()
}

fn main() {
    let lits: Vec<&'static str> = vec!["a", "b"];
    let local = String::from("xyz");
    println!("{}", count(lits, &local));
}
```

### Answer

It compiles and prints `5`.

### Why

`Vec<T>` is covariant in `T` (it behaves like its fields, which are
covariant), and `&'static str` is a subtype of `&'a str`. So
`Vec<&'static str>` can be used as `Vec<&'a str>`, with `'a` chosen as
the lifetime of `local`. Covariance is what makes lifetimes "just work"
in most code.

### Verified-output

```text
5
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L4-05-variance-phantomdata-q04

```yaml
id: rust-L4-05-variance-phantomdata-q04
skill: rust
level: L4
lesson: rust-L4-05-variance-phantomdata
format: fill-blank
difficulty: 4
tags: [phantomdata, ownership, raw-pointers]
source: https://doc.rust-lang.org/std/marker/struct.PhantomData.html
last-verified: 2026-09-26
status: verified
```

### Stem

`MyBox<T>` owns a heap `T` through a raw pointer. Fill the marker so
the compiler treats `MyBox<T>` as owning a `T` (for variance, auto
traits and drop checking).

### Code

```rust
use std::marker::PhantomData;

struct MyBox<T> {
    ptr: *mut T,
    _owns: PhantomData<____>,
}

impl<T> MyBox<T> {
    fn new(v: T) -> Self {
        MyBox { ptr: Box::into_raw(Box::new(v)), _owns: PhantomData }
    }
}

impl<T> Drop for MyBox<T> {
    fn drop(&mut self) {
        unsafe { drop(Box::from_raw(self.ptr)) }
    }
}

fn main() {
    let b = MyBox::new(String::from("owned"));
    println!("{}", unsafe { &*b.ptr });
}
```

### Answer

`T`

### Why

std: "Adding a `PhantomData<T>` field to your type tells the compiler
that your type acts as though it stores a value of type `T`". The
Rustonomicon's table lists `PhantomData<T>` as covariant, inheriting
`Send`/`Sync` from `T`, and "owns T" for drop checking — the same as a
real `T` field. The program prints `owned`.

### Verified-output

```text
owned
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L4-05-variance-phantomdata-q05

```yaml
id: rust-L4-05-variance-phantomdata-q05
skill: rust
level: L4
lesson: rust-L4-05-variance-phantomdata
format: debug-snippet
difficulty: 4
tags: [e0392, unused-lifetime, phantomdata]
source: https://doc.rust-lang.org/nomicon/phantom-data.html
last-verified: 2026-09-26
status: verified
```

### Stem

A slice iterator over raw pointers fails with E0392 "lifetime parameter
`'a` is never used". What is the right fix?

### Code

```rust
struct Iter<'a, T> {
    ptr: *const T,
    end: *const T,
}

fn main() {}
```

### Options

- A) Remove `'a` from the struct, because raw pointers carry no
  lifetime, so the iterator has nothing that it could borrow
- B) Add `where T: 'a` to the struct, because an outlives bound counts
  as a use of the lifetime parameter for this check
- C) Change both fields to `&'a T`, because only references can carry
  a lifetime parameter that the compiler will accept
- D) Add `_marker: PhantomData<&'a T>`, so the iterator borrows `T` for
  `'a` as far as variance and the borrow checker are concerned

### Answer

D

### Why

The iterator really does borrow the slice for `'a`, but raw pointers
cannot say so. `PhantomData<&'a T>` records it: covariant in `'a` and
`T`, `Send`/`Sync` like a shared reference. This is how std's slice
iterator is written, and the Rustonomicon uses exactly this `Iter`
example.

### Why not

- A) Without `'a` the iterator could outlive the slice it walks; the
  compiler would not tie them together.
- B) Bounds do not count as uses; rustc still reports E0392.
- C) `end` is one past the last element and cannot be a valid
  reference, which is why raw pointers are used.

### Verified-output

```text
error[E0392]: lifetime parameter `'a` is never used
 --> rust-L4-05-variance-phantomdata-q05.rs:1:13
  |
1 | struct Iter<'a, T> {
  |             ^^ unused lifetime parameter
  |
  = help: consider removing `'a`, referring to it in a field, or using a marker such as `PhantomData`

error: aborting due to 1 previous error

For more information about this error, try `rustc --explain E0392`.
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L4-05-variance-phantomdata-q06

```yaml
id: rust-L4-05-variance-phantomdata-q06
skill: rust
level: L4
lesson: rust-L4-05-variance-phantomdata
format: mcq
difficulty: 5
tags: [phantomdata, send-sync, typed-ids]
source: https://doc.rust-lang.org/nomicon/phantom-data.html
last-verified: 2026-09-26
status: verified
```

### Stem

A typed ID `Id<T>(u64, PhantomData<?>)` must be covariant in `T` and
always `Send + Sync`, even for `T = Rc<u8>`. Which marker fits?

### Options

- A) `PhantomData<T>`, because it is covariant in `T` and marks `Id` as
  owning a `T`, which is exactly what a typed ID needs to express
- B) `PhantomData<fn() -> T>`, which is covariant in `T` and `Send +
  Sync` whatever `T` is, since a function pointer is always both
- C) `PhantomData<*const T>`, which is covariant in `T` and avoids any
  ownership claim, so it adds no auto-trait requirements on `T`
- D) `PhantomData<fn(T)>`, which is `Send + Sync` for every `T` and
  also covariant, so IDs of shorter lifetimes convert freely

### Answer

B

### Why

The Rustonomicon's table: `PhantomData<fn() -> T>` is "covariant" in
`T` and "Send + Sync". An ID never stores or drops a `T`, so it should
not inherit `T`'s auto traits. A run confirms `Id<Rc<u8>>` passes a
`T: Send + Sync` bound with this marker.

### Why not

- A) `PhantomData<T>` inherits `Send`/`Sync` from `T`, so `Id<Rc<u8>>`
  would be neither.
- C) `*const T` makes the type `!Send + !Sync` for every `T`.
- D) `fn(T)` is *contravariant* in `T`, not covariant.

## rust-L4-05-variance-phantomdata-q07

```yaml
id: rust-L4-05-variance-phantomdata-q07
skill: rust
level: L4
lesson: rust-L4-05-variance-phantomdata
format: what-breaks
difficulty: 4
tags: [phantomdata, raw-pointers, send]
source: https://doc.rust-lang.org/nomicon/phantom-data.html
last-verified: 2026-09-26
status: verified
```

### Stem

A handle type marks its `T` with `PhantomData<*const T>`. What happens
when a handle is moved into a thread?

### Scenario

```rust
use std::marker::PhantomData;
use std::thread;

struct Handle<T> {
    id: u32,
    _t: PhantomData<*const T>,
}

fn main() {
    let h: Handle<u8> = Handle { id: 1, _t: PhantomData };
    thread::spawn(move || {
        let h = h;
        println!("{}", h.id);
    })
    .join()
    .unwrap();
}
```

### Options

- A) It compiles and prints `1`, because `PhantomData` is zero-sized
  and so it is ignored when the compiler checks auto traits
- B) It compiles and prints `1`, because `u8` is `Send` and the marker
  forwards the `Send`-ness of `T` to the handle that contains it
- C) E0277: `*const u8` cannot be sent between threads safely, because
  the marker makes `Handle<T>` `!Send` for every `T`
- D) E0392: `T` is never used, because a `PhantomData` field made of a
  raw pointer type does not count as a use of the type parameter

### Answer

C

### Why

Auto traits look at field types, and `PhantomData<X>` counts as an `X`:
`PhantomData<*const T>` is "!Send + !Sync" in the Rustonomicon's table.
The `let h = h;` makes the closure capture the whole handle; with only
`h.id` used, edition 2021+ closures would capture just the `u32` field
and hide the problem.

### Why not

- A) Zero size does not exempt a field from auto-trait inference;
  that is the point of the marker.
- B) `PhantomData<T>` would forward `T`'s `Send`; a raw-pointer marker
  does not.
- D) Any `PhantomData<...T...>` counts as a use of `T`.

### Verified-output

```text
error[E0277]: `*const u8` cannot be sent between threads safely
  --> rust-L4-05-variance-phantomdata-q07.rs:11:19
   |
11 |       thread::spawn(move || {
   |       ------------- ^------
   |       |             |
   |  _____|_____________within this `{closure@rust-L4-05-variance-phantomdata-q07.rs:11:19: 11:26}`
   | |     |
   | |     required by a bound introduced by this call
12 | |         let h = h;
13 | |         println!("{}", h.id);
14 | |     })
   | |_____^ `*const u8` cannot be sent between threads safely
   |
   = help: within `{closure@rust-L4-05-variance-phantomdata-q07.rs:11:19: 11:26}`, the trait `Send` is not implemented for `*const u8`
note: required because it appears within the type `PhantomData<*const u8>`
  --> /rustc/48a229ceaefd4985c50990b14116b6d856af0985/library/core/src/marker.rs:811:11
note: required because it appears within the type `Handle<u8>`
  --> rust-L4-05-variance-phantomdata-q07.rs:4:8
   |
 4 | struct Handle<T> {
   |        ^^^^^^
note: required because it's used within this closure
  --> rust-L4-05-variance-phantomdata-q07.rs:11:19
   |
11 |     thread::spawn(move || {
   |                   ^^^^^^^
note: required by a bound in `spawn`
  --> /rustc/48a229ceaefd4985c50990b14116b6d856af0985/library/std/src/thread/functions.rs:125:0

error: aborting due to 1 previous error

For more information about this error, try `rustc --explain E0277`.
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L4-05-variance-phantomdata-q08

```yaml
id: rust-L4-05-variance-phantomdata-q08
skill: rust
level: L4
lesson: rust-L4-05-variance-phantomdata
format: mcq
difficulty: 5
tags: [contravariance, function-pointers]
source: https://doc.rust-lang.org/reference/subtyping.html#variance
last-verified: 2026-09-26
status: verified
```

### Stem

`fn(T)` is contravariant in `T`. Which substitution does that allow?

### Options

- A) A `fn(&'static str)` can be used where a `fn(&'a str)` is
  expected, because `'static` outlives `'a` and so it is the subtype
- B) A `fn(&'a str)` can be used where a `fn(&'static str)` is
  expected, because it accepts every string the other one is given
- C) Neither direction, because function pointer types are invariant
  in their argument types, the same as `&mut T` is invariant in `T`
- D) Both directions, because lifetimes are erased before code runs
  and the two function pointers have exactly the same machine type

### Answer

B

### Why

`&'static str` is a subtype of `&'a str`; contravariance flips the
relation, so `fn(&'a str)` is a subtype of `fn(&'static str)`. A
function that accepts shorter-lived strings can stand in for one that
is only ever called with `'static` ones. The Reference lists
`fn(T) -> ()` as "contravariant" in `T`.

### Why not

- A) That is the covariant direction: the `'static`-only function would
  be handed short-lived strings, which rustc rejects.
- C) Invariance applies to `fn(T) -> T`, where `T` appears in both
  positions.
- D) Subtyping is checked at compile time; erasure afterwards does not
  make the unsound direction acceptable.

## rust-L4-05-variance-phantomdata-q09

```yaml
id: rust-L4-05-variance-phantomdata-q09
skill: rust
level: L4
lesson: rust-L4-05-variance-phantomdata
format: predict-output
difficulty: 3
tags: [phantomdata, zero-sized-types]
source: https://doc.rust-lang.org/std/marker/struct.PhantomData.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```rust
use std::marker::PhantomData;
use std::mem::size_of;

struct Tagged<T> {
    raw: u64,
    _tag: PhantomData<T>,
}

fn main() {
    println!(
        "{} {}",
        size_of::<PhantomData<[u64; 1000]>>(),
        size_of::<Tagged<[u64; 1000]>>()
    );
}
```

### Answer

`0 8`

### Why

`PhantomData` is a "Zero-sized type used to mark things that “act like”
they own a `T`": it carries type information only. `Tagged` is exactly
the size of its `u64`, whatever `T` is, which is why typed wrappers cost
nothing at runtime.

### Verified-output

```text
0 8
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L4-05-variance-phantomdata-q10

```yaml
id: rust-L4-05-variance-phantomdata-q10
skill: rust
level: L4
lesson: rust-L4-05-variance-phantomdata
format: mcq
difficulty: 5
tags: [phantomdata, drop-check, ownership]
source: https://doc.rust-lang.org/nomicon/phantom-data.html
last-verified: 2026-09-26
status: verified
```

### Stem

`MyVec<T>` stores `*const T` and a length, frees the elements in its
`Drop` impl, and uses `#[may_dangle]` on `T`. Why does it still need a
`PhantomData<T>` field?

### Options

- A) To tell drop check that dropping `MyVec<T>` drops `T` values, so
  a `T` that borrows data must not outlive what it borrows
- B) To make `MyVec<T>` zero-sized when it is empty, since without the
  marker an empty vector still reserves space for one `T`
- C) To make `MyVec<T>` invariant in `T`, which is required for every
  type that has its own `Drop` implementation in Rust
- D) To suppress the E0392 error only, since the raw pointer field does
  not count as a use of `T` for the compiler's check

### Answer

A

### Why

The Rustonomicon's table marks `PhantomData<T>` as "owns T" for drop
checking. With `#[may_dangle]`, drop check assumes `Drop` does not touch
`T` unless the type says it owns `T`; the marker restores the check
that the `T`s it drops are still valid. It also gives covariance and
`Send`/`Sync` inherited from `T`.

### Why not

- B) `PhantomData` is zero-sized itself; it does not change the size of
  an empty vector.
- C) `PhantomData<T>` is covariant, and `Drop` types are not required to
  be invariant (`Vec<T>` is covariant).
- D) `*const T` already uses `T`; the marker is about ownership, not
  E0392.

## rust-L4-05-variance-phantomdata-q11

```yaml
id: rust-L4-05-variance-phantomdata-q11
skill: rust
level: L4
lesson: rust-L4-05-variance-phantomdata
format: mcq
difficulty: 4
tags: [unsafecell, invariance, cell]
source: https://doc.rust-lang.org/reference/subtyping.html#variance
last-verified: 2026-09-26
status: verified
```

### Stem

Which of these types is invariant in `T`?

### Options

- A) `Box<T>`, because it owns its value on the heap and ownership of a
  heap value makes a type invariant in what it points to
- B) `Cell<T>`, because it wraps `UnsafeCell<T>`, which allows writes
  through a shared reference and so cannot let `T` vary
- C) `Vec<T>`, because a vector can grow and shrink, and a mutable
  length means its element type has to stay exactly the same
- D) `Option<T>`, because an enum with a variant that holds no value
  cannot vary in `T` without changing its niche layout

### Answer

B

### Why

The Reference lists `UnsafeCell<T>` as invariant, and every type with
interior mutability (`Cell`, `RefCell`, `Mutex`, atomics) is built on
it. Since `&Cell<T>` can write a `T`, treating `Cell<&'static str>` as
`Cell<&'a str>` would allow storing a short-lived reference into it.

### Why not

- A) `Box<T>` is covariant; writes need `&mut Box<T>`, which is
  invariant on its own.
- C) `Vec<T>` is covariant, for the same reason.
- D) `Option<T>` is covariant; variance does not depend on layout.

## rust-L4-05-variance-phantomdata-q12

```yaml
id: rust-L4-05-variance-phantomdata-q12
skill: rust
level: L4
lesson: rust-L4-05-variance-phantomdata
format: what-breaks
difficulty: 4
tags: [cell, invariance, e0597]
source: https://doc.rust-lang.org/reference/subtyping.html#variance
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A `Cell<&'static str>` holds a label. What happens when code stores a
borrowed local into it?

### Scenario

```rust
use std::cell::Cell;

fn main() {
    let c: Cell<&'static str> = Cell::new("static");
    let local = String::from("temp");
    c.set(&local);
    println!("{}", c.get());
}
```

### Options

- A) It compiles and prints `temp`, because `c` is dropped before
  `local` at the end of `main`, so no reference outlives its data
- B) It compiles and prints `static`, because `Cell::set` only takes
  effect after the current borrow of `c` ends at the next statement
- C) E0597 on `&local`: `Cell` is invariant, so `set` needs a
  `&'static str` and `local` would have to be borrowed for `'static`
- D) E0502 on `c.set`: a `Cell` cannot be written while `c.get()` holds
  a shared borrow of it later in the same function body

### Answer

C

### Why

Because `Cell<T>` is invariant, `c`'s type cannot shrink to
`Cell<&'a str>`; `set` keeps `T = &'static str` and so needs a
`'static` borrow. rustc reports "`local` does not live long enough".
With a plain `let mut s: &str = "static"; s = &local;` the variable's
type is inferred short from the start and it compiles.

### Why not

- A) Declaring the type `Cell<&'static str>` is the promise being
  broken; the drop order does not rescue it.
- B) `set` writes immediately; there is no deferred write.
- D) `get` copies the value out; it holds no borrow, and `Cell` never
  hands out references to its contents.

### Verified-output

```text
error[E0597]: `local` does not live long enough
 --> rust-L4-05-variance-phantomdata-q12.rs:6:11
  |
4 |     let c: Cell<&'static str> = Cell::new("static");
  |            ------------------ type annotation requires that `local` is borrowed for `'static`
5 |     let local = String::from("temp");
  |         ----- binding `local` declared here
6 |     c.set(&local);
  |           ^^^^^^ borrowed value does not live long enough
7 |     println!("{}", c.get());
8 | }
  | - `local` dropped here while still borrowed

error: aborting due to 1 previous error

For more information about this error, try `rustc --explain E0597`.
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)
