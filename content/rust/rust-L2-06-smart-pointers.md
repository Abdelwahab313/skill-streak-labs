---
lesson: rust-L2-06-smart-pointers
title: Box, Rc & RefCell
skill: rust
track: memory-unsafe-internals
level: L2
status: verified
version-pin: "Rust 1.98 (edition 2024)"
question-count: 12
updated: 2026-09-26
---

## rust-L2-06-smart-pointers-q01

```yaml
id: rust-L2-06-smart-pointers-q01
skill: rust
level: L2
lesson: rust-L2-06-smart-pointers
format: debug-snippet
difficulty: 2
tags: [box, recursive-types, e0072]
source: https://doc.rust-lang.org/book/ch15-01-box.html
last-verified: 2026-09-26
status: verified
```

### Stem

rustc reports ``error[E0072]: recursive type `List` has infinite size``.
Why, and what is the fix?

### Code

```rust
enum List {
    Cons(i32, List),
    Nil,
}

fn main() {}
```

### Options

- A) Enums cannot refer to themselves in any form, so the list has to be
  rewritten as a struct holding a `Vec<i32>` of the values
- B) A `List` would contain a whole `List` inline, so its size is
  unbounded; `Cons(i32, Box<List>)` stores a fixed-size pointer instead
- C) The `Nil` variant has no data, so the compiler cannot pick a size
  for the enum until `Nil` is given a payload of type `i32`
- D) The enum is missing `#[derive(Sized)]`, which recursive types need
  so that the compiler computes their size lazily at runtime

### Answer

B

### Why

To size `List`, the compiler needs the size of `Cons`, which contains a
`List`, which contains a `Cons`... A `Box<List>` is a pointer whose size
is known regardless of what it points to, which breaks the cycle —
rustc's help suggests exactly this indirection.

### Why not

- A) Recursive enums are fine with indirection; this is the Book's cons
  list.
- C) Unit variants are normal; the problem is the inline recursion in
  `Cons`.
- D) `Sized` cannot be derived; sizes are always computed at compile
  time.

## rust-L2-06-smart-pointers-q02

```yaml
id: rust-L2-06-smart-pointers-q02
skill: rust
level: L2
lesson: rust-L2-06-smart-pointers
format: predict-output
difficulty: 2
tags: [rc, strong-count]
source: https://doc.rust-lang.org/book/ch15-04-rc.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```rust
use std::rc::Rc;

fn main() {
    let a = Rc::new(5);
    let n1 = Rc::strong_count(&a);
    let _b = Rc::clone(&a);
    let n2;
    {
        let _c = Rc::clone(&a);
        n2 = Rc::strong_count(&a);
    }
    let n3 = Rc::strong_count(&a);
    println!("{n1} {n2} {n3}");
}
```

### Answer

`1 3 2`

### Why

Each `Rc::clone` adds a strong reference to the same allocation (1 → 2
→ 3), and dropping `_c` at the end of the inner block decrements it back
to 2. The value is freed only when the count reaches 0.

## rust-L2-06-smart-pointers-q03

```yaml
id: rust-L2-06-smart-pointers-q03
skill: rust
level: L2
lesson: rust-L2-06-smart-pointers
format: predict-output
difficulty: 3
tags: [refcell, runtime-borrow-check, panic]
source: https://doc.rust-lang.org/book/ch15-05-interior-mutability.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

What happens when this program is compiled and run?

### Code

```rust
use std::cell::RefCell;

fn main() {
    let log = RefCell::new(Vec::new());
    let mut first = log.borrow_mut();
    let mut second = log.borrow_mut();
    first.push(1);
    second.push(2);
}
```

### Options

- A) It fails to compile with E0499, because two mutable borrows of
  `log` are live at the same time within one scope
- B) It runs and leaves `[1, 2]` in the vector, because `RefCell` lets
  any number of mutable borrows exist at once safely
- C) It compiles, then panics at the second `borrow_mut` with the
  message "RefCell already borrowed"
- D) It compiles, then blocks forever at the second `borrow_mut`,
  waiting for the first guard to be dropped by the thread

### Answer

C

### Why

`RefCell` moves borrow checking to runtime: `borrow_mut` takes `&self`,
so the compiler sees no conflict, but the cell tracks active borrows and
panics when a second mutable borrow is requested while `first` is alive.
rustc 1.98 prints `RefCell already borrowed`.

