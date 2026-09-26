---
lesson: rust-L3-04-shared-state-sync
title: Mutex, RwLock, Condvar & OnceLock
skill: rust
track: concurrency-async
level: L3
status: verified
version-pin: "Rust 1.98 (edition 2024)"
question-count: 12
updated: 2026-09-26
---

## rust-L3-04-shared-state-sync-q01

```yaml
id: rust-L3-04-shared-state-sync-q01
skill: rust
level: L3
lesson: rust-L3-04-shared-state-sync
format: what-breaks
difficulty: 3
tags: [mutex, relock, temporaries]
source: https://doc.rust-lang.org/std/sync/struct.Mutex.html#method.lock
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A one-line refactor sums the lengths of a guarded vector twice. What
happens when it runs?

### Scenario

```rust
use std::sync::Mutex;

fn main() {
    let m = Mutex::new(vec![1, 2]);
    let n = m.lock().unwrap().len() + m.lock().unwrap().len();
    println!("{n}");
}
```

### Options

- A) It prints `4`, because each guard is dropped as soon as its `len()`
  call returns, which is well before the second `lock` begins
- B) It fails to compile with E0499, because the two guards would be two
  mutable borrows of `m` alive inside a single expression
- C) It never prints: the first guard lives until the end of the
  statement, so the second `lock` on the same thread cannot return
- D) It prints `4` on the first run and then panics on later runs,
  because the mutex is poisoned by the double lock at exit

### Answer

C

### Why

Temporaries live until the end of the enclosing statement, so the
first `MutexGuard` is still held when the second `lock()` runs on the
same thread. std: "this function will not return on the second call (it
might panic or deadlock, for example)". On Linux it deadlocks (a real
run hits `timeout`). Bind the length first: `let a = m.lock().unwrap().len();`.

### Why not

- A) Temporary guards are dropped at the end of the full statement, not
  after each method call.
- B) `lock` takes `&self`; two shared borrows compile fine.
- D) Poisoning comes from a panic while holding the lock; nothing
  panics, and there are no "later runs" of a hung process.

### Verified-output

```text
[no further output; killed by `timeout 5`, exit status 124]
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L3-04-shared-state-sync-q02

```yaml
id: rust-L3-04-shared-state-sync-q02
skill: rust
level: L3
lesson: rust-L3-04-shared-state-sync
format: predict-output
difficulty: 4
tags: [if-let-scope, edition-2024, mutex-guard]
source: https://doc.rust-lang.org/edition-guide/rust-2024/temporary-if-let-scope.html
last-verified: 2026-09-26
status: verified
min-version: "Rust 1.85 (edition 2024)"
```

### Stem

Compiled with edition 2024, what does this program print?

### Code

```rust
use std::sync::Mutex;

fn main() {
    let m = Mutex::new(Vec::<u32>::new());
    if let Some(x) = m.lock().unwrap().first().copied() {
        println!("first {x}");
    } else {
        m.lock().unwrap().push(1);
        println!("pushed");
    }
    println!("{:?}", m.lock().unwrap());
}
```

### Answer

```
pushed
[1]
```

### Why

The 2024 edition drops `if let` scrutinee temporaries "before the
program enters the `else` branch instead of after", so the guard from
the condition is gone when `else` locks again. Under edition 2021 the
guard lived through the `else` block and the same program hangs on the
second `lock`.

### Verified-output

```text
pushed
[1]
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L3-04-shared-state-sync-q03

```yaml
id: rust-L3-04-shared-state-sync-q03
skill: rust
level: L3
lesson: rust-L3-04-shared-state-sync
format: fill-blank
difficulty: 3
tags: [condvar, wait, predicate-loop]
source: https://doc.rust-lang.org/std/sync/struct.Condvar.html
last-verified: 2026-09-26
status: verified
```

### Stem

The main thread waits until a worker sets `ready`. Fill the blank in
the wait loop.

### Code

```rust
use std::sync::{Arc, Condvar, Mutex};
use std::thread;

fn main() {
    let pair = Arc::new((Mutex::new(false), Condvar::new()));
    let p2 = Arc::clone(&pair);
    thread::spawn(move || {
        let (lock, cvar) = &*p2;
        *lock.lock().unwrap() = true;
        cvar.notify_one();
    });
    let (lock, cvar) = &*pair;
    let mut ready = lock.lock().unwrap();
    while !*ready {
        ready = cvar.____(ready).unwrap();
    }
    println!("ready = {}", *ready);
}
```

### Answer

`wait`

### Why

`Condvar::wait` takes the guard by value, atomically unlocks the mutex
and blocks, then re-acquires the lock and hands the guard back before
returning. Checking `ready` under the lock first means a notification
sent before the wait is never lost. The program prints `ready = true`.

### Verified-output

```text
ready = true
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L3-04-shared-state-sync-q04

