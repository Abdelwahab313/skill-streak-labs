---
lesson: rust-L3-01-trait-objects-dispatch
title: Trait objects & dyn dispatch
skill: rust
track: types-traits
level: L3
status: verified
version-pin: "Rust 1.98 (edition 2024)"
question-count: 12
updated: 2026-09-26
---

## rust-L3-01-trait-objects-dispatch-q01

```yaml
id: rust-L3-01-trait-objects-dispatch-q01
skill: rust
level: L3
lesson: rust-L3-01-trait-objects-dispatch
format: predict-output
difficulty: 3
tags: [fat-pointers, vtable, size-of]
source: https://doc.rust-lang.org/reference/types/trait-object.html
last-verified: 2026-09-26
status: verified
```

### Stem

On a 64-bit target, what does this program print?

### Code

```rust
use std::fmt::Debug;
use std::mem::size_of;

fn main() {
    println!(
        "{} {} {}",
        size_of::<&u64>(),
        size_of::<&dyn Debug>(),
        size_of::<Box<dyn Debug>>()
    );
}
```

### Answer

`8 16 16`

### Why

A pointer to a trait object is a fat pointer: one word for the data and
one for the vtable. The Reference: "Each instance of a pointer to a trait
object includes: a pointer to an instance of a type T ... a virtual method
table". `Box<dyn Debug>` carries the same two words; only the owner
changes.

### Verified-output

```text
8 16 16
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L3-01-trait-objects-dispatch-q02

```yaml
id: rust-L3-01-trait-objects-dispatch-q02
skill: rust
level: L3
lesson: rust-L3-01-trait-objects-dispatch
format: debug-snippet
difficulty: 3
tags: [dyn-compatibility, e0038, generic-methods]
source: https://doc.rust-lang.org/reference/items/traits.html#dyn-compatibility
last-verified: 2026-09-26
status: verified
```

### Stem

A plugin registry stores `Box<dyn Plugin>`, and adding `visit` broke the
build with E0038. Which change fixes it while keeping `visit` callable on
concrete plugin types?

### Code

```rust
trait Plugin {
    fn name(&self) -> String;
    fn visit<T: std::fmt::Debug>(&self, item: T) {
        println!("{} saw {item:?}", self.name());
    }
}

struct Echo;
impl Plugin for Echo {
    fn name(&self) -> String { "echo".into() }
}

fn main() {
    let plugins: Vec<Box<dyn Plugin>> = vec![Box::new(Echo)];
    for p in &plugins {
        println!("{}", p.name());
    }
}
```

### Options

- A) Change the parameter to `item: impl Debug`, which keeps the method
  generic but removes the named type parameter from the signature
- B) Add `where Self: Sized` to `visit`, which makes it non-dispatchable
  and leaves the rest of the trait usable as `dyn Plugin`
- C) Store the plugins as `Vec<&dyn Plugin>` instead of boxes, because
  the borrowed form of a trait object skips the vtable check
- D) Add `+ 'static` to the object type, so the compiler can resolve the
  generic `T` of `visit` at the point where the box is made

### Answer

B

### Why

A vtable holds one function pointer per method, but a generic method has
one instantiation per `T`, so it cannot have a vtable slot. The Reference
lets such a method stay in a dyn-compatible trait if it is explicitly
non-dispatchable: "Have a `where Self: Sized` bound". It is then callable
on `Echo` directly, just not through `dyn Plugin`.

### Why not

- A) Argument-position `impl Trait` is sugar for a type parameter; the
  method is still generic and still has no vtable slot.
- C) Dyn compatibility is a property of the trait, not of the pointer;
  `&dyn Plugin` fails the same way.
- D) Lifetime bounds on the object do not make a generic method
  monomorphizable at runtime.

### Verified-output

