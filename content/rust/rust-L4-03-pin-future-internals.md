---
lesson: rust-L4-03-pin-future-internals
title: Pin & future internals
skill: rust
track: concurrency-async
level: L4
status: verified
version-pin: "Rust 1.98 (edition 2024)"
question-count: 12
updated: 2026-09-26
---

## rust-L4-03-pin-future-internals-q01

```yaml
id: rust-L4-03-pin-future-internals-q01
skill: rust
level: L4
lesson: rust-L4-03-pin-future-internals
format: predict-output
difficulty: 4
tags: [future-trait, poll, manual-executor]
source: https://doc.rust-lang.org/std/future/trait.Future.html
last-verified: 2026-09-26
status: verified
```

### Stem

A hand-written future is driven by a busy-polling loop. What does the
program print?

### Code

```rust
use std::future::Future;
use std::pin::{pin, Pin};
use std::task::{Context, Poll, Waker};

struct Countdown(u32);

impl Future for Countdown {
    type Output = &'static str;
    fn poll(mut self: Pin<&mut Self>, cx: &mut Context<'_>) -> Poll<Self::Output> {
        if self.0 == 0 {
            Poll::Ready("liftoff")
        } else {
            self.0 -= 1;
            cx.waker().wake_by_ref();
            Poll::Pending
        }
    }
}

fn main() {
    let mut fut = pin!(Countdown(3));
    let mut cx = Context::from_waker(Waker::noop());
    let mut polls = 0;
    loop {
        polls += 1;
        if let Poll::Ready(v) = fut.as_mut().poll(&mut cx) {
            println!("{v} after {polls} polls");
            break;
        }
    }
}
```

### Answer

`liftoff after 4 polls`

### Why

Each poll with a non-zero count decrements and returns `Pending`: polls
1–3 see 3, 2, 1. The fourth sees 0 and returns `Ready`. A future is
just a state machine advanced by `poll`; nothing runs between polls,
and here the loop, not the waker, decides when to poll again.

### Verified-output

```text
liftoff after 4 polls
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L4-03-pin-future-internals-q02

```yaml
id: rust-L4-03-pin-future-internals-q02
skill: rust
level: L4
lesson: rust-L4-03-pin-future-internals
format: mcq
difficulty: 4
tags: [waker, pending-contract]
source: https://doc.rust-lang.org/std/future/trait.Future.html#tymethod.poll
last-verified: 2026-09-26
status: verified
```

### Stem

A custom future returns `Poll::Pending` while waiting on a socket. What
must it do before returning, so that a real executor polls it again?

### Options

- A) Store a clone of `cx.waker()` where the socket event source can
  reach it, so the event calls `wake` and the task is scheduled again
- B) Nothing, because every executor re-polls all pending futures in a
  loop until each of them finally returns `Ready` with its final value
- C) Spawn a thread that sleeps briefly and then calls `poll` again on
  the same future, so the future keeps making progress by itself
- D) Return `Pending` only after `thread::yield_now()`, so the
  executor's thread gets time to notice the socket has become ready

### Answer

A

### Why

std: when not ready, `poll` "returns `Poll::Pending` and stores a clone
of the `Waker` copied from the current `Context`. This `Waker` is then
woken once the future can make progress." Executors park pending tasks
and only poll again after a wake-up, so a future that never arranges a
wake is never polled again.

### Why not

- B) That is a busy loop; real executors (tokio, async-std) sleep until
  woken.
- C) A future cannot poll itself; it has no `Context` outside `poll`,
  and polling is the executor's job.
- D) Yielding the thread does not register interest in anything.

## rust-L4-03-pin-future-internals-q03

```yaml
id: rust-L4-03-pin-future-internals-q03
skill: rust
level: L4
lesson: rust-L4-03-pin-future-internals
format: what-breaks
difficulty: 4
tags: [lost-wakeup, pending, tokio]
source: https://doc.rust-lang.org/std/future/trait.Future.html#tymethod.poll
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A future returns `Pending` once and `Ready` the next time it is polled,
but never touches the waker. What happens under tokio?

### Scenario

