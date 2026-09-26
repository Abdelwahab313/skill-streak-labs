---
lesson: rust-L2-04-closures-iterators
title: Closures & iterators
skill: rust
track: types-traits
level: L2
status: verified
version-pin: "Rust 1.98 (edition 2024)"
question-count: 12
updated: 2026-09-26
---

## rust-L2-04-closures-iterators-q01

```yaml
id: rust-L2-04-closures-iterators-q01
skill: rust
level: L2
lesson: rust-L2-04-closures-iterators
format: predict-output
difficulty: 2
tags: [lazy-iterators, map, must-use]
source: https://doc.rust-lang.org/book/ch13-02-iterators.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

What does this program print?

### Code

```rust
fn main() {
    let v = vec![1, 2, 3];
    v.iter().map(|x| {
        println!("saw {x}");
        x * 2
    });
    println!("done");
}
```

### Answer

`done` (only that line; rustc also warns "iterators are lazy and do
nothing unless consumed")

### Why

`map` is an adapter: it builds a `Map` value and calls the closure only
when something pulls items with `next`. Nothing consumes it here, so the
closure never runs. Use `for x in &v { ... }` for side effects, or end
the chain with a consumer like `collect` or `for_each`.

## rust-L2-04-closures-iterators-q02

```yaml
id: rust-L2-04-closures-iterators-q02
skill: rust
level: L2
lesson: rust-L2-04-closures-iterators
format: debug-snippet
difficulty: 2
tags: [into-iter, for-loops, e0382]
source: https://doc.rust-lang.org/book/ch13-02-iterators.html
last-verified: 2026-09-26
status: verified
```

### Stem

rustc reports ``error[E0382]: borrow of moved value: `v` `` —
"`v` moved due to this implicit call to `.into_iter()`". What is the
fix?

### Code

```rust
fn main() {
    let v = vec![String::from("a"), String::from("b")];
    for s in v {
        println!("{s}");
    }
    println!("{}", v.len());
}
```

### Options

- A) Loop over `&v` so the loop calls `into_iter` on a reference and
  yields `&String` items, leaving `v` owned by `main`
- B) Loop over `v.clone().iter()` so the loop consumes a copy, since a
  `for` loop always moves whatever collection it is given
- C) Call `v.len()` before the loop, because a `for` loop drops its
  collection when it ends and the length is lost after that
- D) Declare `let mut v`, because a `for` loop needs a mutable
  collection before it can iterate over its elements

### Answer

A

### Why

`for x in expr` calls `IntoIterator::into_iter(expr)`. On a `Vec` that
consumes the vector and yields owned items; on `&Vec` it yields shared
references and leaves the vector intact. rustc's help line suggests
`for s in &v`.

### Why not

- B) Cloning the whole vector to iterate it wastes an allocation per
  element, and `v.clone().iter()` borrows a temporary; the premise that
  loops always move is wrong.
- C) Reordering hides the move instead of avoiding it; any later use
  would still fail.
- D) Mutability does not stop `into_iter(self)` from taking ownership.

## rust-L2-04-closures-iterators-q03

```yaml
id: rust-L2-04-closures-iterators-q03
skill: rust
level: L2
lesson: rust-L2-04-closures-iterators
format: predict-output
difficulty: 2
tags: [fnmut, closure-capture]
source: https://doc.rust-lang.org/book/ch13-01-closures.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```rust
fn main() {
    let mut count = 0;
    let mut inc = || count += 1;
    inc();
    inc();
    println!("{count}");
}
```

### Answer

`2`

### Why

The closure mutates `count`, so it captures it by mutable borrow and
implements `FnMut` (hence `let mut inc`). Both calls modify the original
variable. The mutable borrow ends after the last use of `inc`, so
`println!` can read `count` afterwards.

## rust-L2-04-closures-iterators-q04

```yaml
id: rust-L2-04-closures-iterators-q04
skill: rust
level: L2
lesson: rust-L2-04-closures-iterators
format: debug-snippet
difficulty: 3
tags: [closure-capture, e0502, borrowing]
source: https://doc.rust-lang.org/book/ch13-01-closures.html
last-verified: 2026-09-26
status: verified
```

### Stem

rustc reports ``error[E0502]: cannot borrow `count` as immutable because
it is also borrowed as mutable`` on the `println!`. Why?

### Code

```rust
fn main() {
    let mut count = 0;
    let mut inc = || count += 1;
    inc();
    println!("{count}");
    inc();
}
```

### Options

- A) `println!` takes `count` by value, and a value captured by a
  closure can only be used again after the closure is dropped
- B) Integer variables cannot be captured by closures, so `inc` copies
  `count` and the compiler reports the copy as a conflicting borrow
- C) `inc` holds a mutable borrow of `count` from its creation until
  its last call on line 6, so reading `count` in between conflicts
- D) Calling a closure twice requires it to implement `Fn`, and the
  compiler reports the `FnMut` closure as a borrow conflict instead

### Answer

C

### Why

A closure that mutates a variable captures a `&mut` to it when it is
created, and that borrow lives as long as the closure is still used.
Because `inc` is called again after the `println!`, the mutable borrow
is live there, and no other borrow is allowed. Moving the `println!`
after the second call fixes it.

### Why not

- A) `println!` borrows its arguments; the conflict is the closure's
  live `&mut`.
- B) Closures capture integers like anything else — `inc` really does
  update `count`.
- D) `FnMut` closures may be called any number of times; `Fn` is only
  required by callers that need shared calls.

## rust-L2-04-closures-iterators-q05

```yaml
id: rust-L2-04-closures-iterators-q05
skill: rust
level: L2
lesson: rust-L2-04-closures-iterators
format: mcq
difficulty: 2
tags: [fnonce, fn-traits]
source: https://doc.rust-lang.org/book/ch13-01-closures.html
last-verified: 2026-09-26
status: verified
```

### Stem

`let consume = move || drop(s);` (with `s: String`) is called twice,
and the second call is rejected: "closure cannot be invoked more than
once". Which Fn trait does `consume` implement?

### Options

- A) `Fn`, because a `move` closure owns its captures and can therefore
  be called any number of times through a shared reference
- B) Only `FnOnce`, because the body moves the captured `String` out of
  the closure, so a second call would have nothing to move
- C) `FnMut`, because dropping a value counts as mutating it, and
  `FnMut` closures are limited to a single call per binding
- D) None of them, because a closure that drops a capture is not
  callable at all without first being wrapped in a `Box`

### Answer

B

### Why

A closure that moves a captured value out of its body implements only
`FnOnce`: calling it consumes the closure. `move` controls *how values
are captured* (by value); which `Fn` traits a closure implements depends
on what the body *does* with them.

### Why not

- A) `move` alone does not make a closure `Fn`; a `move` closure that
  only reads its captures would be `Fn`, but this one gives `s` away.
- C) `FnMut` closures can be called repeatedly; they mutate, not
  consume, their captures.
- D) All closures implement at least `FnOnce`, so every closure can be
  called at least once.

## rust-L2-04-closures-iterators-q06

```yaml
id: rust-L2-04-closures-iterators-q06
skill: rust
level: L2
lesson: rust-L2-04-closures-iterators
format: predict-output
difficulty: 3
tags: [disjoint-capture, edition-2021, closures]
source: https://doc.rust-lang.org/edition-guide/rust-2021/disjoint-capture-in-closures.html
last-verified: 2026-09-26
status: verified
trap: true
min-version: "Rust 1.56 (edition 2021)"
```

### Stem

Compiled as edition 2024, what happens? (A teammate insists this is a
borrow error.)

### Code

```rust
struct Person {
    name: String,
    age: u32,
}