```yaml
id: rust-L3-04-shared-state-sync-q04
skill: rust
level: L3
lesson: rust-L3-04-shared-state-sync
format: mcq
difficulty: 3
tags: [condvar, spurious-wakeups]
source: https://doc.rust-lang.org/std/sync/struct.Condvar.html#method.wait
last-verified: 2026-09-26
status: verified
```

### Stem

In review, someone proposes replacing `while !*ready { ... wait ... }`
with a single `if !*ready { ... wait ... }`. What is the objection?

### Options

- A) `wait` may return without any notification, so the predicate has
  to be re-checked each time `wait` returns to the caller
- B) `wait` returns without re-acquiring the mutex, so the loop is what
  takes the lock again before `ready` can be read safely
- C) `notify_one` wakes a random waiting thread, so the loop lets each
  thread retry until the notification finally reaches it
- D) `wait` panics if the flag is already `true`, so the loop exists to
  skip that call whenever the worker was the faster thread

### Answer

A

### Why

std: "this function is susceptible to spurious wakeups. Condition
variables normally have a boolean predicate associated with them, and
the predicate must always be checked each time this function returns".
`wait_while` wraps the same loop.

### Why not

- B) `wait` re-acquires the lock before it returns; that is why it
  returns a guard.
- C) Which waiter wakes is not the reason for the loop; one waiter
  still needs the loop.
- D) `wait` never inspects the data; with `while`, it is simply not
  called when `ready` is already `true`.

## rust-L3-04-shared-state-sync-q05

```yaml
id: rust-L3-04-shared-state-sync-q05
skill: rust
level: L3
lesson: rust-L3-04-shared-state-sync
format: predict-output
difficulty: 3
tags: [oncelock, lazy-init, statics]
source: https://doc.rust-lang.org/std/sync/struct.OnceLock.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```rust
use std::sync::OnceLock;

static CONFIG: OnceLock<String> = OnceLock::new();

fn config() -> &'static str {
    CONFIG.get_or_init(|| {
        println!("loading");
        String::from("prod")
    })
}

fn main() {
    let a = config();
    let b = config();
    println!("{a} {b}");
}
```

### Answer

```
loading
prod prod
```

### Why

`get_or_init` runs the closure only if the cell is empty; later calls
return a reference to the stored value. Because the cell is a
`static`, that reference is `&'static`, so `config()` can hand out
`&'static str` without leaking.

### Verified-output

```text
loading
prod prod
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L3-04-shared-state-sync-q06

```yaml
id: rust-L3-04-shared-state-sync-q06
skill: rust
level: L3
lesson: rust-L3-04-shared-state-sync
format: mcq
difficulty: 3
tags: [lazylock, oncelock, statics]
source: https://doc.rust-lang.org/std/sync/struct.LazyLock.html
last-verified: 2026-09-26
status: verified
min-version: "Rust 1.80"
```

### Stem

A global regex table can be built the same way every time, while a
global DB handle needs a URL that `main` reads from `argv`. Which types
fit each?

### Options

- A) `OnceLock` for both, because `LazyLock` can only be used in local
  variables and cannot be placed in a `static` item at all
- B) `LazyLock` for both, because a `LazyLock` closure can capture the
  URL from `main` when `main` first touches the static
- C) `Mutex<Option<T>>` for both, because neither cell type allows a
  shared `&'static` reference to the value to be handed out
- D) `LazyLock` for the table, whose closure is fixed at declaration;
  `OnceLock` for the handle, set at runtime with `set`

### Answer

D

### Why

`LazyLock::new` takes its initializer where the static is declared,
and it runs "on the first access" — a `static` initializer cannot
capture runtime values like `argv`. `OnceLock` is empty until code
calls `set` or `get_or_init` with whatever value it has, so `main` can
fill it after parsing arguments.

### Why not

- A) std says `LazyLock` "can be used in statics".
- B) A `static` initializer cannot capture `main`'s locals; the closure
  could only re-read `argv` itself, not receive the parsed value.
- C) Both cells hand out `&T` after initialization; a `Mutex` is needed
  only for later mutation.

## rust-L3-04-shared-state-sync-q07

```yaml
id: rust-L3-04-shared-state-sync-q07
skill: rust
level: L3
lesson: rust-L3-04-shared-state-sync
format: debug-snippet
difficulty: 3
tags: [statics, const-fn, e0015]
source: https://doc.rust-lang.org/std/sync/struct.LazyLock.html
last-verified: 2026-09-26
status: verified
```

### Stem

A global cache fails with E0015 "cannot call non-const associated
function `HashMap::<String, u32>::new` in statics". What is the fix?

