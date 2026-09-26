---
lesson: rust-L4-02-layout-drop-niches
title: Memory layout, drop order & niches
skill: rust
track: memory-unsafe-internals
level: L4
status: verified
version-pin: "Rust 1.98 (edition 2024)"
question-count: 12
updated: 2026-09-26
---

## rust-L4-02-layout-drop-niches-q01

```yaml
id: rust-L4-02-layout-drop-niches-q01
skill: rust
level: L4
lesson: rust-L4-02-layout-drop-niches
format: predict-output
difficulty: 4
tags: [niche-optimization, option, nonzero]
source: https://doc.rust-lang.org/std/option/index.html#representation
last-verified: 2026-09-26
status: verified
```

### Stem

On a 64-bit target, what does this program print?

### Code

```rust
use std::mem::size_of;
use std::num::NonZeroU32;

fn main() {
    println!(
        "{} {} {}",
        size_of::<Option<&u8>>(),
        size_of::<Option<u32>>(),
        size_of::<Option<NonZeroU32>>()
    );
}
```

### Answer

`8 8 4`

### Why

A reference is never null, so `None` can use the null bit pattern: that
niche keeps `Option<&u8>` at 8 bytes. `u32` uses every bit pattern, so
`Option<u32>` needs a separate tag and padding to 4-byte alignment,
giving 8. `NonZeroU32` gives the zero pattern back as a niche, so
`Option<NonZeroU32>` stays at 4.

### Verified-output

```text
8 8 4
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L4-02-layout-drop-niches-q02

```yaml
id: rust-L4-02-layout-drop-niches-q02
skill: rust
level: L4
lesson: rust-L4-02-layout-drop-niches
format: predict-output
difficulty: 4
tags: [drop-order, struct-fields, locals]
source: https://doc.rust-lang.org/reference/destructors.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

What does this program print?

### Code

```rust
struct Noisy(&'static str);

impl Drop for Noisy {
    fn drop(&mut self) {
        println!("drop {}", self.0);
    }
}

struct Pair {
    first: Noisy,
    second: Noisy,
}

fn main() {
    let x = Noisy("x");
    let _p = Pair { first: Noisy("p.first"), second: Noisy("p.second") };
    let y = Noisy("y");
}
```

### Answer

```
drop y
drop p.first
drop p.second
drop x
```

### Why

Locals are dropped "in reverse order of declaration", so `y`, then
`_p`, then `x`. Inside a value, "the fields of a struct are dropped in
declaration order", so `first` goes before `second`. The two rules run
in opposite directions, which is why lock guards stored as fields drop
top to bottom while guards held as locals drop bottom to top.

### Verified-output

```text
drop y
drop p.first
drop p.second
drop x
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L4-02-layout-drop-niches-q03

```yaml
id: rust-L4-02-layout-drop-niches-q03
skill: rust
level: L4
lesson: rust-L4-02-layout-drop-niches
format: predict-output
difficulty: 4
tags: [repr-rust, repr-c, field-reordering]
source: https://doc.rust-lang.org/reference/type-layout.html#the-rust-representation
last-verified: 2026-09-26
status: verified
```

### Stem

Both structs hold the same three fields. What does rustc 1.98 print on
a 64-bit target?

### Code

```rust
use std::mem::size_of;

struct R {
    a: u8,
    b: u32,
    c: u8,
}

#[repr(C)]
struct C {
    a: u8,
    b: u32,
    c: u8,
}

fn main() {
    println!("{} {}", size_of::<R>(), size_of::<C>());
}
```

### Answer

`8 12`

### Why

`repr(C)` keeps declaration order: `a`, three padding bytes, `b`, `c`,
then padding to a multiple of 4 — 12 bytes. The default Rust
representation promises only what soundness needs, and "the ordering
does not have to be the same as the order in which the fields are
specified", so rustc puts the two `u8`s together and needs 8. The `8` is
today's compiler choice, not a guarantee.

### Verified-output

```text
8 12
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L4-02-layout-drop-niches-q04