```text
error[E0038]: the trait `Plugin` is not dyn compatible
  --> rust-L3-01-trait-objects-dispatch-q02.rs:14:30
   |
14 |     let plugins: Vec<Box<dyn Plugin>> = vec![Box::new(Echo)];
   |                              ^^^^^^ `Plugin` is not dyn compatible
   |
note: for a trait to be dyn compatible it needs to allow building a vtable
      for more information, visit <https://doc.rust-lang.org/reference/items/traits.html#dyn-compatibility>
  --> rust-L3-01-trait-objects-dispatch-q02.rs:3:8
   |
 1 | trait Plugin {
   |       ------ this trait is not dyn compatible...
 2 |     fn name(&self) -> String;
 3 |     fn visit<T: std::fmt::Debug>(&self, item: T) {
   |        ^^^^^ ...because method `visit` has generic type parameters
   = help: consider moving `visit` to another trait
   = help: only type `Echo` implements `Plugin`; consider using it directly instead.

error: aborting due to 1 previous error

For more information about this error, try `rustc --explain E0038`.
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L3-01-trait-objects-dispatch-q03

```yaml
id: rust-L3-01-trait-objects-dispatch-q03
skill: rust
level: L3
lesson: rust-L3-01-trait-objects-dispatch
format: mcq
difficulty: 3
tags: [dyn-compatibility, associated-consts]
source: https://doc.rust-lang.org/reference/items/traits.html#dyn-compatibility
last-verified: 2026-09-26
status: verified
```

### Stem

A trait `Codec` is used as `Box<dyn Codec>`. Which single item added to
the trait makes `dyn Codec` stop compiling?

### Options

- A) `fn into_boxed(self: Box<Self>) -> Vec<u8>;` taking the box by
  value as the method receiver
- B) `fn label<'a>(&'a self) -> &'a str;` with an explicit lifetime
  parameter on the method
- C) `const VERSION: u32;` as an associated constant that every codec
  must define
- D) `fn reset(&mut self) where Self: Sized;` a method that trait
  objects cannot call

### Answer

C

### Why

The Reference's dyn-compatibility list says the trait "must not have any
associated constants". A constant has no receiver to dispatch on, and a
vtable only holds methods, so `dyn Codec` would have no way to answer
`VERSION`.

### Why not

- A) `Box<Self>` is one of the listed dispatchable receivers.
- B) Lifetime parameters are explicitly allowed; only type parameters
  break dispatch.
- D) A `where Self: Sized` method is explicitly non-dispatchable and
  keeps the trait dyn compatible.

## rust-L3-01-trait-objects-dispatch-q04

```yaml
id: rust-L3-01-trait-objects-dispatch-q04
skill: rust
level: L3
lesson: rust-L3-01-trait-objects-dispatch
format: predict-output
difficulty: 3
tags: [trait-upcasting, supertraits, coercion]
source: https://doc.rust-lang.org/reference/type-coercions.html
last-verified: 2026-09-26
status: verified
min-version: "Rust 1.86"
```

### Stem

What happens when this program is compiled and run on Rust 1.98?

### Code

```rust
trait Named {
    fn name(&self) -> &'static str;
}
trait Animal: Named {
    fn sound(&self) -> &'static str;
}

struct Dog;
impl Named for Dog {
    fn name(&self) -> &'static str { "dog" }
}
impl Animal for Dog {
    fn sound(&self) -> &'static str { "woof" }
}

fn main() {
    let a: &dyn Animal = &Dog;
    let n: &dyn Named = a;
    println!("{} {}", n.name(), a.sound());
}
```

### Answer

It prints `dog woof`.

### Why

Since Rust 1.86, a `&dyn Animal` coerces to `&dyn Named` when `Named` is
a supertrait of `Animal` (trait upcasting). The compiler finds the
`Named` vtable through the `Animal` vtable, so no helper method like
`fn as_named(&self) -> &dyn Named` is needed any more.

### Verified-output

```text
dog woof
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L3-01-trait-objects-dispatch-q05

```yaml
id: rust-L3-01-trait-objects-dispatch-q05
skill: rust
level: L3
lesson: rust-L3-01-trait-objects-dispatch
format: fill-blank
difficulty: 3
tags: [auto-traits, send, fnonce]
source: https://doc.rust-lang.org/reference/types/trait-object.html
last-verified: 2026-09-26
status: verified
```

### Stem

A job queue hands boxed closures to worker threads. Fill the blank so
`thread::spawn` accepts the job.

### Code

```rust
use std::thread;

type Job = Box<dyn FnOnce() -> u32 + ____ + 'static>;

fn run(job: Job) -> u32 {
    thread::spawn(job).join().unwrap()
}

fn main() {
    let n = 41;
    println!("{}", run(Box::new(move || n + 1)));
}
```

### Answer

`Send`

### Why

A trait object is a base trait plus any number of auto traits, and the
compiler knows only what the object type states. `thread::spawn` needs
`F: Send + 'static`, so the object must promise `Send`; the concrete
closure's own `Send`-ness is erased once it is boxed as `dyn FnOnce`.
The program prints `42`.

### Verified-output

