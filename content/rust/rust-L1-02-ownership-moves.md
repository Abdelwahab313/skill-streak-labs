---
lesson: rust-L1-02-ownership-moves
title: Ownership, moves & Copy
skill: rust
track: ownership-borrowing
level: L1
status: verified
version-pin: "Rust 1.98 (edition 2024)"
question-count: 12
updated: 2026-09-26
---

## rust-L1-02-ownership-moves-q01

```yaml
id: rust-L1-02-ownership-moves-q01
skill: rust
level: L1
lesson: rust-L1-02-ownership-moves
format: debug-snippet
difficulty: 1
tags: [move, e0382, clone]
source: https://doc.rust-lang.org/book/ch04-01-what-is-ownership.html
last-verified: 2026-09-26
status: verified
```

### Stem

rustc rejects this with `` error[E0382]: borrow of moved value: `s1` ``.
Which change to line 3 gives `s2` its own independent `String` while
keeping `s1` usable?

### Code

```rust
fn main() {
    let s1 = String::from("hello");
    let s2 = s1;
    println!("{s1}, world");
    println!("{s2}");
}
```

### Options

- A) Declare `let mut s1` so that `s1` keeps a writable copy of the
  string after the assignment on line 3
- B) Replace line 3 with `let s2 = *s1;` to copy the characters out of
  the `String` into `s2`
- C) Replace line 3 with `let s2 = s1.clone();` so `s2` owns its own
  heap copy of the data
- D) Replace line 3 with `let s2 = s1.copy();` to request the
  implicit bitwise copy explicitly

### Answer

C

### Why

`let s2 = s1;` moves the `String`: the pointer, length and capacity are
copied and `s1` is invalidated so only one owner will free the heap
buffer. `clone()` makes a deep copy, giving each variable its own
buffer — rustc's help line suggests exactly this.

### Why not

- A) Mutability does not change move semantics; a `mut` binding is moved
  from just the same.
- B) `*s1` derefs to `str`, an unsized type that cannot be bound by
  value — the C++ "copy constructor via dereference" model does not
  apply.
- D) `Copy` has no method to call, and `String` is not `Copy` anyway —
  a bitwise copy of its pointer would cause a double free.

## rust-L1-02-ownership-moves-q02

```yaml
id: rust-L1-02-ownership-moves-q02
skill: rust
level: L1
lesson: rust-L1-02-ownership-moves
format: mcq
difficulty: 2
tags: [move, heap, string-layout]
source: https://doc.rust-lang.org/book/ch04-01-what-is-ownership.html
last-verified: 2026-09-26
status: verified
```

### Stem

At runtime, what does `let s2 = s1;` actually copy when `s1` is a
`String` holding 1 MB of text?

### Options

- A) The three-word header (pointer, length, capacity); the heap buffer
  stays put and `s1` is no longer usable
- B) The whole 1 MB buffer into a fresh allocation, the way a C++
  `std::string` copy constructor does
- C) Nothing at all; `s2` becomes an alias that shares the header and
  the buffer with `s1` through a hidden reference
- D) The header plus a reference-count increment, so both names stay
  valid until the count drops to zero

### Answer

A

### Why

A move copies only the stack part of the `String` — pointer, length,
capacity — and never the heap data. Rust then treats `s1` as invalid, so
there is exactly one owner to free the buffer and no double free.

### Why not

- B) That is C++ copy semantics (or Rust's explicit `clone()`); moves
  never deep-copy.
- C) No alias remains: the compiler forbids any later use of `s1`, which
  is what makes it a move rather than a borrow.
- D) Reference counting is `Rc`/`Arc`, an opt-in type; plain `String`
  has a single owner.

## rust-L1-02-ownership-moves-q03

```yaml
id: rust-L1-02-ownership-moves-q03
skill: rust
level: L1
lesson: rust-L1-02-ownership-moves
format: predict-output
difficulty: 2
tags: [copy, arrays]
source: https://doc.rust-lang.org/std/marker/trait.Copy.html
last-verified: 2026-09-26
status: verified
```

### Stem

Does this compile, and if so what does it print?

### Code

