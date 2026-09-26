---
lesson: rust-L4-01-unsafe-raw-pointers
title: Unsafe Rust & raw pointers
skill: rust
track: memory-unsafe-internals
level: L4
status: verified
version-pin: "Rust 1.98 (edition 2024)"
question-count: 12
updated: 2026-09-26
---

## rust-L4-01-unsafe-raw-pointers-q01

```yaml
id: rust-L4-01-unsafe-raw-pointers-q01
skill: rust
level: L4
lesson: rust-L4-01-unsafe-raw-pointers
format: mcq
difficulty: 4
tags: [unsafe-superpowers, raw-pointers]
source: https://doc.rust-lang.org/book/ch20-01-unsafe-rust.html
last-verified: 2026-09-26
status: verified
```

### Stem

In a review you are asked which of these lines needs an `unsafe`
block. `p` is a `*const i32` created from a valid reference.

### Options

- A) `let p = &raw const x;`, because taking a raw pointer to a local
  skips the borrow checker and so has to be marked unsafe
- B) `let a = p as usize;`, because turning a pointer into an integer
  exposes its address and so can break memory safety
- C) `let v = unsafe { *p };`, because dereferencing a raw pointer is
  one of the five operations that need an unsafe context
- D) `let q = p.wrapping_add(1);`, because any pointer arithmetic can
  leave the allocation and so must be checked by the author

### Answer

C

### Why

The Book lists five "unsafe superpowers", the first being "Dereference
a raw pointer". Creating, casting and comparing raw pointers is safe:
"we can create raw pointers in safe code, but we can’t dereference raw
pointers". Unsafety starts where memory is actually accessed.

### Why not

- A) `&raw const` is safe; it only produces a pointer.
- B) Pointer-to-integer casts are safe (they may lose provenance
  information, but no memory is touched).
- D) `wrapping_add` is a safe method: "This operation itself is always
  safe, but using the resulting pointer is not."

## rust-L4-01-unsafe-raw-pointers-q02

```yaml
id: rust-L4-01-unsafe-raw-pointers-q02
skill: rust
level: L4
lesson: rust-L4-01-unsafe-raw-pointers
format: predict-output
difficulty: 4
tags: [raw-borrow, aliasing, raw-pointers]
source: https://doc.rust-lang.org/book/ch20-01-unsafe-rust.html
last-verified: 2026-09-26
status: verified
min-version: "Rust 1.82"
```

### Stem

What does this program print?

### Code

```rust
fn main() {
    let mut num = 5;
    let r1 = &raw const num;
    let r2 = &raw mut num;
    unsafe {
        *r2 += 1;
        println!("{} {}", *r1, r1 == r2 as *const i32);
    }
}
```

### Answer

`6 true`

### Why

Unlike `&num` and `&mut num`, raw pointers may coexist and alias: the
borrow checker does not track them. Both point at the same `num`, so
the write through `r2` is visible through `r1`, and the addresses
compare equal. `&raw const`/`&raw mut` (stable since 1.82) create the
pointers without an intermediate reference.

### Verified-output

```text
6 true
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L4-01-unsafe-raw-pointers-q03

```yaml
id: rust-L4-01-unsafe-raw-pointers-q03
skill: rust
level: L4
lesson: rust-L4-01-unsafe-raw-pointers
format: debug-snippet
difficulty: 4
tags: [split-at-mut, from-raw-parts, e0499]
source: https://doc.rust-lang.org/book/ch20-01-unsafe-rust.html
last-verified: 2026-09-26
status: verified
```

### Stem

A hand-written `split_at_mut` fails with "cannot borrow `*values` as
mutable more than once at a time". Which implementation is sound?

### Code

```rust
fn split_at_mut(values: &mut [i32], mid: usize) -> (&mut [i32], &mut [i32]) {
    let len = values.len();
    assert!(mid <= len);
    (&mut values[..mid], &mut values[mid..])
}