```rust
use std::future::Future;
use std::pin::Pin;
use std::task::{Context, Poll};

struct Stuck(bool);

impl Future for Stuck {
    type Output = ();
    fn poll(mut self: Pin<&mut Self>, _cx: &mut Context<'_>) -> Poll<()> {
        if self.0 {
            Poll::Ready(())
        } else {
            self.0 = true;
            Poll::Pending
        }
    }
}

#[tokio::main]
async fn main() {
    println!("start");
    Stuck(false).await;
    println!("done");
}
```

### Options

- A) It prints `start` and `done`, because tokio re-polls a pending
  task at once when no other tasks are waiting on the runtime
- B) It panics with "future returned Pending without registering a
  waker", a check tokio runs on each future after polling it
- C) It prints `start` and `done` after a short delay, because tokio
  wakes idle tasks with a periodic timer every few milliseconds as a fallback
- D) It prints `start` and then hangs: no one ever calls `wake`, so the
  runtime never polls the task again and `done` never prints

### Answer

D

### Why

`Pending` means "I have arranged to be woken". This future lies: it
stores no waker, so the task sleeps forever. A real run printed `start`
and was killed by `timeout`. The fix is `cx.waker().wake_by_ref()`
before returning `Pending` (as `tokio::task::yield_now` does), or
storing the waker for whatever event completes the work.

### Why not

- A) Pending tasks are parked, not re-polled; the run hangs.
- B) tokio has no such check; the bug is silent.
- C) There is no periodic fallback wake-up.

### Verified-output

```text
start
[no further output; killed by `timeout 5`, exit status 124]
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu), tokio 1.53.1 (cargo, features = ["full"])

## rust-L4-03-pin-future-internals-q04

```yaml
id: rust-L4-03-pin-future-internals-q04
skill: rust
level: L4
lesson: rust-L4-03-pin-future-internals
format: fill-blank
difficulty: 3
tags: [future-trait, pin, poll-signature]
source: https://doc.rust-lang.org/std/future/trait.Future.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the receiver type of `Future::poll`.

### Code

```rust
use std::future::Future;
use std::pin::Pin;
use std::task::{Context, Poll, Waker};

struct Ready7;

impl Future for Ready7 {
    type Output = u8;
    fn poll(self: ____<&mut Self>, _cx: &mut Context<'_>) -> Poll<u8> {
        Poll::Ready(7)
    }
}

fn main() {
    let mut cx = Context::from_waker(Waker::noop());
    println!("{:?}", Pin::new(&mut Ready7).poll(&mut cx));
}
```

### Answer

`Pin`

### Why

`poll` takes `self: Pin<&mut Self>`, so a future can rely on not being
moved once polling has started. `Ready7` has no self-references and is
`Unpin`, so `Pin::new` works on a plain `&mut`. The program prints
`Ready(7)`.

### Verified-output

```text
Ready(7)
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L4-03-pin-future-internals-q05

```yaml
id: rust-L4-03-pin-future-internals-q05
skill: rust
level: L4
lesson: rust-L4-03-pin-future-internals
format: mcq
difficulty: 4
tags: [pin, self-referential, async-state-machines]
source: https://doc.rust-lang.org/std/pin/index.html
last-verified: 2026-09-26
status: verified
```

### Stem

Why does polling an `async` block require it to be pinned?

### Options

- A) Pinning keeps the future on the heap, and the executor can only
  find futures by address if they live in a heap allocation
- B) Its state machine may hold references into its own fields across
  an `.await`, and moving it would leave those references dangling
- C) Pinning stops other threads from polling the same future at once,
  which would otherwise let two polls race on the future's internal state
- D) Pinning tells the compiler to keep the future's locals in CPU
  registers between polls, which a movable value cannot guarantee

### Answer

B

### Why

`let r = &buf; x.await; use(r)` stores both `buf` and a pointer to it
in the generated state machine: the type is self-referential. std:
pinning puts a value "into a state where safe code cannot move that
value to a different location in memory", which is what makes such
self-references sound between polls.

### Why not

- A) `pin!` pins on the stack; heap allocation is optional
  (`Box::pin`).
- C) `poll` takes `&mut`, which already rules out concurrent polls.
- D) Pinning is about moves, not register allocation.

## rust-L4-03-pin-future-internals-q06

```yaml
id: rust-L4-03-pin-future-internals-q06
skill: rust
level: L4
lesson: rust-L4-03-pin-future-internals
format: debug-snippet
difficulty: 4
tags: [unpin, pin-new, pin-macro]
source: https://doc.rust-lang.org/std/pin/macro.pin.html
last-verified: 2026-09-26
status: verified
```

### Stem

rustc reports "`{async block@...}` cannot be unpinned". What is the fix?

### Code

```rust
use std::future::Future;
use std::pin::Pin;
use std::task::{Context, Waker};