```rust
fn main() {
    let a = [1, 2, 3];
    let b = a;
    println!("{:?} {:?}", a, b);
}
```

### Answer

`[1, 2, 3] [1, 2, 3]`

### Why

`[T; N]` implements `Copy` whenever `T: Copy`, and `i32` is `Copy`, so
`let b = a;` copies the three integers and `a` stays valid. Swap the
element type for `String` and the same line becomes a move.

## rust-L1-02-ownership-moves-q04

```yaml
id: rust-L1-02-ownership-moves-q04
skill: rust
level: L1
lesson: rust-L1-02-ownership-moves
format: debug-snippet
difficulty: 1
tags: [move, function-arguments, borrowing]
source: https://doc.rust-lang.org/book/ch04-01-what-is-ownership.html
last-verified: 2026-09-26
status: verified
```

### Stem

This fails with E0382 at the last `println!`. The function only needs
to read the string. What is the idiomatic fix?

### Code

```rust
fn takes_ownership(s: String) {
    println!("{s}");
}

fn main() {
    let s = String::from("hi");
    takes_ownership(s);
    println!("{s}");
}
```

### Options

- A) Call `takes_ownership(s.clone())` at every call site so that the
  caller keeps its original string after the call
- B) Mark the parameter `mut s: String` so the function gives the value
  back to the caller when it returns
- C) Add `#[derive(Copy)]` above `main` so that `String` arguments are
  copied into functions implicitly
- D) Change the parameter to `s: &str` and call `takes_ownership(&s)`
  so the function only borrows the text

### Answer

D

### Why

Passing a value to a function moves it exactly like assignment does. A
read-only function should borrow: `&str` (or `&String`) lends the data
for the call and the caller keeps ownership. rustc's note says the same:
"consider changing this parameter type ... to borrow instead".

### Why not

- A) Compiles, but pays an allocation and copy per call for data the
  function only reads — rustc offers it only "if the performance cost
  is acceptable".
- B) `mut` on a parameter only makes the local binding writable; the
  value is still dropped at the end of the function.
- C) `derive` applies to your own type definitions, and `String` owns a
  heap buffer, so it can never be `Copy`.

## rust-L1-02-ownership-moves-q05

```yaml
id: rust-L1-02-ownership-moves-q05
skill: rust
level: L1
lesson: rust-L1-02-ownership-moves
format: mcq
difficulty: 1
tags: [drop, scope, raii]
source: https://doc.rust-lang.org/book/ch04-01-what-is-ownership.html
last-verified: 2026-09-26
status: verified
```

### Stem

When is the heap buffer of a `String` owned by a local variable
freed, assuming it is never moved?

### Options

- A) When a background garbage collector later finds no remaining
  references to the buffer
- B) At the closing brace of the variable's scope, when Rust calls
  `drop` for the owner automatically
- C) When the program calls `free(s)` or `std::mem::forget(s)`
  explicitly before leaving the function
- D) When the process exits, since the allocator reclaims all heap
  memory for the program at that point

### Answer

B

### Why

Ownership rule 3: when the owner goes out of scope, the value is
dropped. Rust inserts the `drop` call at the closing brace, so heap
memory is freed deterministically without a GC — the RAII pattern.

### Why not

- A) Rust has no tracing garbage collector.
- C) `forget` does the opposite (it leaks), and there is no user-facing
  `free` for owned values; `drop(s)` exists but is optional.
- D) That describes a leak; drop happens at scope end, long before exit.

## rust-L1-02-ownership-moves-q06