```text
42
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L3-01-trait-objects-dispatch-q06

```yaml
id: rust-L3-01-trait-objects-dispatch-q06
skill: rust
level: L3
lesson: rust-L3-01-trait-objects-dispatch
format: what-breaks
difficulty: 4
tags: [default-object-lifetime, static, e0597]
source: https://doc.rust-lang.org/reference/lifetime-elision.html#default-trait-object-lifetimes
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A refactor stores a callback that borrows a local config string. What
does rustc do with this code?

### Scenario

```rust
struct Hooks {
    on_save: Box<dyn Fn() -> usize>,
}

fn main() {
    let prefix = String::from("draft-");
    let hooks = Hooks { on_save: Box::new(|| prefix.len()) };
    println!("{}", (hooks.on_save)());
}
```

### Options

- A) It rejects it: `prefix` does not live long enough, because
  `Box<dyn Fn()>` in a field means `dyn Fn() + 'static`
- B) It accepts it and prints `6`, because the struct and the string
  both live until the end of `main` and the borrow never escapes
- C) It rejects it with E0373 and asks for `move`, because a boxed
  closure may never borrow from the enclosing function
- D) It rejects it with E0038, because `Fn` has a generic call method
  and so it cannot be made into a trait object here

### Answer

A

### Why

With no lifetime written, `Box<dyn Trait>` defaults to
`dyn Trait + 'static`, so the closure may not borrow `prefix`. Writing
`struct Hooks<'a> { on_save: Box<dyn Fn() -> usize + 'a> }` accepts the
borrow; `move` would also work because the closure would then own the
`String`.

### Why not

- B) The default object lifetime is part of the type, not inferred from
  how long the values actually live.
- C) E0373 is the `thread::spawn`-style "may outlive" error; here the
  error is E0597 on `prefix`.
- D) The `Fn` traits are dyn compatible; `Box<dyn Fn()>` is common.

### Verified-output

```text
error[E0597]: `prefix` does not live long enough
 --> rust-L3-01-trait-objects-dispatch-q06.rs:7:46
  |
6 |     let prefix = String::from("draft-");
  |         ------ binding `prefix` declared here
7 |     let hooks = Hooks { on_save: Box::new(|| prefix.len()) };
  |                                  ------------^^^^^^-------
  |                                  |        |  |
  |                                  |        |  borrowed value does not live long enough
  |                                  |        value captured here
  |                                  coercion requires that `prefix` is borrowed for `'static`
8 |     println!("{}", (hooks.on_save)());
9 | }
  | - `prefix` dropped here while still borrowed
  |
  = note: due to object lifetime defaults, `Box<dyn Fn() -> usize>` actually means `Box<(dyn Fn() -> usize + 'static)>`

error: aborting due to 1 previous error

For more information about this error, try `rustc --explain E0597`.
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L3-01-trait-objects-dispatch-q07

```yaml
id: rust-L3-01-trait-objects-dispatch-q07
skill: rust
level: L3
lesson: rust-L3-01-trait-objects-dispatch
format: predict-output
difficulty: 4
tags: [method-resolution, inherent-methods, dyn]
source: https://doc.rust-lang.org/reference/expressions/method-call-expr.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

`Widget` has an inherent method and a trait method with the same name.
What does this program print?

### Code

```rust
trait Render {
    fn draw(&self) -> &'static str;
}

struct Widget;

impl Widget {
    fn draw(&self) -> &'static str { "inherent" }
}

impl Render for Widget {
    fn draw(&self) -> &'static str { "trait" }
}

fn main() {
    let w = Widget;
    let r: &dyn Render = &w;
    println!("{} {}", w.draw(), r.draw());
}
```

### Answer

`inherent trait`

### Why

Method lookup on `Widget` checks inherent methods before trait methods,
so `w.draw()` picks the inherent one. `dyn Render` has no inherent
methods of `Widget` — only the vtable of `Render` — so `r.draw()`
dispatches to the trait impl. Use `Render::draw(&w)` to reach the trait
method on the concrete value.

### Verified-output

```text
inherent trait
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L3-01-trait-objects-dispatch-q08

```yaml
id: rust-L3-01-trait-objects-dispatch-q08
skill: rust
level: L3
lesson: rust-L3-01-trait-objects-dispatch
format: mcq
difficulty: 3
tags: [dynamic-dispatch, inlining, performance]
source: https://doc.rust-lang.org/book/ch18-02-trait-objects.html
last-verified: 2026-09-26
status: verified
```

### Stem

A profile shows a tight loop over `Vec<Box<dyn Shape>>` calling
`area()`. What cost does the dynamic dispatch itself add compared with a
generic `Vec<T>`?

### Options

- A) Each call copies the shape out of its box onto the stack, because
  a trait object cannot be read through its pointer in place
