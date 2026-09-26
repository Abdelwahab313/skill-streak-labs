---
lesson: rust-L2-07-threads-send-sync
title: Threads, Send & Sync
skill: rust
track: concurrency-async
level: L2
status: verified
version-pin: "Rust 1.98 (edition 2024)"
question-count: 12
updated: 2026-09-26
---

## rust-L2-07-threads-send-sync-q01

```yaml
id: rust-L2-07-threads-send-sync-q01
skill: rust
level: L2
lesson: rust-L2-07-threads-send-sync
format: predict-output
difficulty: 2
tags: [thread-spawn, join, return-values]
source: https://doc.rust-lang.org/std/thread/struct.JoinHandle.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```rust
use std::thread;

fn main() {
    let h = thread::spawn(|| 2 + 3);
    println!("{}", h.join().unwrap());
}
```

### Answer

`5`

### Why

`thread::spawn` returns a `JoinHandle<T>` where `T` is the closure's
return type. `join` waits for the thread to finish and returns
`Result<T>` — `Ok(5)` here — so a thread can hand back its result
without any channel or shared state.

## rust-L2-07-threads-send-sync-q02

```yaml
id: rust-L2-07-threads-send-sync-q02
skill: rust
level: L2
lesson: rust-L2-07-threads-send-sync
format: debug-snippet
difficulty: 2
tags: [mutex, arc, e0382]
source: https://doc.rust-lang.org/book/ch16-03-shared-state.html
last-verified: 2026-09-26
status: verified
```

### Stem

rustc reports ``error[E0382]: use of moved value: `counter` `` —
"value moved into closure here, in previous iteration of loop". What is
the fix?

### Code

```rust
use std::sync::Mutex;
use std::thread;

fn main() {
    let counter = Mutex::new(0);
    let mut handles = vec![];
    for _ in 0..10 {
        let handle = thread::spawn(move || {
            *counter.lock().unwrap() += 1;
        });
        handles.push(handle);
    }
    for h in handles {
        h.join().unwrap();
    }
}
```

### Options

- A) Remove `move`, so each thread borrows the one `Mutex` instead of
  taking it, since the lock already prevents data races
- B) Wrap it as `Rc::new(Mutex::new(0))` and `Rc::clone` it once per
  iteration, giving each thread its own owning handle
- C) Wrap it as `Arc::new(Mutex::new(0))` and move an `Arc::clone` into
  each thread, so all threads share one mutex
- D) Create a new `Mutex::new(0)` inside the loop for each thread, so
  that no two threads ever contend for the same lock

### Answer

C

### Why

The first iteration moves the `Mutex` into its closure; the second has
nothing left to move. Shared ownership across threads needs `Arc`, whose
atomic count makes clones `Send`. Each thread gets an `Arc` pointing at
the same `Mutex`, which provides the interior mutability.

### Why not

- A) Without `move`, the closure borrows a local, and `thread::spawn`
  requires `'static` — E0373.
- B) `Rc` is not `Send`; that fails with ``Rc<Mutex<i32>>` cannot be
  sent between threads safely``.
- D) Ten independent counters each end at 1; the shared total is lost.

## rust-L2-07-threads-send-sync-q03

```yaml
id: rust-L2-07-threads-send-sync-q03
skill: rust
level: L2
lesson: rust-L2-07-threads-send-sync
format: predict-output
difficulty: 2
tags: [arc-mutex, join]
source: https://doc.rust-lang.org/book/ch16-03-shared-state.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```rust
use std::sync::{Arc, Mutex};
use std::thread;