fn main() {
    let mut f = async { 5 };
    let mut cx = Context::from_waker(Waker::noop());
    let p = Pin::new(&mut f);
    println!("{:?}", p.poll(&mut cx));
}
```

### Options

- A) Mark the async block `async move`, because a block that owns its
  captures is `Unpin` and so `Pin::new` accepts it
- B) Call `p.as_mut()` before `poll`, because `Pin::new` only fails when
  the pin is consumed by value rather than reborrowed
- C) Pin it with `let f = std::pin::pin!(async { 5 });` (or `Box::pin`)
  and poll `f.as_mut()`, since `Pin::new` needs `Unpin`
- D) Implement `Unpin` for the async block with `impl Unpin for ...`,
  since every future can opt in once its author has checked it

### Answer

C

### Why

`Pin::new` is safe only for `T: Unpin`, because for those types pinning
promises nothing. Async blocks are `!Unpin`, since their state may be
self-referential. `pin!` pins on the stack by shadowing the value so it
cannot be moved afterwards; `Box::pin` pins on the heap. Either prints
`Ready(5)`.

### Why not

- A) `move` changes captures, not pinning; the block stays `!Unpin`.
- B) The error is in `Pin::new` itself, before any `poll`.
- D) An async block's type is anonymous, so it cannot be named in an
  `impl`, and `Unpin` for it would be unsound anyway.

### Verified-output

```text
error[E0277]: `{async block@rust-L4-03-pin-future-internals-q06.rs:6:17: 6:22}` cannot be unpinned
 --> rust-L4-03-pin-future-internals-q06.rs:8:22
  |
8 |     let p = Pin::new(&mut f);
  |             -------- ^^^^^^ the trait `Unpin` is not implemented for `{async block@rust-L4-03-pin-future-internals-q06.rs:6:17: 6:22}`
  |             |
  |             required by a bound introduced by this call
  |
  = note: consider using the `pin!` macro
          consider using `Box::pin` if you need to access the pinned value outside of the current scope
note: required by a bound in `Pin::<Ptr>::new`
 --> /rustc/48a229ceaefd4985c50990b14116b6d856af0985/library/core/src/pin.rs:1181:4

error: aborting due to 1 previous error

For more information about this error, try `rustc --explain E0277`.
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L4-03-pin-future-internals-q07

```yaml
id: rust-L4-03-pin-future-internals-q07
skill: rust
level: L4
lesson: rust-L4-03-pin-future-internals
format: predict-output
difficulty: 3
tags: [pin-macro, noop-waker, poll]
source: https://doc.rust-lang.org/std/task/struct.Waker.html#method.noop
last-verified: 2026-09-26
status: verified
min-version: "Rust 1.85"
```

### Stem

What does this program print?

### Code

```rust
use std::future::Future;
use std::pin::pin;
use std::task::{Context, Waker};

fn main() {
    let mut f = pin!(async { 5 });
    let mut cx = Context::from_waker(Waker::noop());
    println!("{:?}", f.as_mut().poll(&mut cx));
}
```

### Answer

`Ready(5)`

### Why

The async block has no `.await`, so its first poll runs the body to the
end and returns `Poll::Ready(5)`. `Waker::noop()` (stable since 1.85)
returns "a reference to a `Waker` that does nothing when used", which is
enough for tests that poll by hand.

### Verified-output

```text
Ready(5)
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L4-03-pin-future-internals-q08

```yaml
id: rust-L4-03-pin-future-internals-q08
skill: rust
level: L4
lesson: rust-L4-03-pin-future-internals
format: predict-output
difficulty: 4
tags: [poll-after-ready, async-state-machines, panics]
source: https://doc.rust-lang.org/std/future/trait.Future.html#panics
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

The same async block is polled twice. What happens?

### Code