### Code

```rust
use std::collections::HashMap;
use std::sync::Mutex;

static CACHE: Mutex<HashMap<String, u32>> = Mutex::new(HashMap::new());

fn main() {
    CACHE.lock().unwrap().insert("a".into(), 1);
    println!("{}", CACHE.lock().unwrap().len());
}
```

### Options

- A) Replace `Mutex` with `RwLock`, whose `new` is a `const fn` that
  accepts any value, including one built by `HashMap::new()`
- B) Wrap it as `LazyLock<Mutex<HashMap<..>>>` built with
  `LazyLock::new(|| Mutex::new(HashMap::new()))`
- C) Declare it `static mut` instead, because mutable statics may be
  initialized with any expression at the start of `main`
- D) Replace `static` with `const`, so a fresh map is built at each use
  site and no call is evaluated at compile time

### Answer

B

### Why

A `static` initializer is evaluated at compile time, and
`HashMap::new` is not `const` (its hasher is seeded randomly at
runtime). `LazyLock` defers the call to the first access; rustc's own
note suggests "wrapping this expression in `std::sync::LazyLock::new(||
...)`". `Mutex::new` itself is `const`, so `Mutex::new(Vec::new())`
would compile directly.

### Why not

- A) `RwLock::new` being `const` does not make its argument `const`.
- C) `static mut` has the same compile-time initializer rule.
- D) A `const` item is inlined per use: each `CACHE` would be a new,
  empty map, so inserts would vanish.

### Verified-output

```text
error[E0015]: cannot call non-const associated function `HashMap::<String, u32>::new` in statics
 --> rust-L3-04-shared-state-sync-q07.rs:4:56
  |
4 | static CACHE: Mutex<HashMap<String, u32>> = Mutex::new(HashMap::new());
  |                                                        ^^^^^^^^^^^^^^
  |
  = note: calls in statics are limited to constant functions, tuple structs and tuple variants
  = note: consider wrapping this expression in `std::sync::LazyLock::new(|| ...)`

error: aborting due to 1 previous error

For more information about this error, try `rustc --explain E0015`.
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L3-04-shared-state-sync-q08

```yaml
id: rust-L3-04-shared-state-sync-q08
skill: rust
level: L3
lesson: rust-L3-04-shared-state-sync
format: what-breaks
difficulty: 4
tags: [rwlock, upgrade, self-deadlock]
source: https://doc.rust-lang.org/std/sync/struct.RwLock.html#method.write
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A config reload reads the value and, if stale, writes a new one. What
happens?

### Scenario

```rust
use std::sync::RwLock;

fn main() {
    let cfg = RwLock::new(1);
    let r = cfg.read().unwrap();
    if *r == 1 {
        *cfg.write().unwrap() = 2;
    }
    println!("{}", *cfg.read().unwrap());
}
```

### Options

- A) It hangs or panics: `write` waits for all readers to leave, and
  this thread still holds the read guard `r`
- B) It prints `2`, because `std` upgrades a read guard to a write lock
  in place when the same thread asks for write access
- C) It fails to compile with E0502, because `r` borrows `cfg` shared
  while `write` needs an exclusive borrow of it
- D) It prints `1`, because the write is buffered by the lock and only
  applied once every read guard has been dropped

### Answer

A

### Why

`std::sync::RwLock` has no upgrade. `write` blocks until no readers
remain, and the reader is this same thread, holding `r` until the end
of `main`. std: `write` "might panic when called if the lock is already
held by the current thread". On Linux it deadlocks. Drop `r` first, or
take the write lock once and check inside it.

### Why not

- B) There is no in-place upgrade in `std`.
- C) Both `read` and `write` take `&self`; the borrow checker cannot see
  the lock state.
- D) The lock does not buffer writes; `write` only returns once it
  holds exclusive access.

### Verified-output

```text
[no further output; killed by `timeout 5`, exit status 124]
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L3-04-shared-state-sync-q09

```yaml
id: rust-L3-04-shared-state-sync-q09
skill: rust
level: L3
lesson: rust-L3-04-shared-state-sync
format: predict-output
difficulty: 3
tags: [try-lock, mutex-guard, drop]
source: https://doc.rust-lang.org/std/sync/struct.Mutex.html#method.try_lock
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```rust
use std::sync::Mutex;

fn main() {
    let m = Mutex::new(0);
    let g = m.lock().unwrap();
    println!("{}", m.try_lock().is_err());
    drop(g);
    println!("{}", m.try_lock().is_ok());
}
```

### Answer

```
true
true
```

### Why

`try_lock` never blocks: while `g` is alive it returns
`Err(TryLockError::WouldBlock)`, so the first line is `true` instead of
a self-deadlock. After `drop(g)` the lock is free and `try_lock`
succeeds. The first probe's temporary result is dropped at the end of
its statement.

### Verified-output

```text
true
true
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L3-04-shared-state-sync-q10