```yaml
id: rust-L4-02-layout-drop-niches-q04
skill: rust
level: L4
lesson: rust-L4-02-layout-drop-niches
format: fill-blank
difficulty: 3
tags: [repr-c, ffi, layout]
source: https://doc.rust-lang.org/reference/type-layout.html#the-c-representation
last-verified: 2026-09-26
status: verified
```

### Stem

This struct is passed by pointer to a C library that declares
`struct point { int32_t x; int32_t y; uint8_t flags; };`. Fill in the
representation.

### Code

```rust
#[repr(____)]
struct Point {
    x: i32,
    y: i32,
    flags: u8,
}

fn main() {
    println!("{}", std::mem::size_of::<Point>());
}
```

### Answer

`C`

### Why

Only `#[repr(C)]` guarantees C's layout rules: fields in declaration
order with C's padding and alignment. Without it, Rust may reorder
fields and the C side would read the wrong offsets. The program prints
`12`, matching `sizeof(struct point)` on common 64-bit ABIs.

### Verified-output

```text
12
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L4-02-layout-drop-niches-q05

```yaml
id: rust-L4-02-layout-drop-niches-q05
skill: rust
level: L4
lesson: rust-L4-02-layout-drop-niches
format: what-breaks
difficulty: 4
tags: [drop, partial-move, e0509]
source: https://doc.rust-lang.org/error_codes/E0509.html
last-verified: 2026-09-26
status: verified
```

### Stem

A `Conn` type closes its socket in `Drop`. A caller wants to keep just
the name. What happens?

### Scenario

```rust
struct Conn {
    name: String,
}

impl Drop for Conn {
    fn drop(&mut self) {
        println!("close {}", self.name);
    }
}

fn main() {
    let c = Conn { name: "db".into() };
    let n = c.name;
    println!("{n}");
}
```

### Options

- A) It prints `db` and then `close`, followed by an empty name, since
  the field was moved out before `drop` ran on the rest of the value
- B) E0509: moving a field out of a type that implements `Drop` is
  rejected, because `drop` would then see a moved-from field
- C) It prints `db` only, because moving any field out of `c` cancels
  the call to `Drop::drop` for the rest of the value at scope end
- D) E0382 at the end of `main`, because `c` is used after the move
  when its destructor runs automatically at the closing brace

### Answer

B

### Why

`Drop::drop` gets `&mut self` and may read every field, so the value
must stay whole until it runs. rustc: "cannot move out of type `Conn`,
which implements the `Drop` trait". Use `std::mem::take(&mut c.name)`
(which leaves an empty `String` behind) or clone the field.

### Why not

- A) Partial moves are allowed only for types without `Drop`; Rust never
  runs `drop` on a partially moved value.
- C) Moving a field does not cancel the destructor; the compiler rules
  it out instead.
- D) The error is E0509 at the move itself.

### Verified-output

```text
error[E0509]: cannot move out of type `Conn`, which implements the `Drop` trait
  --> rust-L4-02-layout-drop-niches-q05.rs:13:13
   |
13 |     let n = c.name;
   |             ^^^^^^
   |             |
   |             cannot move out of here
   |             move occurs because `c.name` has type `String`, which does not implement the `Copy` trait
   |
help: consider borrowing here
   |
13 |     let n = &c.name;
   |             +
help: consider cloning the value if the performance cost is acceptable
   |
13 |     let n = c.name.clone();
   |                   ++++++++

error: aborting due to 1 previous error

For more information about this error, try `rustc --explain E0509`.
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L4-02-layout-drop-niches-q06