```rust
use std::future::Future;
use std::pin::pin;
use std::task::{Context, Waker};

fn main() {
    let mut f = pin!(async { 5 });
    let mut cx = Context::from_waker(Waker::noop());
    println!("{:?}", f.as_mut().poll(&mut cx));
    println!("{:?}", f.as_mut().poll(&mut cx));
}
```

### Answer

It prints `Ready(5)`, then panics with
`` `async fn` resumed after completion `` on the second poll.

### Why

std: "Once a future has finished, clients should not poll it again."
The trait leaves the result unspecified; compiler-generated async state
machines choose to panic, since their locals are gone. Combinators like
`FutureExt::fuse` exist to make repeated polling safe.

### Verified-output

```text
Ready(5)
[stderr]

thread 'main' (140) panicked at rust-L4-03-pin-future-internals-q08.rs:6:22:
`async fn` resumed after completion
note: run with `RUST_BACKTRACE=1` environment variable to display a backtrace
[exit status 101]
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L4-03-pin-future-internals-q09

```yaml
id: rust-L4-03-pin-future-internals-q09
skill: rust
level: L4
lesson: rust-L4-03-pin-future-internals
format: mcq
difficulty: 4
tags: [await-desugaring, poll-loop]
source: https://doc.rust-lang.org/reference/expressions/await-expr.html
last-verified: 2026-09-26
status: verified
```

### Stem

Inside an `async fn`, what does `inner.await` do when `inner` returns
`Poll::Pending`?

### Options

- A) It blocks the current OS thread on a condition variable until the inner future's waker fires, and then it polls `inner` once more
- B) It spawns `inner` as a separate task on the runtime and keeps
  running the rest of the outer function in the meantime
- C) It returns `Poll::Ready(None)` from the outer future, and the
  caller is expected to retry the whole outer function later
- D) It suspends the outer future, which returns `Poll::Pending` to its
  own poller, and resumes at this point when it is polled again

### Answer

D

### Why

The Reference desugars `.await` into a loop that polls the operand and,
on `Pending`, does `yield Poll::Pending`, which "returns `Poll::Pending`
and, when re-invoked, resumes execution from that point". So `Pending`
propagates up the chain of futures to the executor, and the same
context (and waker) is passed back down on the next poll.

### Why not

- A) Blocking would stall every other task on the thread; `.await`
  never blocks.
- B) Only `spawn` creates tasks; `.await` stays in the current one.
- C) `Poll` has no `None`; the outer future simply reports `Pending`.

## rust-L4-03-pin-future-internals-q10

```yaml
id: rust-L4-03-pin-future-internals-q10
skill: rust
level: L4
lesson: rust-L4-03-pin-future-internals
format: fill-blank
difficulty: 3
tags: [waker, context, testing]
source: https://doc.rust-lang.org/std/task/struct.Waker.html#method.noop
last-verified: 2026-09-26
status: verified
min-version: "Rust 1.85"
```

### Stem

A unit test polls a future by hand and does not care about wake-ups.
Fill in the constructor for a do-nothing waker.

### Code

```rust
use std::future::Future;
use std::pin::pin;
use std::task::{Context, Poll, Waker};

fn main() {
    let mut cx = Context::from_waker(Waker::____());
    let fut = pin!(std::future::ready("ok"));
    assert_eq!(fut.poll(&mut cx), Poll::Ready("ok"));
    println!("passed");
}
```

### Answer

`noop`

### Why

`Waker::noop()` returns a `&'static Waker` whose wake does nothing,
"mostly useful for writing tests that need a `Context` to poll some
futures". Before 1.85 tests had to build a `RawWaker` vtable by hand or
pull in a crate. The program prints `passed`.

### Verified-output

```text
passed
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L4-03-pin-future-internals-q11

```yaml
id: rust-L4-03-pin-future-internals-q11
skill: rust
level: L4
lesson: rust-L4-03-pin-future-internals
format: what-breaks
difficulty: 5
tags: [pin, deref-mut, mem-swap]
source: https://doc.rust-lang.org/std/pin/index.html
last-verified: 2026-09-26
status: verified
```

### Stem

Two pinned futures of the same type are swapped to reorder work. What
does rustc do?

### Scenario

```rust
use std::pin::pin;

async fn job() -> u8 {
    1
}