fn main() {
    let mut p = Person { name: String::from("ann"), age: 30 };
    let show = || println!("{}", p.name);
    p.age += 1;
    show();
    println!("{}", p.age);
}
```

### Options

- A) It fails with E0506 "cannot assign to `p.age` because it is
  borrowed", since the closure borrows the whole of `p`
- B) It fails with E0502, because the closure borrows `p` immutably and
  `p.age += 1` then needs a mutable borrow of `p` as a whole
- C) It compiles, but prints `ann` and `30`, because the closure
  captured a snapshot copy of `p` when it was created
- D) It compiles and prints `ann` then `31`, because since edition 2021
  the closure captures only the field `p.name`

### Answer

D

### Why

Since edition 2021, closures capture disjoint fields: `|| ... p.name`
captures only `p.name` (by shared reference), so assigning `p.age` does
not conflict. Compiled as edition 2018, the same program fails with
E0506, because the closure captured all of `p`.

### Why not

- A) That is the actual edition 2018 result — the teammate's model is
  pre-2021.
- B) No whole-`p` borrow exists in 2021+; the error code is also wrong
  for an assignment conflict.
- C) Closures borrow unless `move` is used, and even `move` would not
  change `p.age`, which is printed from `p` itself.

## rust-L2-04-closures-iterators-q07

```yaml
id: rust-L2-04-closures-iterators-q07
skill: rust
level: L2
lesson: rust-L2-04-closures-iterators
format: fill-blank
difficulty: 2
tags: [consuming-adapters, sum]
source: https://doc.rust-lang.org/book/ch13-02-iterators.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank with the consuming adapter that makes this print `6`.