```yaml
id: rust-L1-02-ownership-moves-q06
skill: rust
level: L1
lesson: rust-L1-02-ownership-moves
format: predict-output
difficulty: 2
tags: [drop-order, drop-trait]
source: https://doc.rust-lang.org/reference/destructors.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print, line by line?

### Code

```rust
struct Noisy(&'static str);

impl Drop for Noisy {
    fn drop(&mut self) {
        println!("drop {}", self.0);
    }
}

fn main() {
    let _a = Noisy("a");
    let _b = Noisy("b");
    println!("end");
}
```

### Answer

```
end
drop b
drop a
```

### Why

Locals are dropped when their scope ends, in reverse order of
declaration (Reference, "Drop scopes"). Later values may borrow from
earlier ones, so tearing down newest-first keeps every borrow valid.
Struct *fields*, by contrast, drop in declaration order.

## rust-L1-02-ownership-moves-q07

```yaml
id: rust-L1-02-ownership-moves-q07
skill: rust
level: L1
lesson: rust-L1-02-ownership-moves
format: fill-blank
difficulty: 1
tags: [copy, derive]
source: https://doc.rust-lang.org/std/marker/trait.Copy.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so `p` is still usable after `let q = p;`.

### Code

```rust
#[derive(Debug, Clone, ____)]
struct Point {
    x: i32,
    y: i32,
}

fn main() {
    let p = Point { x: 1, y: 2 };
    let q = p;
    println!("{p:?} {q:?}");
}
```

### Answer

`Copy`

### Why

With `Copy`, assignment duplicates the bits and the source stays valid;
without it the assignment is a move. `Copy` requires `Clone` as a
supertrait (already derived here) and every field to be `Copy` — true
for two `i32`s.

## rust-L1-02-ownership-moves-q08

```yaml
id: rust-L1-02-ownership-moves-q08
skill: rust
level: L1
lesson: rust-L1-02-ownership-moves
format: debug-snippet
difficulty: 2
tags: [copy, e0204, derive]
source: https://doc.rust-lang.org/std/marker/trait.Copy.html
last-verified: 2026-09-26
status: verified
```

### Stem

rustc says `error[E0204]: the trait `Copy` cannot be implemented for
this type`, pointing at `name`. Why?

### Code

```rust
#[derive(Clone, Copy)]
struct User {
    id: u64,
    name: String,
}

fn main() {}
```

### Options

- A) `String` is not `Copy`, and a type can be `Copy` only when every
  one of its fields is `Copy`
- B) `Copy` has to be listed before `Clone` inside the derive, because
  `Clone` is implemented in terms of `Copy`
- C) Structs with named fields cannot be `Copy`; only tuple structs and
  unit structs are eligible for the derive
- D) `u64` is too large to copy implicitly, so the compiler refuses
  `Copy` for the struct as a whole

### Answer

A

### Why

`Copy` is a plain bitwise copy. Bit-copying a `String` would duplicate
its heap pointer and lead to a double free, so `String` is `Clone` but
not `Copy` — and a struct can be `Copy` only if all its components are.
Drop the `Copy` derive and call `.clone()` where a duplicate is needed.

### Why not

- B) Derive order is irrelevant; the dependency is the other way round
  (`Copy: Clone`).
- C) `#[derive(Copy, Clone)] struct Point { x: i32, y: i32 }` is the std
  docs' own example.
- D) Every integer type is `Copy`, including `u128`; size is not the
  criterion.

## rust-L1-02-ownership-moves-q09

```yaml
id: rust-L1-02-ownership-moves-q09
skill: rust
level: L1
lesson: rust-L1-02-ownership-moves
format: predict-output
difficulty: 1
tags: [move, return-values]
source: https://doc.rust-lang.org/book/ch04-01-what-is-ownership.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```rust
fn add_world(mut s: String) -> String {
    s.push_str(" world");
    s
}