fn main() {
    let mut v = [1, 2, 3, 4];
    let (a, b) = split_at_mut(&mut v, 1);
    a[0] = 9;
    b[0] = 8;
    println!("{v:?}");
}
```

### Options

- A) Take `values.as_mut_ptr()` once and build both halves with
  `slice::from_raw_parts_mut(ptr, mid)` and `(ptr.add(mid), len - mid)`
- B) Wrap the body in `unsafe { ... }` as it stands, because an unsafe
  block lets the borrow checker accept the two overlapping borrows
- C) Use `mem::transmute` to turn the shared slice `&values[mid..]`
  into a `&mut [i32]`, so that only one mutable borrow is taken
- D) Clone the second half into a `Vec`, return `&mut vec[..]` for it,
  and copy the values back into `values` when the caller is done

### Answer

A

### Why

The two halves never overlap, but the borrow checker only sees two
`&mut` borrows of `values`. The Book's version derives both halves from
one raw pointer with `slice::from_raw_parts_mut`, relying on the
`assert!` to keep `ptr.add(mid)` in bounds. The safe API over it is
sound; the program prints `[9, 8, 3, 4]`.

### Why not

- B) "unsafe doesn’t turn off the borrow checker"; the same error
  remains.
- C) Transmuting `&T` to `&mut T` is undefined behavior, and rustc
  denies it outright with the `mutable_transmutes` lint.
- D) Returning a reference into a local `Vec` does not compile (the
  `Vec` is dropped), and copying back is not what a split means.

### Verified-output

```text
error[E0499]: cannot borrow `*values` as mutable more than once at a time
 --> rust-L4-01-unsafe-raw-pointers-q03.rs:4:31
  |
1 | fn split_at_mut(values: &mut [i32], mid: usize) -> (&mut [i32], &mut [i32]) {
  |                         - let's call the lifetime of this reference `'1`
...
4 |     (&mut values[..mid], &mut values[mid..])
  |     --------------------------^^^^^^--------
  |     |     |                   |
  |     |     |                   second mutable borrow occurs here
  |     |     first mutable borrow occurs here
  |     returning this value requires that `*values` is borrowed for `'1`
  |
  = help: use `.split_at_mut(position)` to obtain two mutable non-overlapping sub-slices

error: aborting due to 1 previous error

For more information about this error, try `rustc --explain E0499`.
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L4-01-unsafe-raw-pointers-q04

```yaml
id: rust-L4-01-unsafe-raw-pointers-q04
skill: rust
level: L4
lesson: rust-L4-01-unsafe-raw-pointers
format: mcq
difficulty: 4
tags: [undefined-behavior, validity, bool]
source: https://doc.rust-lang.org/reference/behavior-considered-undefined.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

Which of these is undefined behavior in Rust, even if the value is
never printed or branched on?

### Options

- A) An `i32` addition that overflows in a release build, where
  overflow checks are off and the sum silently wraps around
- B) Two threads that each wait on the other's `Mutex` forever, so the
  program stops making progress but never touches bad memory
- C) A `Box` that is passed to `std::mem::forget`, so its heap memory is
  never freed and the destructor of its contents never runs
- D) `let b: bool = unsafe { std::mem::transmute(2u8) };` producing a
  `bool` whose byte is neither 0 nor 1 and so is not valid

### Answer

D

### Why

The Reference lists "Producing an invalid value" as undefined, and "A
`bool` value must be `false` (0) or `true` (1)". Producing includes the
assignment itself, so the compiler may assume the byte is 0 or 1 and
optimize accordingly. `u8` to `bool` must go through `b != 0`.

### Why not

- A) Integer overflow is listed under "Behavior not considered
  unsafe": it panics in debug and wraps in release, both defined.
- B) Deadlocks are explicitly "not considered unsafe".
- C) Leaks and "Exiting without calling destructors" are safe; that is
  why `mem::forget` is a safe function.

## rust-L4-01-unsafe-raw-pointers-q05

```yaml
id: rust-L4-01-unsafe-raw-pointers-q05
skill: rust
level: L4
lesson: rust-L4-01-unsafe-raw-pointers
format: predict-output
difficulty: 4
tags: [pointer-arithmetic, add, units]
source: https://doc.rust-lang.org/std/primitive.pointer.html#method.add
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```rust
fn main() {
    let a: [u32; 4] = [10, 20, 30, 40];
    let p = a.as_ptr();
    unsafe {
        let q = p.add(2);
        println!("{} {}", *q, q as usize - p as usize);
    }
}
```

### Answer

`30 8`

### Why

`add` counts in units of `T`: "a `count` of 3 represents a pointer
offset of `3 * size_of::<T>()` bytes". So `p.add(2)` is 8 bytes past
`p` for `u32` and points at `a[2]`. Byte-wise arithmetic needs a cast
to `*const u8` first (or `byte_add`).

### Verified-output

```text
30 8
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L4-01-unsafe-raw-pointers-q06

```yaml
id: rust-L4-01-unsafe-raw-pointers-q06
skill: rust
level: L4
lesson: rust-L4-01-unsafe-raw-pointers
format: mcq
difficulty: 5
tags: [pointer-arithmetic, provenance, wrapping-add]
source: https://doc.rust-lang.org/std/primitive.pointer.html#method.add
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A ring buffer computes `end = start.add(cap + 5)` as a sentinel and
never dereferences it. Is that sound?

### Options

- A) Yes, because a raw pointer that is never dereferenced cannot cause
  undefined behavior, no matter how its address was first computed or used