fn main() {
    let counter = Arc::new(Mutex::new(0));
    let mut handles = vec![];
    for _ in 0..10 {
        let c = Arc::clone(&counter);
        handles.push(thread::spawn(move || {
            *c.lock().unwrap() += 1;
        }));
    }
    for h in handles {
        h.join().unwrap();
    }
    println!("{}", *counter.lock().unwrap());
}
```

### Answer

`10`

### Why

Every increment happens while holding the lock, so none are lost, and
all ten threads are joined before the final read. The interleaving
varies from run to run; the total does not.

## rust-L2-07-threads-send-sync-q04

```yaml
id: rust-L2-07-threads-send-sync-q04
skill: rust
level: L2
lesson: rust-L2-07-threads-send-sync
format: mcq
difficulty: 3
tags: [send, sync, marker-traits]
source: https://doc.rust-lang.org/book/ch16-04-extensible-concurrency-sync-and-send.html
last-verified: 2026-09-26
status: verified
```

### Stem

In an interview you are asked to define `Sync` precisely. Which
statement is correct?

### Options

- A) `T: Sync` means values of `T` can be moved into another thread,
  transferring ownership of the value to that thread
- B) `T: Sync` means `&T` is `Send`: shared references to `T` can be
  used from several threads at the same time safely
- C) `T: Sync` means every method on `T` takes a lock internally, so
  calls from different threads are serialized
- D) `T: Sync` means `T` has no interior mutability, so all its data is
  read-only once it is shared between threads

### Answer

B

### Why

The Book: "any type `T` implements `Sync` if `&T` ... implements
`Send`". `Send` is about transferring ownership; `Sync` is about sharing
by reference. Both are auto traits, derived from a type's fields.

### Why not

- A) That is the definition of `Send`.
- C) `Sync` is a compile-time marker; it implies no locking (`i32` is
  `Sync` with no lock at all).
- D) `Mutex<T>` and atomics have interior mutability and are `Sync`;
  `Cell`/`RefCell` are `!Sync` because their mutation is unsynchronized.

## rust-L2-07-threads-send-sync-q05

```yaml
id: rust-L2-07-threads-send-sync-q05
skill: rust
level: L2
lesson: rust-L2-07-threads-send-sync
format: fill-blank
difficulty: 2
tags: [arc, clone]
source: https://doc.rust-lang.org/book/ch16-03-shared-state.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so each worker thread gets its own handle to the shared
counter.

### Code

```rust
use std::sync::{Arc, Mutex};
use std::thread;

fn main() {
    let counter = Arc::new(Mutex::new(0));
    let c = Arc::____(&counter);
    thread::spawn(move || *c.lock().unwrap() += 1).join().unwrap();
    println!("{}", *counter.lock().unwrap());
}
```

### Answer

`clone`

### Why

`Arc::clone(&counter)` creates another owning pointer to the same
allocation and atomically increments the count; the clone moves into the
thread while `main` keeps `counter`. The program prints `1`.

## rust-L2-07-threads-send-sync-q06

```yaml
id: rust-L2-07-threads-send-sync-q06
skill: rust
level: L2
lesson: rust-L2-07-threads-send-sync
format: predict-output
difficulty: 2
tags: [mpsc, channels, receiver-iterator]
source: https://doc.rust-lang.org/book/ch16-02-message-passing.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```rust
use std::sync::mpsc;
use std::thread;

fn main() {
    let (tx, rx) = mpsc::channel();
    let h = thread::spawn(move || {
        for i in 1..=3 {
            tx.send(i).unwrap();
        }
    });
    h.join().unwrap();
    let v: Vec<i32> = rx.iter().collect();
    println!("{v:?}");
}
```

### Answer

`[1, 2, 3]`

### Why

The channel is unbounded, so all three sends complete before `join`
returns. The only `tx` moved into the thread and was dropped when the
thread ended, closing the channel — so `rx.iter()` yields the buffered
values in FIFO order and then stops.

## rust-L2-07-threads-send-sync-q07

```yaml
id: rust-L2-07-threads-send-sync-q07
skill: rust
level: L2
lesson: rust-L2-07-threads-send-sync
format: debug-snippet
difficulty: 2
tags: [mpsc, send, e0382]
source: https://doc.rust-lang.org/book/ch16-02-message-passing.html
last-verified: 2026-09-26
status: verified
```

### Stem

rustc reports ``error[E0382]: borrow of moved value: `val` `` on the
`println!` inside the thread. Why?

### Code

```rust
use std::sync::mpsc;
use std::thread;

fn main() {
    let (tx, rx) = mpsc::channel();
    thread::spawn(move || {
        let val = String::from("hi");
        tx.send(val).unwrap();
        println!("sent {val}");
    });
    println!("{}", rx.recv().unwrap());
}
```

### Options

- A) `send` takes ownership of `val`, so after the call the receiving
  side owns the `String` and the sender cannot touch it
- B) `send` borrows `val` until `recv` returns on the main thread, so
  the sender must wait before it may read `val` again
- C) `println!` inside a spawned thread needs `val` to be `'static`, and
  a `String` created in the closure does not qualify for it