```yaml
id: rust-L4-02-layout-drop-niches-q06
skill: rust
level: L4
lesson: rust-L4-02-layout-drop-niches
format: predict-output
difficulty: 4
tags: [wildcard-pattern, drop-timing, guards]
source: https://doc.rust-lang.org/book/ch19-03-pattern-syntax.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

What does this program print?

### Code

```rust
struct Noisy(&'static str);

impl Drop for Noisy {
    fn drop(&mut self) {
        println!("drop {}", self.0);
    }
}

fn main() {
    let _ = Noisy("a");
    let _b = Noisy("b");
    println!("end");
}
```

### Answer

```
drop a
end
drop b
```

### Why

The Book: "`_x` still binds the value to the variable, whereas `_`
doesn’t bind at all". With `let _ =`, the new value is a temporary that
nothing owns, so it is dropped at the end of that statement. This is
how `let _ = mutex.lock();` releases the lock immediately while
`let _guard = mutex.lock();` holds it to the end of the scope.

### Verified-output

```text
drop a
end
drop b
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L4-02-layout-drop-niches-q07

```yaml
id: rust-L4-02-layout-drop-niches-q07
skill: rust
level: L4
lesson: rust-L4-02-layout-drop-niches
format: mcq
difficulty: 4
tags: [ffi, nullable-pointers, option-representation]
source: https://doc.rust-lang.org/std/option/index.html#representation
last-verified: 2026-09-26
status: verified
```

### Stem

A C API takes a callback that may be `NULL`. Which Rust parameter type
is guaranteed to have the same size and call ABI as that nullable C
function pointer?

### Options

- A) `*const extern "C" fn(i32)`, since only raw pointers are allowed
  to hold the null value that C uses for a missing callback
- B) `Box<dyn Fn(i32)>`, since a boxed closure is a single pointer and
  so matches the size of a C function pointer across the boundary
- C) `extern "C" fn(i32)`, since Rust function pointers are nullable
  and can be compared with `ptr::null()` before the call is made
- D) `Option<extern "C" fn(i32)>`, since `Option` of a function pointer
  is guaranteed the same size and ABI, with `None` as `NULL`

### Answer

D

### Why

std guarantees that for `fn` and `extern "C" fn`, "`Option<T>` has the
same size, alignment, and function call ABI as `T`", and that `None`
is the all-zero pattern. A bare `fn` pointer is never null in Rust, so
`Option` is the only honest spelling of "may be NULL".

### Why not

- A) That is a pointer *to* a function pointer, an extra level of
  indirection that C does not expect.
- B) `Box<dyn Fn>` is a fat pointer (data plus vtable), 16 bytes on
  64-bit targets, and it has no C ABI.
- C) Rust `fn` pointers are non-null by definition; a null one is an
  invalid value.

## rust-L4-02-layout-drop-niches-q08

```yaml
id: rust-L4-02-layout-drop-niches-q08
skill: rust
level: L4
lesson: rust-L4-02-layout-drop-niches
format: predict-output
difficulty: 3
tags: [drop-order, vec, arrays]
source: https://doc.rust-lang.org/reference/destructors.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```rust
struct Noisy(u8);

impl Drop for Noisy {
    fn drop(&mut self) {
        print!("{} ", self.0);
    }
}

fn main() {
    let v = vec![Noisy(1), Noisy(2), Noisy(3)];
    drop(v);
    println!("| done");
}
```

### Answer

`1 2 3 | done`

### Why

"The elements of an array or owned slice are dropped from the first
element to the last", and `Vec` follows the same order. Only separate
local variables drop in reverse; elements of one collection drop
forward.

### Verified-output

```text
1 2 3 | done
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L4-02-layout-drop-niches-q09

```yaml
id: rust-L4-02-layout-drop-niches-q09
skill: rust
level: L4
lesson: rust-L4-02-layout-drop-niches
format: debug-snippet
difficulty: 3
tags: [copy, drop, e0184]
source: https://doc.rust-lang.org/error_codes/E0184.html
last-verified: 2026-09-26
status: verified
```

### Stem

rustc reports E0184 "the trait `Copy` cannot be implemented for this
type; the type has a destructor". What is the right fix?

### Code

```rust
#[derive(Clone, Copy)]
struct Token(u32);

impl Drop for Token {
    fn drop(&mut self) {
        println!("release {}", self.0);
    }
}

fn main() {
    let t = Token(1);
    let u = t;
    println!("{}", u.0);
}
```

### Options

- A) Decide which it is: drop `Copy` and keep `Clone` if `Token` owns a
  resource, or remove the `Drop` impl if it is plain data