### Code

```rust
fn main() {
    let v = vec![1, 2, 3];
    let total: i32 = v.iter().____();
    println!("{total}");
}
```

### Answer

`sum` (accepted: `sum::<i32>`)

### Why

`sum` takes ownership of the iterator and repeatedly calls `next`,
adding the items; it is a consuming adapter, so the iterator cannot be
used afterwards. The annotation `total: i32` tells `sum` which type to
produce from the `&i32` items.

## rust-L2-04-closures-iterators-q08

```yaml
id: rust-L2-04-closures-iterators-q08
skill: rust
level: L2
lesson: rust-L2-04-closures-iterators
format: what-breaks
difficulty: 2
tags: [move-closures, threads, e0373]
source: https://doc.rust-lang.org/book/ch16-01-threads.html
last-verified: 2026-09-26
status: verified
```

### Stem

A PR moves a debug print into a background thread. What does the
compiler say?

### Scenario

```rust
use std::thread;

fn main() {
    let v = vec![1, 2, 3];
    let handle = thread::spawn(|| {
        println!("{v:?}");
    });
    handle.join().unwrap();
}
```

### Options

- A) E0373: the closure may outlive `main` but borrows `v`; `move ||`
  is needed so the thread owns the vector
- B) Nothing; `join()` is called before `main` returns, so the compiler
  can prove the borrow of `v` stays valid for the thread
- C) E0277: `Vec<i32>` is not `Send`, so the vector has to be wrapped in
  `Arc<Mutex<_>>` before any thread can print it
- D) A runtime panic in the spawned thread, because `v` is freed as soon
  as `spawn` returns and the thread reads freed memory

### Answer

A

### Why

`println!` only needs a reference, so the closure borrows `v`. But
`thread::spawn` requires a `'static` closure: Rust cannot tell how long
the thread will run, so a borrow of a local is rejected (E0373). `move`
transfers ownership of `v` into the closure.

### Why not

- B) The checker does not reason about `join` timing; the `'static`
  bound on `spawn` is what it checks. Scoped threads (`thread::scope`)
  exist for borrowing locals.
- C) `Vec<i32>` is `Send`; no locking is needed for a single owner.
- D) Safe Rust rejects this at compile time; there is no runtime
  use-after-free.

## rust-L2-04-closures-iterators-q09