fn main() {
    let mut a = pin!(job());
    let mut b = pin!(job());
    std::mem::swap(&mut *a, &mut *b);
}
```

### Options

- A) E0596: `Pin<&mut F>` gives no `&mut F` (`DerefMut` needs `F:
  Unpin`), so safe code cannot swap, and thus move, pinned futures
- B) It compiles and swaps them, because both futures have the same
  type and neither one of them has been polled yet at the time of the swap
- C) It compiles, but `swap` panics at runtime with "cannot move a
  pinned value", which is checked by the `Pin` wrapper type
- D) E0382: `a` and `b` were moved into `pin!`, so the names can no
  longer be used after the pinning macros have run on them

### Answer

A

### Why

`mem::swap` needs two `&mut F`, and `Pin<&mut F>` implements `DerefMut`
only when `F: Unpin`. An async fn's future is `!Unpin`, so rustc
reports "cannot borrow data in dereference of `Pin<&mut impl
Future<Output = u8>>` as mutable". Swap the `Pin`s themselves (the
pointers) instead, or box the futures.

### Why not

- B) Pinning is a type-level promise; whether the future was polled
  does not matter to the type system.
- C) The check is at compile time; `Pin` has no runtime flag.
- D) `a` and `b` are the `Pin<&mut _>` values `pin!` produced, and they
  are usable.

### Verified-output

```text
warning: variable does not need to be mutable
 --> rust-L4-03-pin-future-internals-q11.rs:8:9
  |
8 |     let mut a = pin!(job());
  |         ----^
  |         |
  |         help: remove this `mut`
  |
  = note: `#[warn(unused_mut)]` (part of `#[warn(unused)]`) on by default

warning: variable does not need to be mutable
 --> rust-L4-03-pin-future-internals-q11.rs:9:9
  |
9 |     let mut b = pin!(job());
  |         ----^
  |         |
  |         help: remove this `mut`

error[E0596]: cannot borrow data in dereference of `Pin<&mut impl Future<Output = u8>>` as mutable
  --> rust-L4-03-pin-future-internals-q11.rs:10:20
   |
10 |     std::mem::swap(&mut *a, &mut *b);
   |                    ^^^^^^^ cannot borrow as mutable
   |
   = help: trait `DerefMut` is required to modify through a dereference, but it is not implemented for `Pin<&mut impl Future<Output = u8>>`

error[E0596]: cannot borrow data in dereference of `Pin<&mut impl Future<Output = u8>>` as mutable
  --> rust-L4-03-pin-future-internals-q11.rs:10:29
   |
10 |     std::mem::swap(&mut *a, &mut *b);
   |                             ^^^^^^^ cannot borrow as mutable
   |
   = help: trait `DerefMut` is required to modify through a dereference, but it is not implemented for `Pin<&mut impl Future<Output = u8>>`

error: aborting due to 2 previous errors; 2 warnings emitted

For more information about this error, try `rustc --explain E0596`.
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L4-03-pin-future-internals-q12

```yaml
id: rust-L4-03-pin-future-internals-q12
skill: rust
level: L4
lesson: rust-L4-03-pin-future-internals
format: predict-output
difficulty: 5
tags: [future-size, state-machines, await-points]
source: https://doc.rust-lang.org/book/ch17-01-futures-and-syntax.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

Both async blocks allocate a 1 KiB buffer, but only one keeps it alive
across the `.await`. What does rustc 1.98 print?

### Code

```rust
async fn tick() {}

fn main() {
    let a = async {
        let buf = [0u8; 1024];
        tick().await;
        buf[0]
    };
    let b = async {
        let buf = [0u8; 1024];
        let first = buf[0];
        tick().await;
        first
    };
    println!("{} {}", std::mem::size_of_val(&a), std::mem::size_of_val(&b));
}
```

### Answer

`1026 3`

### Why

An async block compiles to a state machine that stores only what must
survive a suspension point. In `a`, `buf` is used after the `.await`, so
all 1024 bytes live in the future (plus state and the inner future). In
`b`, only the `u8` `first` crosses the `.await`. Large futures cost
memory in every task and every `join!`; boxing (`Box::pin`) or shorter
lifetimes shrink them. The exact numbers are the compiler's layout
choice, verified on 1.98.

### Verified-output

```text
1026 3
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)