- B) Replace `#[derive(Copy)]` with a manual `impl Copy for Token {}`,
  since only the derived form conflicts with a `Drop` implementation
- C) Mark the impl `unsafe impl Drop for Token`, which tells rustc the
  destructor is safe to run once for each of the copies made
- D) Wrap the field as `ManuallyDrop<u32>`, since that makes `Token`
  count as a type without a destructor for the purposes of `Copy`

### Answer

A

### Why

A `Copy` value is duplicated bit for bit with no hook, so a destructor
would run once per copy — releasing the same resource twice. Rust
forbids the combination for any type. If `Token` releases something,
it must move (and clone explicitly); if it does not, it needs no
`Drop`.

### Why not

- B) E0184 applies to every `Copy` impl, derived or manual.
- C) `Drop` is not an unsafe trait, and no marker changes the rule.
- D) The `Drop` impl on `Token` itself is what conflicts, whatever the
  field types are.

### Verified-output

```text
error[E0184]: the trait `Copy` cannot be implemented for this type; the type has a destructor
 --> rust-L4-02-layout-drop-niches-q09.rs:2:8
  |
1 | #[derive(Clone, Copy)]
  |                 ---- in this derive macro expansion
2 | struct Token(u32);
  |        ^^^^^ `Copy` not allowed on types with destructors
  |
note: destructor declared here
 --> rust-L4-02-layout-drop-niches-q09.rs:5:5
  |
5 |     fn drop(&mut self) {
  |     ^^^^^^^^^^^^^^^^^^

error: aborting due to 1 previous error

For more information about this error, try `rustc --explain E0184`.
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L4-02-layout-drop-niches-q10

```yaml
id: rust-L4-02-layout-drop-niches-q10
skill: rust
level: L4
lesson: rust-L4-02-layout-drop-niches
format: mcq
difficulty: 5
tags: [niche-optimization, nested-option, bool]
source: https://doc.rust-lang.org/reference/type-layout.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

What does `std::mem::size_of::<Option<Option<bool>>>()` return with
rustc 1.98?

### Options

- A) `3`, because each `Option` layer adds its own one-byte tag in
  front of the single byte that the `bool` needs for its value
- B) `2`, because the inner `Option` needs a tag byte, while the outer
  one can reuse the `bool`'s unused high bit for its own tag
- C) `1`, because a `bool` uses only 2 of 256 byte values and the other
  patterns are free niches for both `None` values to occupy
- D) `4`, because nested enums are padded to the alignment of `u32`,
  the type that rustc uses for all enum discriminants by default

### Answer

C

### Why

A `bool` byte is only valid as 0 or 1, so 254 patterns are invalid and
free to encode other variants. rustc uses one (2) for the inner `None`
and another (3) for the outer `None`, so the whole type stays one byte.
Only the `Option`-of-guaranteed-types list is documented; this nesting
is a compiler choice verified on 1.98.

### Why not

- A) Niche filling avoids separate tags whenever invalid patterns
  exist.
- B) The niche is not a single spare bit; it is a range of spare byte
  values, enough for many layers.
- D) Enum discriminants are sized to fit, not fixed at `u32`.

### Verified-output

```text
1
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L4-02-layout-drop-niches-q11

```yaml
id: rust-L4-02-layout-drop-niches-q11
skill: rust
level: L4
lesson: rust-L4-02-layout-drop-niches
format: what-breaks
difficulty: 5
tags: [drop-check, e0597, destructors]
source: https://doc.rust-lang.org/nomicon/dropck.html
last-verified: 2026-09-26
status: verified
```

### Stem

`Inspector` holds a reference and prints it in `Drop`. The two
variables are declared together and assigned later. What does rustc
say?

### Scenario

```rust
struct Inspector<'a>(&'a u8);

impl Drop for Inspector<'_> {
    fn drop(&mut self) {
        println!("inspecting {}", self.0);
    }
}