- B) Each call takes a runtime lock on the vtable, because vtables are
  shared between all threads that hold that trait object type
- C) Each call re-checks the shape's type with `Any`, because the
  object must confirm its concrete type before any method runs
- D) Each call is an indirect jump through the vtable, and the compiler
  cannot inline `area` into the loop body at that call site

### Answer

D

### Why

The Book: "Dynamic dispatch also prevents the compiler from choosing to
inline a method’s code, which in turn prevents some optimizations". The
call is an indirect jump through a function pointer loaded from the
vtable, and without inlining the loop cannot be vectorized. A generic
`Vec<T>` is monomorphized, so `area` is a direct, inlinable call.

### Why not

- A) Methods take `&self` through the data pointer; nothing is copied.
- B) Vtables are immutable statics; reading them needs no locking.
- C) `Any` is an opt-in trait; ordinary dispatch performs no type check.

## rust-L3-01-trait-objects-dispatch-q09

```yaml
id: rust-L3-01-trait-objects-dispatch-q09
skill: rust
level: L3
lesson: rust-L3-01-trait-objects-dispatch
format: debug-snippet
difficulty: 4
tags: [clone, dyn-compatibility, box-clone]
source: https://doc.rust-lang.org/reference/items/traits.html#dyn-compatibility
last-verified: 2026-09-26
status: verified
```

### Stem

A teammate wants to clone a `Vec<Box<dyn Shape>>`, and rustc rejects
the supertrait with E0038. Which design fixes it?

### Code

```rust
trait Shape: Clone {
    fn area(&self) -> f64;
}

#[derive(Clone)]
struct Square(f64);
impl Shape for Square {
    fn area(&self) -> f64 { self.0 * self.0 }
}

fn main() {
    let shapes: Vec<Box<dyn Shape>> = vec![Box::new(Square(2.0))];
    let copy = shapes.clone();
    println!("{}", copy[0].area());
}
```

### Options

- A) Drop the `Clone` supertrait, add `fn box_clone(&self) -> Box<dyn
  Shape>` to the trait, and implement `Clone for Box<dyn Shape>` with it
- B) Keep `Clone` as a supertrait and add `where Self: Sized` to `area`,
  so the object type no longer needs a vtable for `area` at all
- C) Replace `Box<dyn Shape>` with `Rc<dyn Shape>` everywhere, because
  `Rc` implements `Clone` for any `T` including unsized objects
- D) Replace the supertrait with `Copy`, which is a marker trait with no
  methods and therefore always compatible with a trait object

### Answer

A

### Why

`Clone` requires `Sized` (its `clone` returns `Self`), and a trait whose
supertrait needs `Sized` cannot be a trait object. A `box_clone` method
returns `Box<dyn Shape>` instead of `Self`, so it is dispatchable, and a
manual `impl Clone for Box<dyn Shape>` calls it.

### Why not

- B) The trait stays dyn-incompatible: the Sized requirement comes from
  the supertrait, not from `area`.
- C) `Rc::clone` compiles, but it shares one shape; mutating a "copy"
  mutates the original, so it is not a clone of the data.
- D) `Copy: Clone`, so the same Sized supertrait problem remains.

### Verified-output

```text
error[E0038]: the trait `Shape` is not dyn compatible
  --> rust-L3-01-trait-objects-dispatch-q09.rs:12:29
   |
12 |     let shapes: Vec<Box<dyn Shape>> = vec![Box::new(Square(2.0))];
   |                             ^^^^^ `Shape` is not dyn compatible
   |
note: for a trait to be dyn compatible it needs to allow building a vtable
      for more information, visit <https://doc.rust-lang.org/reference/items/traits.html#dyn-compatibility>
  --> rust-L3-01-trait-objects-dispatch-q09.rs:1:14
   |
 1 | trait Shape: Clone {
   |       -----  ^^^^^ ...because it requires `Self: Sized`
   |       |
   |       this trait is not dyn compatible...
   = help: only type `Square` implements `Shape`; consider using it directly instead.

error: aborting due to 1 previous error

For more information about this error, try `rustc --explain E0038`.
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L3-01-trait-objects-dispatch-q10

```yaml
id: rust-L3-01-trait-objects-dispatch-q10
skill: rust
level: L3
lesson: rust-L3-01-trait-objects-dispatch
format: predict-output
difficulty: 3
tags: [any, downcast, type-id]
source: https://doc.rust-lang.org/std/any/trait.Any.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```rust
use std::any::Any;