### Why not

- A) Both calls borrow `log` *immutably* (`&self`); the exclusivity
  check happens inside `RefCell` at runtime.
- B) `RefCell` enforces the same rules as references — just later.
- D) That is a `Mutex` held twice on one thread; `RefCell` never blocks,
  it panics.

## rust-L2-06-smart-pointers-q04

```yaml
id: rust-L2-06-smart-pointers-q04
skill: rust
level: L2
lesson: rust-L2-06-smart-pointers
format: mcq
difficulty: 2
tags: [rc, arc, send]
source: https://doc.rust-lang.org/std/rc/index.html
last-verified: 2026-09-26
status: verified
```

### Stem

`thread::spawn(move || println!("{a}"))` with `a: Rc<i32>` fails:
``error[E0277]: `Rc<i32>` cannot be sent between threads safely``. Why is
`Rc` not `Send`?

### Options

- A) Its reference count is updated with non-atomic operations, so two
  threads cloning or dropping it at once would race on the count
- B) Its inner value is stored on the stack of the thread that created
  it, so another thread would read a stack frame that no longer exists
- C) It holds a lock on its value that is tied to the creating thread,
  so another thread would deadlock while trying to reach the value
- D) It is `!Send` only for `Copy` payloads like `i32`, since those
  could be copied out without updating the reference count

### Answer

A

### Why

`Rc` keeps its counts as plain integers for speed. If clones lived on
two threads, concurrent increments/decrements could lose updates and
free the value early — a data race. `Arc` uses atomic counts and is
`Send + Sync` when `T: Send + Sync`.

### Why not

- B) `Rc` allocates its value (and counts) on the heap.
- C) `Rc` has no lock at all; locking is `Mutex`'s job.
- D) `Rc<T>` is `!Send` for every `T`; the payload type does not matter.

## rust-L2-06-smart-pointers-q05

```yaml
id: rust-L2-06-smart-pointers-q05
skill: rust
level: L2
lesson: rust-L2-06-smart-pointers
format: debug-snippet
difficulty: 2
tags: [rc, e0596, interior-mutability]
source: https://doc.rust-lang.org/book/ch15-04-rc.html
last-verified: 2026-09-26
status: verified
```

### Stem

rustc reports ``error[E0596]: cannot borrow data in an `Rc` as
mutable``. Several owners need to append to the vector. What is the
fix?

### Code

```rust
use std::rc::Rc;

fn main() {
    let shared = Rc::new(vec![1, 2]);
    shared.push(3);
}
```

### Options

- A) Declare `let mut shared`, because a mutable binding lets
  `Rc` hand out a `&mut` to its contents through `DerefMut`
- B) Call `Rc::clone(&shared).push(3)`, because a fresh clone owns its
  own copy of the vector and may therefore modify it freely
- C) Replace `Rc` with `Box`, because `Box` supports shared ownership
  among several variables and also allows mutation through it
- D) Store `Rc<RefCell<Vec<i32>>>` and call `shared.borrow_mut().push(3)`,
  moving the exclusivity check to runtime

### Answer

D

### Why

`Rc` gives shared ownership, and shared means read-only: it implements
`Deref` but not `DerefMut` (rustc's help says so). Interior mutability
via `RefCell` restores mutation with runtime-checked exclusive borrows —
the `Rc<RefCell<T>>` pattern for multiple owners that mutate.

### Why not

- A) Binding mutability cannot add `DerefMut` to `Rc`.
- B) `Rc::clone` copies the pointer, not the vector, and yields the same
  shared, read-only access.
- C) `Box` has exactly one owner; it cannot be shared.

## rust-L2-06-smart-pointers-q06

```yaml
id: rust-L2-06-smart-pointers-q06
skill: rust
level: L2
lesson: rust-L2-06-smart-pointers
format: fill-blank
difficulty: 2
tags: [rc-refcell, interior-mutability]
source: https://doc.rust-lang.org/book/ch15-05-interior-mutability.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so both owners can push and the program prints
`[1, 2, 3]`.

### Code

```rust
use std::cell::RefCell;
use std::rc::Rc;