- D) `tx` was moved into the closure, and the compiler reports that
  earlier move against `val`, the first value that passes through it

### Answer

A

### Why

`send(t: T)` takes its argument by value; once sent, ownership passes
through the channel to the receiver. Using `val` afterwards could race
with the other thread modifying or dropping it, so the compiler forbids
it. Print before sending, or send a clone.

### Why not

- B) Channels transfer ownership; no borrow spans the two threads.
- C) Locals created inside the closure can be printed freely; `'static`
  constrains the closure's captures, not its locals.
- D) Moving `tx` in is correct and unrelated; the error names `val`
  because `val` itself moved.

## rust-L2-07-threads-send-sync-q08

```yaml
id: rust-L2-07-threads-send-sync-q08
skill: rust
level: L2
lesson: rust-L2-07-threads-send-sync
format: what-breaks
difficulty: 3
tags: [mpsc, channel-close, hang]
source: https://doc.rust-lang.org/book/ch16-02-message-passing.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A fan-in PR clones the sender for each worker and then drains the
receiver. What happens at runtime?

### Scenario

```rust
let (tx, rx) = mpsc::channel();
for id in 0..3 {
    let tx = tx.clone();
    thread::spawn(move || tx.send(id).unwrap());
}
for msg in rx {
    println!("got {msg}");
}
println!("all workers done");
```

### Options

- A) It fails to compile with E0382, because `tx` is moved into the
  first worker and cannot be cloned on the second iteration
- B) It prints three `got` lines and `all workers done`, because the
  loop ends once every worker thread has finished sending
- C) It panics in a worker at `send`, because three threads sending on
  one channel at once is a data race that `unwrap` exposes
- D) It prints three `got` lines and then hangs, because `main` still
  holds the original `tx`, so the channel never closes

### Answer

D

### Why

`for msg in rx` ends only when *every* sender is dropped. The workers'
clones are dropped when they finish, but the original `tx` lives in
`main` until the end of the function — after the loop. So `recv` blocks
forever; running it under `timeout 5` prints the three lines and never
reaches `all workers done`. Add `drop(tx);` before the loop.

### Why not

- A) Each iteration clones from `tx` and moves the *clone*; the
  original is never moved.
- B) Worker completion does not close the channel; sender count does.
- C) `mpsc` senders are designed for concurrent use; the channel
  synchronizes them.

## rust-L2-07-threads-send-sync-q09

```yaml
id: rust-L2-07-threads-send-sync-q09
skill: rust
level: L2
lesson: rust-L2-07-threads-send-sync
format: mcq
difficulty: 3
tags: [mutex-poisoning, panics]
source: https://doc.rust-lang.org/std/sync/struct.Mutex.html
last-verified: 2026-09-26
status: verified
```

### Stem

A worker thread panics while holding a `std::sync::Mutex` guard. What
does the next `lock()` from another thread return?

### Options

- A) It blocks forever, because the guard was never dropped and the
  lock stays held by the thread that panicked
- B) It returns `Ok(guard)` as usual, because the guard's `Drop` impl
  releases the lock and clears all state during unwinding
- C) It returns `Err(PoisonError)`, flagging possibly inconsistent
  data; `into_inner()` on the error still yields the guard
- D) It panics immediately in the calling thread too, propagating the
  worker's panic to every thread that uses the same mutex

### Answer

C

### Why

Unwinding drops the guard and releases the lock, but the mutex records
that its holder panicked: it is *poisoned*, and `lock` returns
`Err(PoisonError)` from then on (until `clear_poison` is called). That
is why `lock().unwrap()` is common — it propagates the panic
deliberately — while `PoisonError::into_inner` lets you recover the
data.

### Why not

- A) The guard is dropped during unwinding, so the lock is released.
- B) Release happens, but the poison flag persists; the result is
  `Err`, not `Ok`.
- D) `lock` reports poisoning as a value; only an `unwrap` on it would
  panic.

## rust-L2-07-threads-send-sync-q10

```yaml
id: rust-L2-07-threads-send-sync-q10
skill: rust
level: L2
lesson: rust-L2-07-threads-send-sync
format: predict-output
difficulty: 3
tags: [scoped-threads, borrowing]
source: https://doc.rust-lang.org/std/thread/fn.scope.html
last-verified: 2026-09-26
status: verified
min-version: "Rust 1.63"
```

### Stem

What happens when this program is compiled and run?

### Code

```rust
use std::thread;