- B) No: `add` requires the result to stay within the same allocation
  (or one past it), so the call is UB; `wrapping_add` is the safe tool
- C) Yes, as long as `cap + 5` fits in `usize`, because `add` is only
  unsafe when the offset calculation itself would overflow
- D) No, because any pointer arithmetic on memory obtained from `Vec`
  is forbidden, and indices must be used for buffers instead

### Answer

B

### Why

`add`'s safety contract requires "the entire memory range between self
and result" to lie within one allocation, so computing an
out-of-bounds pointer is already UB — the compiler may assume in-bounds
results when optimizing. `wrapping_add` "itself is always safe, but
using the resulting pointer is not", which fits a sentinel that is only
compared.

### Why not

- A) For `add`, the arithmetic itself carries the precondition; no
  dereference is needed for UB.
- C) Overflow is one condition; staying in the allocation is another.
- D) Pointer arithmetic into a `Vec`'s buffer is fine within bounds;
  `Vec` itself uses it.

## rust-L4-01-unsafe-raw-pointers-q07

```yaml
id: rust-L4-01-unsafe-raw-pointers-q07
skill: rust
level: L4
lesson: rust-L4-01-unsafe-raw-pointers
format: fill-blank
difficulty: 4
tags: [unsafe-impl, send, raw-pointers]
source: https://doc.rust-lang.org/book/ch20-01-unsafe-rust.html#implementing-an-unsafe-trait
last-verified: 2026-09-26
status: verified
```

### Stem

`Handle` wraps a raw pointer to a buffer that is only ever used by one
thread at a time. Fill the blank so it can be moved into a thread.

### Code

```rust
use std::thread;

struct Handle(*mut u8);

impl Handle {
    fn read(&self) -> u8 {
        unsafe { *self.0 }
    }
}

// SAFETY: the buffer outlives the Handle and one thread uses it at a time.
____ impl Send for Handle {}

fn main() {
    let mut byte = 7u8;
    let h = Handle(&raw mut byte);
    let v = thread::scope(|s| s.spawn(move || h.read()).join().unwrap());
    println!("{v}");
}
```

### Answer

`unsafe`

### Why

Raw pointers are neither `Send` nor `Sync`, so `Handle` loses both auto
traits. Implementing an unsafe trait is one of the five unsafe
superpowers: `unsafe impl` means "I have checked the invariant the
compiler cannot". The program prints `7`.

### Verified-output

```text
7
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L4-01-unsafe-raw-pointers-q08

```yaml
id: rust-L4-01-unsafe-raw-pointers-q08
skill: rust
level: L4
lesson: rust-L4-01-unsafe-raw-pointers
format: debug-snippet
difficulty: 4
tags: [dangling-pointers, stack-frames]
source: https://doc.rust-lang.org/reference/behavior-considered-undefined.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

This compiles with no lifetime errors, and a quick run may print a
plausible number. What is wrong with it?