fn main() {
    let s = String::from("hello");
    let s = add_world(s);
    println!("{s}");
}
```

### Answer

`hello world`

### Why

The `String` moves into `add_world`, which owns it and may mutate it
(`mut` on the parameter binding), then moves it back out as the return
value. Shadowing `s` with the result gives the caller ownership again —
passing ownership in and out is legal, just clumsier than `&mut String`.

## rust-L1-02-ownership-moves-q10

```yaml
id: rust-L1-02-ownership-moves-q10
skill: rust
level: L1
lesson: rust-L1-02-ownership-moves
format: mcq
difficulty: 2
tags: [move, loops, e0382]
source: https://doc.rust-lang.org/error_codes/E0382.html
last-verified: 2026-09-26
status: verified
```

### Stem

`let s = String::from("job");` followed by
`for _ in 0..2 { consume(s); }` with `fn consume(s: String)` is rejected:
"value moved here, in previous iteration of loop". What is the
compiler reasoning about?

### Options

- A) Loop bodies may not call functions that take owned arguments,
  since loops can be unrolled by the optimizer
- B) `s` was declared outside the loop, and outer variables are
  read-only inside a `for` body unless marked `mut`
- C) The range `0..2` borrows `s` for the whole duration of the loop,
  which conflicts with moving it into `consume` on each pass
- D) The first iteration moves `s` into `consume`, so the second
  iteration would be using a value it no longer owns

### Answer

D

### Why

The borrow checker reasons about every path, including the back edge of
the loop. After iteration 1 the value lives in `consume` (and is dropped
there), so iteration 2 would use a moved value. Borrow instead
(`consume(&s)` with `&str`), or clone inside the loop.

### Why not

- A) Owned arguments are fine in loops as long as each iteration moves a
  fresh value.
- B) Mutability is not the issue; reading an outer variable in a loop
  is fine — moving it twice is not.
- C) The range is an independent value and never borrows `s`.

## rust-L1-02-ownership-moves-q11

```yaml
id: rust-L1-02-ownership-moves-q11
skill: rust
level: L1
lesson: rust-L1-02-ownership-moves
format: debug-snippet
difficulty: 2
tags: [move, indexing, e0507]
source: https://doc.rust-lang.org/error_codes/E0507.html
last-verified: 2026-09-26
status: verified
```

### Stem

rustc reports `` error[E0507]: cannot move out of index of `Vec<String>` ``
for this code. Which change fixes it while still printing `a`?

### Code

```rust
fn main() {
    let v = vec![String::from("a"), String::from("b")];
    let first = v[0];
    println!("{first}");
}
```

### Options

- A) Declare `let mut v`, since a `Vec` has to be mutable before any of
  its elements can be moved out
- B) Write `let first = &v[0];` so `first` borrows the element in place
  instead of taking ownership
- C) Write `let first = v.get(0);` so indexing returns the owned
  `String` without panicking on a miss
- D) Annotate `let first: String = v[0];` so the compiler knows which
  owned type to move out of the vector

### Answer

B

### Why

`v[0]` is a place inside the vector; moving a `String` out would leave a
hole the `Vec` still owns and would later drop. Borrowing with `&v[0]`
reads it in place (rustc suggests exactly this), and `v.remove(0)` or
`swap_remove` are the ways to take ownership.

### Why not

- A) Mutability does not permit leaving a hole; `mut v` gets the same
  E0507.
- C) `get` returns `Option<&String>` — a borrow, not an owned `String`
  — so the stated reason is wrong and `{first}` would not print `a`.
- D) The annotation just restates the move that is illegal.

## rust-L1-02-ownership-moves-q12

```yaml
id: rust-L1-02-ownership-moves-q12
skill: rust
level: L1
lesson: rust-L1-02-ownership-moves
format: mcq
difficulty: 2
tags: [copy, clone]
source: https://doc.rust-lang.org/std/marker/trait.Copy.html
last-verified: 2026-09-26
status: verified
```

### Stem

A teammate asks why `i32` values can be used after `let b = a;` but
`Vec<i32>` values cannot. Which distinction explains it?

### Options

- A) `i32` lives on the stack and `Vec<i32>` lives on the heap, and
  only heap-allocated values are moved by a plain assignment
- B) `i32` values are immutable while `Vec<i32>` values are mutable,
  and only mutable values move on assignment
- C) `i32` implements `Copy`, an implicit bitwise duplicate; `Vec` only
  implements `Clone`, which must be called explicitly
- D) Small values are copied under a size threshold chosen by the
  optimizer, and larger ones are moved to save time

### Answer

C

### Why

Assignment moves by default; types that implement `Copy` are duplicated
bitwise instead, and `Copy` cannot be customized. `Vec` owns a heap
buffer (it implements `Drop`), so it can only offer `Clone`, an explicit
and potentially expensive `.clone()` call.

### Why not

- A) A `Vec`'s header is on the stack too; stack vs heap is not what
  decides — a stack-only struct without `Copy` still moves.
- B) Mutability is a property of bindings, not values, and does not
  affect move semantics.
- D) Moves and copies are decided by the type system at compile time,
  not by an optimizer size heuristic.