```yaml
id: rust-L3-04-shared-state-sync-q10
skill: rust
level: L3
lesson: rust-L3-04-shared-state-sync
format: mcq
difficulty: 4
tags: [rwlock, sync-bounds, cell]
source: https://doc.rust-lang.org/std/sync/struct.RwLock.html
last-verified: 2026-09-26
status: verified
```

### Stem

`Arc<Mutex<Cell<i32>>>` moves into `thread::spawn` fine, but
`Arc<RwLock<Cell<i32>>>` fails with "`Cell<i32>` cannot be shared
between threads safely". Why the difference?

### Options

- A) `RwLock` is not `Send` at all, because its read guards count
  readers with a plain integer that is not updated atomically
- B) `Mutex` copies the value into each thread that locks it, so the
  `Cell` inside it is never actually shared between any threads
- C) `RwLock<T>: Sync` needs `T: Send + Sync`, since readers share `&T`
  at once; `Mutex<T>: Sync` only needs `T: Send`
- D) `Cell` is only `Send` inside a `Mutex`, because `Mutex` has a
  special impl that marks every value it holds as `Send`

### Answer

C

### Why

std declares `impl<T: ?Sized + Send> Sync for Mutex<T>` but
`impl<T: ?Sized + Send + Sync> Sync for RwLock<T>`. A mutex gives one
thread at a time `&mut T`, so `T` only has to move between threads.
An `RwLock` lets many readers hold `&T` at the same moment, and `Cell`
could then be mutated through two `&Cell` concurrently.

### Why not

- A) `RwLock<T>` is `Send` when `T: Send`; the failure is the `Sync`
  bound that `Arc` needs.
- B) `Mutex` hands out a guard to the one shared value; nothing is
  copied.
- D) `Cell<i32>` is `Send` everywhere; what it lacks is `Sync`.

## rust-L3-04-shared-state-sync-q11

```yaml
id: rust-L3-04-shared-state-sync-q11
skill: rust
level: L3
lesson: rust-L3-04-shared-state-sync
format: what-breaks
difficulty: 3
tags: [lock-ordering, deadlock]
source: https://doc.rust-lang.org/std/sync/struct.Mutex.html
last-verified: 2026-09-26
status: verified
```

### Stem

Two transfer threads run concurrently and lock the same two account
mutexes. What can happen, and what prevents it?

### Scenario

```rust
// thread 1
let a = acct_a.lock().unwrap();
let b = acct_b.lock().unwrap();
// thread 2
let b = acct_b.lock().unwrap();
let a = acct_a.lock().unwrap();
```

### Options

- A) Mutex poisoning on both accounts; prevent it by calling
  `clear_poison` on both mutexes after each transfer completes
- B) Deadlock, each thread holding one lock and waiting on the other;
  prevent it by always locking the accounts in one global order
- C) A data race on the balances; prevent it by switching both locks
  from `Mutex` to `RwLock` so that the reads can run concurrently
- D) A compile error from the borrow checker; prevent it by merging the
  two accounts into one struct that has a single `&mut` borrow

### Answer

B

### Why

If thread 1 holds `a` and thread 2 holds `b`, each waits forever for
the other's lock — a lock-order inversion. Rust prevents data races at
compile time but not deadlocks. A total order (for example, by account
id) makes the cycle impossible; a single lock over both is the other
fix.

### Why not

- A) Poisoning needs a panic while locked; nothing panics.
- C) Both threads write, so `RwLock` gives no extra concurrency, and the
  locks already prevent races.
- D) Locks are acquired through `&self` at runtime; the borrow checker
  cannot see lock order.

## rust-L3-04-shared-state-sync-q12

```yaml
id: rust-L3-04-shared-state-sync-q12
skill: rust
level: L3
lesson: rust-L3-04-shared-state-sync
format: predict-output
difficulty: 3
tags: [oncelock, set, first-writer-wins]
source: https://doc.rust-lang.org/std/sync/struct.OnceLock.html#method.set
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```rust
use std::sync::OnceLock;

fn main() {
    let c = OnceLock::new();
    let first = c.set(1);
    let second = c.set(2);
    println!("{first:?} {second:?} {:?}", c.get());
}
```

### Answer

`Ok(()) Err(2) Some(1)`

### Why

std: `set` "Returns `Ok(())` if the cell was uninitialized and
`Err(value)` if the cell was already initialized". The rejected value is
handed back inside the `Err`, and the first value stays; a `OnceLock` is
never overwritten through `&self`.

### Verified-output

```text
Ok(()) Err(2) Some(1)
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)