### Code

```rust
fn make() -> *const i32 {
    let x = 42;
    &raw const x
}

fn main() {
    let p = make();
    println!("{}", unsafe { *p });
}
```

### Options

- A) Nothing, because `x` is a `Copy` integer, so the pointer keeps its
  own copy of the value alive after `make` returns
- B) Nothing, because raw pointers are exempt from lifetimes and so the
  value stays valid until the pointer itself is dropped
- C) `x` dies when `make` returns, so `*p` reads a dangling pointer: UB,
  whatever the printed value happens to be on a given run
- D) It is only a problem in release builds, because optimizations may
  reuse the stack slot that the debug build leaves untouched

### Answer

C

### Why

Raw pointers carry no lifetime, so the compiler cannot reject returning
one to a local; the obligation moves to whoever dereferences it. After
`make` returns, `x`'s stack slot is dead, and reading through `p` is UB
in every build profile. A plausible output proves nothing — UB
includes "appears to work".

### Why not

- A) A pointer stores an address, not a copy of the value.
- B) The pointer being alive does not keep the pointee alive.
- D) UB does not depend on the profile; any output is luck.

## rust-L4-01-unsafe-raw-pointers-q09

```yaml
id: rust-L4-01-unsafe-raw-pointers-q09
skill: rust
level: L4
lesson: rust-L4-01-unsafe-raw-pointers
format: mcq
difficulty: 3
tags: [safety-docs, unsafe-fn, api-guidelines]
source: https://rust-lang.github.io/api-guidelines/documentation.html
last-verified: 2026-09-26
status: verified
```

### Stem

You add `pub unsafe fn from_parts(ptr: *mut u8, len: usize) -> Buf` to
a library. Where do its preconditions go?

### Options

- A) In a `# Safety` section of the doc comment, listing every
  invariant the caller must uphold for the call to be sound
- B) In a `debug_assert!` at the top of the function, which checks the
  invariants at runtime and replaces written documentation
- C) In the function name, for example `from_parts_unchecked`, since
  `unsafe` names are how Rust records what a caller must ensure
- D) In a `// SAFETY:` comment inside the body, next to the operation
  that depends on the invariant the caller is asked to uphold

### Answer

A

### Why

The API guidelines: "Unsafe functions should be documented with a
"Safety" section that explains all invariants that the caller is
responsible for upholding". Callers cannot read the body before writing
their own `unsafe` block; the contract has to be in the docs, and
clippy's `missing_safety_doc` lint checks for the section.

### Why not

- B) Assertions are a useful extra, but most invariants (pointer
  validity, provenance) cannot be checked at runtime.
- C) Names like `_unchecked` are a convention, not a contract.
- D) `// SAFETY:` comments explain why a *call site* is sound; they do
  not document an `unsafe fn` for its callers.

## rust-L4-01-unsafe-raw-pointers-q10

```yaml
id: rust-L4-01-unsafe-raw-pointers-q10
skill: rust
level: L4
lesson: rust-L4-01-unsafe-raw-pointers
format: predict-output
difficulty: 4
tags: [fat-pointers, slice-pointers, size-of]
source: https://doc.rust-lang.org/std/primitive.pointer.html
last-verified: 2026-09-26
status: verified
```

### Stem

On a 64-bit target, what does this program print?

### Code

```rust
use std::mem::size_of;

fn main() {
    let v = [1u8, 2, 3];
    let s: *const [u8] = &v[..];
    println!(
        "{} {} {}",
        size_of::<*const u8>(),
        size_of::<*const [u8]>(),
        s.len()
    );
}
```

### Answer

`8 16 3`

### Why

A pointer to an unsized type is fat: a raw slice pointer stores the
data address plus the length, just like `&[u8]`. That is why `s.len()`
works on the raw pointer without dereferencing it — the length is
metadata carried in the pointer.

### Verified-output