fn main() {
    let (inspector, days);
    days = Box::new(1);
    inspector = Inspector(&days);
}
```

### Options

- A) E0597: `days` does not live long enough, because it is dropped
  first and `Inspector`'s `Drop` might still read the borrow
- B) It compiles and prints `inspecting 1`, because both variables
  come from one `let` and so they are dropped at the same moment
- C) It compiles and prints nothing, because a destructor is skipped
  when the value it would inspect has already been freed at exit
- D) E0716: the `Box` is a temporary value freed at the end of its
  statement while `inspector` still holds a borrow into it

### Answer

A

### Why

Variables from one `let` still drop in reverse order, so `days` goes
first. Because `Inspector` has a `Drop` impl that could touch its
borrow, the drop checker requires the borrowed data to strictly
outlive it — the Rustonomicon: "its generics arguments must strictly
outlive it". rustc: "borrow might be used here, when `inspector` is
dropped". Without the `Drop` impl the same code compiles.

### Why not

- B) "Dropped at the same moment" does not exist; the order is still
  reverse declaration.
- C) Rust never skips destructors based on what they would read.
- D) `days` is a named variable, not a temporary.

### Verified-output

```text
error[E0597]: `days` does not live long enough
  --> rust-L4-02-layout-drop-niches-q11.rs:12:27
   |
10 |     let (inspector, days);
   |                     ---- binding `days` declared here
11 |     days = Box::new(1);
12 |     inspector = Inspector(&days);
   |                           ^^^^^ borrowed value does not live long enough
13 | }
   | -
   | |
   | `days` dropped here while still borrowed
   | borrow might be used here, when `inspector` is dropped and runs the `Drop` code for type `Inspector`
   |
   = note: values in a scope are dropped in the opposite order they are defined

warning: variable `inspector` is assigned to, but never used
  --> rust-L4-02-layout-drop-niches-q11.rs:10:10
   |
10 |     let (inspector, days);
   |          ^^^^^^^^^
   |
   = note: consider using `_inspector` instead
   = note: `#[warn(unused_variables)]` (part of `#[warn(unused)]`) on by default

warning: value assigned to `inspector` is never read
  --> rust-L4-02-layout-drop-niches-q11.rs:12:5
   |
12 |     inspector = Inspector(&days);
   |     ^^^^^^^^^
   |
   = help: maybe it is overwritten before being read?
   = note: `#[warn(unused_assignments)]` (part of `#[warn(unused)]`) on by default

error: aborting due to 1 previous error; 2 warnings emitted

For more information about this error, try `rustc --explain E0597`.
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L4-02-layout-drop-niches-q12

```yaml
id: rust-L4-02-layout-drop-niches-q12
skill: rust
level: L4
lesson: rust-L4-02-layout-drop-niches
format: mcq
difficulty: 5
tags: [mem-forget, leaks, drop-guarantees]
source: https://doc.rust-lang.org/nomicon/leaking.html
last-verified: 2026-09-26
status: verified
```

### Stem

An unsafe API hands out a guard whose `Drop` restores an invariant
that other `unsafe` code relies on. Why is that design unsound?

### Options

- A) Because `Drop` never runs during a panic, so an unwinding thread
  leaves the invariant broken for the unsafe code that relies on it
- B) Because destructors run on a background thread, so the invariant
  is restored late and the other unsafe code can observe a gap
- C) Because the compiler may reorder a `Drop` call past later code in
  the same scope when it proves no data depends on the guard itself
- D) Because safe code can skip the destructor with `mem::forget` (or
  an `Rc` cycle), so soundness cannot depend on `Drop` running

### Answer

D

### Why

The Rustonomicon: Rust "has a function for doing this: `mem::forget`.
This function consumes the value it is passed and then doesn’t run its
destructor", and it is safe. So `Drop` is not guaranteed to run; the
standard library dropped the old scoped-thread API for exactly this
reason. Sound designs keep the invariant intact even if the guard is
leaked, as `thread::scope` does with a closure.

### Why not

- A) Destructors do run during unwinding; the problem is leaking.
- B) Destructors run synchronously on the dropping thread.
- C) Drop points are fixed by scope rules; the compiler does not move
  them.