fn main() {
    let shared = Rc::new(____::new(vec![1, 2]));
    let other = Rc::clone(&shared);
    other.borrow_mut().push(3);
    println!("{:?}", shared.borrow());
}
```

### Answer

`RefCell`

### Why

`Rc<RefCell<T>>` combines multiple ownership (`Rc`) with interior
mutability (`RefCell`). Both handles point at the same cell, so the push
through `other` is visible through `shared`.

## rust-L2-06-smart-pointers-q07

```yaml
id: rust-L2-06-smart-pointers-q07
skill: rust
level: L2
lesson: rust-L2-06-smart-pointers
format: predict-output
difficulty: 2
tags: [weak, upgrade, rc]
source: https://doc.rust-lang.org/book/ch15-06-reference-cycles.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```rust
use std::rc::{Rc, Weak};

fn main() {
    let leaf = Rc::new(5);
    let w: Weak<i32> = Rc::downgrade(&leaf);
    println!("{:?}", w.upgrade());
    drop(leaf);
    println!("{:?}", w.upgrade());
}
```

### Answer

```
Some(5)
None
```

### Why

A `Weak` does not keep the value alive: it adds to the weak count, not
the strong count. `upgrade` returns `Some(Rc<T>)` while a strong
reference exists; after the only `Rc` is dropped the value is freed and
`upgrade` returns `None`.

## rust-L2-06-smart-pointers-q08

```yaml
id: rust-L2-06-smart-pointers-q08
skill: rust
level: L2
lesson: rust-L2-06-smart-pointers
format: what-breaks
difficulty: 3
tags: [reference-cycles, memory-leak, weak]
source: https://doc.rust-lang.org/book/ch15-06-reference-cycles.html
last-verified: 2026-09-26
status: verified
```

### Stem

A tree PR gives each child a strong pointer back to its parent. What
goes wrong when the tree is dropped?

### Scenario

```rust
struct Node {
    value: i32,
    parent: RefCell<Option<Rc<Node>>>,
    children: RefCell<Vec<Rc<Node>>>,
}
```

Parents hold their children with `Rc`, and each child's `parent` is set
to `Rc::clone(&parent)`.

### Options

- A) The compiler rejects the struct with E0072, because a `Node` holding
  `Rc<Node>` in two fields makes the type infinitely sized
- B) The program panics with "RefCell already borrowed" when the parent
  is dropped, because each child still borrows the parent's cell
- C) Nothing is freed: parent and child keep each other's strong count
  above zero, so neither is dropped — a silent memory leak
- D) The child is dropped twice, once by its parent's `Vec` and once by
  its own `parent` field, causing a double free at runtime

### Answer

C

### Why

`Rc` frees a value only when its strong count reaches 0. A parent→child
`Rc` plus a child→parent `Rc` forms a cycle, so after the outer handles
go away each node still has a strong count of 1 and is never dropped.
Rust does not guarantee leak freedom; the fix is `parent:
RefCell<Weak<Node>>`.

### Why not

- A) `Rc<Node>` is a pointer, so the type has a finite size.
- B) No `RefCell` borrow is active during drop; nothing panics.
- D) `Rc` counting prevents double frees; the failure mode is the
  opposite — no free at all.

## rust-L2-06-smart-pointers-q09

```yaml
id: rust-L2-06-smart-pointers-q09
skill: rust
level: L2
lesson: rust-L2-06-smart-pointers
format: mcq
difficulty: 2
tags: [refcell, borrow-checking]
source: https://doc.rust-lang.org/book/ch15-05-interior-mutability.html
last-verified: 2026-09-26
status: verified
```

### Stem

What is the essential difference between `&mut T` and a
`RefCell<T>`'s `borrow_mut()`?

### Options

- A) The same borrow rules apply, but `&mut T` is checked at compile
  time while `RefCell` checks them at runtime and panics
- B) `RefCell` relaxes the rules, allowing several simultaneous
  `&mut T` borrows as long as the program uses one thread
- C) `&mut T` is checked at runtime by a hidden counter, while `RefCell`
  moves that check to compile time for extra speed
- D) `RefCell` locks the value with an OS mutex, while `&mut T` relies on
  the scheduler to avoid running two writers at once

### Answer

A

### Why

`RefCell<T>` enforces exactly the reference rules — many readers or one
writer — but tracks active borrows at runtime. Breaking them compiles
and then panics. It is for patterns the compiler cannot prove safe,
such as mutation behind a shared `&self`.

### Why not

- B) The rules are identical; only when they are checked differs.
- C) Reversed: references carry no runtime state.
- D) `RefCell` uses a plain counter and is `!Sync`; it never locks.

## rust-L2-06-smart-pointers-q10

```yaml
id: rust-L2-06-smart-pointers-q10
skill: rust
level: L2
lesson: rust-L2-06-smart-pointers
format: predict-output
difficulty: 2
tags: [box, size-of, heap]
source: https://doc.rust-lang.org/book/ch15-01-box.html
last-verified: 2026-09-26
status: verified
```

### Stem

On a 64-bit Linux target (aarch64, as tested), what does this print?

### Code

```rust
use std::mem::size_of;