fn main() {
    let mut v = vec![1, 2, 3];
    let mut total = 0;
    thread::scope(|s| {
        s.spawn(|| total = v.iter().sum());
    });
    v.push(4);
    println!("{total} {}", v.len());
}
```

### Options

- A) It fails with E0373, because the spawned closure borrows `v` and
  `total`, which may not outlive `main`'s stack frame
- B) It prints `6 4`, because scoped threads may borrow locals and are
  all joined before `thread::scope` returns
- C) It prints `0 4`, because the main thread reads `total` before the
  scoped thread has written the sum into it
- D) It fails with E0502, because `v.push(4)` needs `&mut v` while the
  scoped thread may still hold a shared borrow of it

### Answer

B

### Why

`thread::scope` (stable since 1.63) guarantees every thread spawned in
the scope is joined before it returns, so those threads may borrow
non-`'static` data — even mutably, as with `total`. After the scope,
the borrows are over, so `v.push(4)` is fine.

### Why not

- A) E0373 is the `thread::spawn` error; scoped `s.spawn` does not
  require `'static`.
- C) The implicit join at the end of the scope happens before `println!`.
- D) The borrow ends with the scope, before `push`.

## rust-L2-07-threads-send-sync-q11

```yaml
id: rust-L2-07-threads-send-sync-q11
skill: rust
level: L2
lesson: rust-L2-07-threads-send-sync
format: mcq
difficulty: 3
tags: [refcell, sync, arc]
source: https://doc.rust-lang.org/book/ch16-04-extensible-concurrency-sync-and-send.html
last-verified: 2026-09-26
status: verified
```

### Stem

Moving an `Arc<RefCell<i32>>` clone into `thread::spawn` fails with
``RefCell<i32>` cannot be shared between threads safely``. What is the
chain of reasoning?

### Options

- A) `Arc` requires `T: Copy` to be sent between threads, and a
  `RefCell` cannot be `Copy` because it tracks active borrows
- B) `RefCell<i32>` is not `Send`, because its value is pinned to the
  thread that created it and cannot be moved to another one
- C) `Arc` is only `Send` inside `thread::scope`, since outside a scope
  the compiler cannot prove the count outlives the thread
- D) `RefCell` is `!Sync` (unsynchronized borrow counter), and
  `Arc<T>` is `Send` only when `T: Send + Sync`

### Answer

D

### Why

Sharing an `Arc<T>` gives several threads `&T` at once, so `Arc<T>:
Send` requires `T: Sync` (and `Send`). `RefCell`'s runtime borrow
counter uses plain integers, so two threads could both think they hold
the only `&mut`. rustc's note suggests `RwLock`; `Mutex` works too.

### Why not

- A) `Arc` has no `Copy` requirement; `Arc<String>` crosses threads.
- B) `RefCell<i32>` *is* `Send` (moving it whole is fine); it is `Sync`
  that it lacks.
- C) `Arc` exists precisely for `'static` sharing with `thread::spawn`.

## rust-L2-07-threads-send-sync-q12

```yaml
id: rust-L2-07-threads-send-sync-q12
skill: rust
level: L2
lesson: rust-L2-07-threads-send-sync
format: predict-output
difficulty: 2
tags: [join, thread-panic]
source: https://doc.rust-lang.org/std/thread/struct.JoinHandle.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print to stdout, and does `main` itself panic?

### Code

```rust
use std::thread;

fn main() {
    let h = thread::spawn(|| {
        panic!("worker failed");
    });
    let r = h.join();
    println!("{}", r.is_err());
}
```

### Answer

stdout is `true`, and `main` does not panic (exit status 0). The
worker's panic message goes to stderr.

### Why

A panic unwinds only the thread it happens in. `join` then returns
`Err` carrying the panic payload instead of propagating the panic, so
`main` decides what to do — here it just prints `true`. Calling
`.unwrap()` on the result is what would re-panic in `main`.