```yaml
id: rust-L2-04-closures-iterators-q09
skill: rust
level: L2
lesson: rust-L2-04-closures-iterators
format: predict-output
difficulty: 3
tags: [collect, result, short-circuit]
source: https://doc.rust-lang.org/std/result/enum.Result.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```rust
fn main() {
    let r = ["1", "2", "x", "4"]
        .iter()
        .map(|s| s.parse::<i32>())
        .collect::<Result<Vec<_>, _>>();
    println!("{r:?}");
}
```

### Options

- A) `Ok([1, 2, 4])`, because `collect` into `Result` skips the elements
  that failed and keeps the ones that parsed
- B) `Err(ParseIntError { kind: InvalidDigit })`, because the first
  `Err` stops collection and becomes the result
- C) `[Ok(1), Ok(2), Err(ParseIntError { kind: InvalidDigit }), Ok(4)]`,
  because each element keeps its own `Result`
- D) It panics at `"x"`, because `collect` unwraps each `Result` it
  receives while building the vector of values

### Answer

B

### Why

`Result<V, E>` implements `FromIterator<Result<A, E>>`: it takes items
until the first `Err`, stops, and returns that error; with no error it
returns `Ok` of the collected values. `"4"` is never parsed.

### Why not

- A) Skipping failures is `filter_map(Result::ok)` / `flatten`, a
  different, explicit choice.
- C) That is what `collect::<Vec<Result<_, _>>>()` produces; the
  turbofish here asks for `Result<Vec<_>, _>`.
- D) `collect` never unwraps; the `Err` is returned as a value.

## rust-L2-04-closures-iterators-q10

```yaml
id: rust-L2-04-closures-iterators-q10
skill: rust
level: L2
lesson: rust-L2-04-closures-iterators
format: mcq
difficulty: 2
tags: [zero-cost-abstractions, performance]
source: https://doc.rust-lang.org/book/ch13-04-performance.html
last-verified: 2026-09-26
status: verified
```

### Stem

A reviewer asks you to rewrite a `.iter().filter().map().sum()` chain
as a hand-written `for` loop "for speed". What does the Book's
benchmark support saying?

### Options

- A) The loop is faster, because every adapter in the chain allocates
  an intermediate `Vec` before the next adapter runs
- B) The loop is faster, because iterator adapters dispatch each closure
  call through a vtable at runtime rather than statically
- C) The chain is faster, because iterator code is always executed in
  parallel across the cores that are available at runtime
- D) Neither is meaningfully faster, because iterator chains compile
  down to roughly the same code as the equivalent loop

### Answer

D

### Why

Iterators are a zero-cost abstraction: adapters are generic structs,
closures are inlined, and the chain compiles to roughly the code you
would write by hand. The Book's benchmark measured the loop and iterator
versions of `search` within noise of each other.

### Why not

- A) Adapters are lazy and fuse into one pass; no intermediate
  collections exist unless you `collect`.
- B) Closure types are concrete and monomorphized; there is no vtable
  unless you use `dyn Fn`.
- C) Parallelism requires an explicit crate such as `rayon`; std
  iterators are sequential.

## rust-L2-04-closures-iterators-q11

```yaml
id: rust-L2-04-closures-iterators-q11
skill: rust
level: L2
lesson: rust-L2-04-closures-iterators
format: predict-output
difficulty: 2
tags: [filter, map, collect]
source: https://doc.rust-lang.org/book/ch13-02-iterators.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```rust
fn main() {
    let r: Vec<i32> = (1..=4).filter(|n| n % 2 == 0).map(|n| n * n).collect();
    println!("{r:?}");
}
```

### Answer

`[4, 16]`

### Why

`1..=4` is inclusive, yielding 1 through 4. `filter` keeps 2 and 4,
`map` squares them, and `collect` gathers the results into the annotated
`Vec<i32>`. Each item flows through the whole chain before the next one
starts.

## rust-L2-04-closures-iterators-q12

```yaml
id: rust-L2-04-closures-iterators-q12
skill: rust
level: L2
lesson: rust-L2-04-closures-iterators
format: mcq
difficulty: 3
tags: [move-closures, copy]
source: https://doc.rust-lang.org/book/ch13-01-closures.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

`let x = 5; let add = move || x + 1; println!("{} {}", add(), x);`
compiles and prints `6 5`. Why is `x` still usable after being moved
into the closure?

### Options

- A) `move` is ignored for closures that are called in the same
  function where they are defined, so `x` is only borrowed
- B) Integer variables are always captured by reference, whatever
  keyword is used, because they live on the stack
- C) `move` captures by value, and for a `Copy` type like `i32` that
  means the closure gets a copy while `x` stays valid
- D) The compiler clones `x` back into the outer scope after each call
  to `add` returns, so the variable is restored in time

### Answer

C

### Why

`move` forces capture by value. Moving a `Copy` value is a bitwise copy
that leaves the source valid, so the closure owns its own `5` and `x`
remains usable. With a `String`, the same `move` would make `x`
unusable afterwards.

### Why not

- A) `move` always applies; where the closure is called is irrelevant.
- B) With `move`, captures are by value regardless of type; stack
  placement does not matter.
- D) Nothing is copied back; the closure's copy and `x` are independent.