fn main() {
    let v: Box<dyn Any> = Box::new(5);
    println!(
        "{} {}",
        v.downcast_ref::<i64>().is_some(),
        v.downcast_ref::<i32>().is_some()
    );
}
```

### Answer

`false true`

### Why

`downcast_ref::<T>` compares the `TypeId` of the stored value with
`TypeId::of::<T>()` exactly; there are no numeric conversions. The
literal `5` has no other constraint, so it falls back to `i32`, and only
the `i32` downcast succeeds.

### Verified-output

```text
false true
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L3-01-trait-objects-dispatch-q11

```yaml
id: rust-L3-01-trait-objects-dispatch-q11
skill: rust
level: L3
lesson: rust-L3-01-trait-objects-dispatch
format: what-breaks
difficulty: 4
tags: [async-fn-in-trait, dyn-compatibility, e0038]
source: https://doc.rust-lang.org/reference/items/traits.html#dyn-compatibility
last-verified: 2026-09-26
status: verified
min-version: "Rust 1.75"
```

### Stem

A storage trait is used as `Box<dyn Store>` across the codebase. A PR
turns `get` into an `async fn`. What happens?

### Scenario

```rust
trait Store {
    async fn get(&self, key: u32) -> Option<String>;
}

struct Mem;
impl Store for Mem {
    async fn get(&self, _key: u32) -> Option<String> { None }
}

fn main() {
    let s: Box<dyn Store> = Box::new(Mem);
    let _ = s;
}
```

### Options

- A) It compiles, and each `get` call boxes its future on the heap so
  that the vtable can return one fixed-size future type
- B) It compiles, but `get` on the object panics at runtime unless an
  async executor has been started before the call
- C) It compiles only with `#[async_trait]` on the impl block, because
  native `async fn` in traits is still gated on nightly
- D) It fails with E0038: an `async fn` has a hidden future type, so
  `Store` is no longer dyn compatible as written

### Answer

D

### Why

The Reference's dispatchable-method rules exclude an opaque return type,
including "an `async fn` (which has a hidden `Future` type)". Each impl
returns a different anonymous future, so there is no single vtable
signature. Options: return `Pin<Box<dyn Future<Output = ...> + Send +
'_>>` by hand, use the `async-trait` crate, or keep `Store` generic.

### Why not

- A) Native `async fn` never boxes implicitly; that is what the
  `async-trait` crate does.
- B) The failure is at compile time, before any executor exists.
- C) `async fn` in traits is stable since 1.75; it is only the `dyn`
  use that fails.

### Verified-output

```text
error[E0038]: the trait `Store` is not dyn compatible
  --> rust-L3-01-trait-objects-dispatch-q11.rs:11:20
   |
11 |     let s: Box<dyn Store> = Box::new(Mem);
   |                    ^^^^^ `Store` is not dyn compatible
   |
note: for a trait to be dyn compatible it needs to allow building a vtable
      for more information, visit <https://doc.rust-lang.org/reference/items/traits.html#dyn-compatibility>
  --> rust-L3-01-trait-objects-dispatch-q11.rs:2:14
   |
 1 | trait Store {
   |       ----- this trait is not dyn compatible...
 2 |     async fn get(&self, key: u32) -> Option<String>;
   |              ^^^ ...because method `get` is `async`
   = help: consider moving `get` to another trait
   = help: only type `Mem` implements `Store`; consider using it directly instead.

error: aborting due to 1 previous error

For more information about this error, try `rustc --explain E0038`.
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L3-01-trait-objects-dispatch-q12

```yaml
id: rust-L3-01-trait-objects-dispatch-q12
skill: rust
level: L3
lesson: rust-L3-01-trait-objects-dispatch
format: fill-blank
difficulty: 3
tags: [sized, unsized-types, generics]
source: https://doc.rust-lang.org/std/marker/trait.Sized.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so `show` accepts `&str` and `&dyn Display` as well as
sized types.

### Code

```rust
use std::fmt::Display;

fn show<T: Display + ____>(x: &T) {
    println!("[{x}]");
}

fn main() {
    let d: &dyn Display = &7;
    show("hi");
    show(d);
    show(&1.5);
}
```

### Answer

`?Sized`

### Why

Every type parameter has an implicit `T: Sized` bound. With `x: &T`,
`T = str` or `T = dyn Display` is unsized, so the call fails unless the
bound is relaxed with `?Sized`; the reference itself is still a sized
(fat) pointer. The program prints `[hi]`, `[7]`, `[1.5]`.

### Verified-output

```text
[hi]
[7]
[1.5]
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)