fn main() {
    println!("{} {}", size_of::<[u8; 1000]>(), size_of::<Box<[u8; 1000]>>());
}
```

### Options

- A) `1000 1000`, because a `Box` stores its contents inline and only
  records that the value is owned by the box
- B) `1000 1008`, because a `Box` stores the array inline plus a pointer
  back to the allocator that must free it
- C) `8 8`, because arrays larger than a page are silently moved to the
  heap and represented by a pointer in both cases
- D) `1000 8`, because the array is stored inline while a `Box` is one
  pointer to a heap allocation holding the array

### Answer

D

### Why

`[u8; 1000]` is 1000 bytes wherever it lives. `Box<T>` for a sized `T`
is a single pointer (8 bytes on 64-bit) to heap memory that holds the
`T`. That is why boxing lets large values be moved cheaply: only the
pointer is copied.

### Why not

- A) The contents are on the heap; the box itself is only the pointer.
- B) `Box` uses the global allocator implicitly and stores no allocator
  handle for it.
- C) Rust never moves values to the heap behind your back; arrays are
  plain values.

## rust-L2-06-smart-pointers-q11

```yaml
id: rust-L2-06-smart-pointers-q11
skill: rust
level: L2
lesson: rust-L2-06-smart-pointers
format: mcq
difficulty: 2
tags: [rc-clone, conventions]
source: https://doc.rust-lang.org/book/ch15-04-rc.html
last-verified: 2026-09-26
status: verified
```

### Stem

A reviewer asks you to write `Rc::clone(&config)` instead of
`config.clone()` for an `Rc<Config>`. What does the convention buy?

### Options

- A) Speed, because `config.clone()` deep-copies the `Config` while
  `Rc::clone` only increments the reference count
- B) Readability: both only bump the count, and the explicit form marks
  it as cheap, apart from real deep-copying clones
- C) Safety, because `config.clone()` bypasses the reference count and
  may free the `Config` while other owners still use it
- D) Thread safety, because `Rc::clone` uses atomic increments while
  the method-call form uses plain non-atomic arithmetic

### Answer

B

### Why

On an `Rc`, `config.clone()` resolves to the same `Clone` impl as
`Rc::clone`: it copies the pointer and increments the count. The Book's
convention makes reference-count clones visually distinct, so a
performance review can skip them and focus on deep copies.

### Why not

- A) Method syntax on an `Rc<T>` picks `Rc`'s `Clone` impl first; no
  deep copy happens.
- C) Both forms go through the same impl; neither bypasses counting.
- D) `Rc` is never atomic; `Arc` is the atomic variant.

## rust-L2-06-smart-pointers-q12

```yaml
id: rust-L2-06-smart-pointers-q12
skill: rust
level: L2
lesson: rust-L2-06-smart-pointers
format: predict-output
difficulty: 2
tags: [cell, interior-mutability]
source: https://doc.rust-lang.org/std/cell/index.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```rust
use std::cell::Cell;

fn main() {
    let c = Cell::new(1);
    let r1 = &c;
    let r2 = &c;
    r1.set(r2.get() + 10);
    println!("{}", c.get());
}
```

### Answer

`11`

### Why

`Cell<T>` provides interior mutability by moving values in and out:
`get` copies the value out (for `Copy` types) and `set` replaces it,
both through a shared reference. It never hands out references to the
inside, so it needs no borrow tracking and cannot panic.