```text
8 16 3
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L4-01-unsafe-raw-pointers-q11

```yaml
id: rust-L4-01-unsafe-raw-pointers-q11
skill: rust
level: L4
lesson: rust-L4-01-unsafe-raw-pointers
format: what-breaks
difficulty: 4
tags: [transmute, mutable-transmutes, unsafecell]
source: https://doc.rust-lang.org/rustc/lints/listing/deny-by-default.html#mutable-transmutes
last-verified: 2026-09-26
status: verified
```

### Stem

A cache wants to mutate through a shared reference and reaches for
`transmute`. What does rustc do?

### Scenario

```rust
fn bump(x: &i32) {
    let m: &mut i32 = unsafe { std::mem::transmute::<&i32, &mut i32>(x) };
    *m += 1;
}

fn main() {
    let v = 1;
    bump(&v);
    println!("{v}");
}
```

### Options

- A) It compiles and prints `2`, because `transmute` is inside an
  `unsafe` block and so the compiler trusts that the author checked it
- B) It compiles and prints `1`, because `v` is immutable and so the
  write through the transmuted reference is simply discarded
- C) It compiles, then segfaults at `*m += 1`, because `v` sits in
  read-only memory that the operating system refuses to write
- D) It refuses to compile: the deny-by-default `mutable_transmutes`
  lint reports that turning `&T` into `&mut T` is undefined behavior

### Answer

D

### Why

rustc: "transmuting &T to &mut T is undefined behavior, even if the
reference is unused, consider instead using an UnsafeCell". Mutation
through a shared reference is only allowed inside `UnsafeCell` (which
`Cell`, `RefCell`, `Mutex` and atomics are built on).

### Why not

- A) `unsafe` does not silence deny-by-default lints about known UB.
- B) The program never gets to run.
- C) The failure is at compile time; at runtime it would be UB, which
  has no guaranteed symptom.

### Verified-output

```text
error: transmuting &T to &mut T is undefined behavior, even if the reference is unused, consider instead using an UnsafeCell
 --> rust-L4-01-unsafe-raw-pointers-q11.rs:2:32
  |
2 |     let m: &mut i32 = unsafe { std::mem::transmute::<&i32, &mut i32>(x) };
  |                                ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
  |
  = note: `#[deny(mutable_transmutes)]` on by default

error: aborting due to 1 previous error
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L4-01-unsafe-raw-pointers-q12

```yaml
id: rust-L4-01-unsafe-raw-pointers-q12
skill: rust
level: L4
lesson: rust-L4-01-unsafe-raw-pointers
format: mcq
difficulty: 4
tags: [maybeuninit, uninitialized-memory]
source: https://doc.rust-lang.org/std/mem/union.MaybeUninit.html
last-verified: 2026-09-26
status: verified
```

### Stem

An FFI call fills a caller-provided `[u8; 4096]` buffer. Which way of
allocating that buffer uninitialized is sound?

### Options

- A) `let buf: [u8; 4096] = unsafe { std::mem::uninitialized() };`,
  since bytes have no invalid bit patterns and can hold any value
- B) `let mut buf = [const { MaybeUninit::<u8>::uninit() }; 4096];`,
  pass `buf.as_mut_ptr()`, and read only what the call wrote
- C) `let buf: [u8; 4096] = unsafe { MaybeUninit::uninit().assume_init()
  };`, since every bit pattern is a valid `u8` so nothing can go wrong
- D) `let mut buf = Vec::with_capacity(4096); unsafe { buf.set_len(4096) }`
  so the buffer has its full length before the call fills it

### Answer

B

### Why

Uninitialized memory "is also implicitly invalid for any type that has
a restricted set of valid values", and even for `u8` reading it is UB
outside unions. `MaybeUninit<T>` is the union-based type for this: it
holds possibly-uninitialized bytes, and you assume initialization only
for the part the FFI call reported writing. `mem::uninitialized` has
been deprecated since 1.39 in its favor.

### Why not

- A) Deprecated since 1.39 ("use `mem::MaybeUninit` instead"), and an
  uninitialized `u8` is still not a valid initialized `u8`.
- C) `assume_init` on memory nothing has written is UB for integers
  too; the `MaybeUninit` docs call this out explicitly.
- D) `set_len` over uninitialized elements breaks `Vec`'s invariant
  that `len` elements are initialized.
