---
lesson: rust-L3-03-async-await-basics
title: async/await & futures
skill: rust
track: concurrency-async
level: L3
status: verified
version-pin: "Rust 1.98 (edition 2024)"
question-count: 12
updated: 2026-09-26
---

## rust-L3-03-async-await-basics-q01

```yaml
id: rust-L3-03-async-await-basics-q01
skill: rust
level: L3
lesson: rust-L3-03-async-await-basics
format: predict-output
difficulty: 3
tags: [lazy-futures, await]
source: https://doc.rust-lang.org/book/ch17-01-futures-and-syntax.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

What does this tokio program print?

### Code

```rust
async fn say(s: &str) {
    println!("{s}");
}

#[tokio::main]
async fn main() {
    let f = say("a");
    println!("b");
    f.await;
    println!("c");
}
```

### Answer

```
b
a
c
```

### Why

Calling an `async fn` only builds a future; none of its body runs
until the future is polled. The Book: "futures in Rust are lazy: they
don’t do anything until you ask them to with the `await` keyword." So
`a` prints at `f.await`, after `b`.

### Verified-output

```text
b
a
c
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu), tokio 1.53.1 (cargo, features = ["full"])

## rust-L3-03-async-await-basics-q02

```yaml
id: rust-L3-03-async-await-basics-q02
skill: rust
level: L3
lesson: rust-L3-03-async-await-basics
format: predict-output
difficulty: 3
tags: [join, concurrency, tokio]
source: https://docs.rs/tokio/1.53.1/tokio/macro.join.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```rust
use std::time::Duration;
use tokio::time::sleep;

async fn task(name: &str, ms: u64) -> &str {
    sleep(Duration::from_millis(ms)).await;
    println!("{name} done");
    name
}

#[tokio::main]
async fn main() {
    let (x, y) = tokio::join!(task("slow", 200), task("fast", 50));
    println!("{x} {y}");
}
```

### Answer

```
fast done
slow done
slow fast
```

### Why

`join!` polls both futures concurrently, so each finishes when its own
timer fires: `fast` at about 50 ms, `slow` at about 200 ms. The result
tuple keeps the argument order, not the completion order. Awaiting the
two calls one after the other would print `slow done` first and take
about 250 ms in total.

### Verified-output

```text
fast done
slow done
slow fast
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu), tokio 1.53.1 (cargo, features = ["full"])

## rust-L3-03-async-await-basics-q03

```yaml
id: rust-L3-03-async-await-basics-q03
skill: rust
level: L3
lesson: rust-L3-03-async-await-basics
format: what-breaks
difficulty: 4
tags: [blocking, current-thread-runtime, thread-sleep]
source: https://docs.rs/tokio/1.53.1/tokio/task/fn.spawn_blocking.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

On a single-threaded runtime, a handler uses `std::thread::sleep`
after spawning a task. What does the program print?

### Scenario

```rust
use std::time::Duration;

#[tokio::main(flavor = "current_thread")]
async fn main() {
    tokio::spawn(async {
        println!("tick");
    });
    std::thread::sleep(Duration::from_millis(200));
    println!("main slept");
    tokio::time::sleep(Duration::from_millis(10)).await;
    println!("main done");
}
```

### Options

- A) `tick`, then `main slept`, then `main done`, since `spawn` starts
  the task running on another thread right away
- B) `main slept`, then `tick`, then `main done`, since the task can
  run only once `main` yields at its first `.await`
- C) `main slept` and `main done` only, since a task spawned without
  awaiting its handle is dropped when `main` sleeps
- D) Nothing, then a panic, since `std::thread::sleep` is rejected by
  tokio when it is called inside of an async context

### Answer

B

### Why

A current-thread runtime runs every task on the one thread, and it can
switch tasks only when a future yields at an `.await`.
`std::thread::sleep` blocks that thread, so the spawned task waits.
tokio's docs: blocking "without yielding is problematic, as it may
prevent the executor from driving other futures forward". Use
`tokio::time::sleep(..).await` or `spawn_blocking`.

### Why not

- A) That holds on the multi-thread runtime, where a worker thread can
  pick the task up; here there is only one thread.
- C) Spawned tasks run whether or not the handle is awaited; they are
  dropped only when the runtime shuts down.
- D) tokio does not detect `std::thread::sleep`; it just blocks.

### Verified-output

```text
main slept
tick
main done
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu), tokio 1.53.1 (cargo, features = ["full"])

## rust-L3-03-async-await-basics-q04

```yaml
id: rust-L3-03-async-await-basics-q04
skill: rust
level: L3
lesson: rust-L3-03-async-await-basics
format: debug-snippet
difficulty: 4
tags: [send-futures, mutex-guard, tokio-spawn]
source: https://docs.rs/tokio/1.53.1/tokio/task/fn.spawn.html
last-verified: 2026-09-26
status: verified
```

### Stem

`tokio::spawn` rejects this task with "future cannot be sent between
threads safely". Which change fixes it with the smallest diff?

### Code

```rust
use std::sync::{Arc, Mutex};
use std::time::Duration;

async fn save(n: u32) {
    tokio::time::sleep(Duration::from_millis(1)).await;
    println!("saved {n}");
}

#[tokio::main]
async fn main() {
    let count = Arc::new(Mutex::new(0u32));
    let c = Arc::clone(&count);
    let h = tokio::spawn(async move {
        let mut g = c.lock().unwrap();
        *g += 1;
        save(*g).await;
    });
    h.await.unwrap();
}
```

### Options

- A) Replace `Arc` with `Rc`, because reference counting done without
  atomics lets the future stay on one thread and skip `Send`
- B) Replace `tokio::spawn` with `std::thread::spawn`, which accepts
  futures that are not `Send` and runs them on a new thread
- C) Add `+ Send` after `async move`, so the compiler knows that the
  async block is meant to be sent between threads safely
- D) Copy the value out and drop the guard before `.await`, so no
  `MutexGuard` is held across the suspension point in the task

### Answer

D

### Why

`spawn` requires `F: Future + Send + 'static`, and a future is `Send`
only if everything alive across an `.await` is `Send`.
`std::sync::MutexGuard` is not, and here it lives until the end of the
block. Writing `let n = { let mut g = c.lock().unwrap(); *g += 1; *g };`
then `save(n).await` ends the guard before the suspension point.

### Why not

- A) `Rc` is itself `!Send`, so the task becomes even less sendable.
- B) `std::thread::spawn` takes a closure, not a future; the async block
  would never be polled.
- C) There is no `+ Send` syntax on async blocks; `Send` is inferred
  from what the future holds.

### Verified-output

```text
error: future cannot be sent between threads safely
   --> src/bin/rust-L3-03-async-await-basics-q04.rs:13:13
    |
 13 |       let h = tokio::spawn(async move {
    |  _____________^
 14 | |         let mut g = c.lock().unwrap();
 15 | |         *g += 1;
 16 | |         save(*g).await;
 17 | |     });
    | |______^ future created by async block is not `Send`
    |
    = help: within `{async block@src/bin/rust-L3-03-async-await-basics-q04.rs:13:26: 13:36}`, the trait `Send` is not implemented for `std::sync::MutexGuard<'_, u32>`
note: future is not `Send` as this value is used across an await
   --> src/bin/rust-L3-03-async-await-basics-q04.rs:16:18
    |
 14 |         let mut g = c.lock().unwrap();
    |             ----- has type `std::sync::MutexGuard<'_, u32>` which is not `Send`
 15 |         *g += 1;
 16 |         save(*g).await;
    |                  ^^^^^ await occurs here, with `mut g` maybe used later
note: required by a bound in `tokio::spawn`
   --> /usr/local/cargo/registry/src/index.crates.io-1949cf8c6b5b557f/tokio-1.53.1/src/task/spawn.rs:176:21
    |
174 |     pub fn spawn<F>(future: F) -> JoinHandle<F::Output>
    |            ----- required by a bound in this function
175 |     where
176 |         F: Future + Send + 'static,
    |                     ^^^^ required by this bound in `spawn`

error: could not compile `tok` (bin "rust-L3-03-async-await-basics-q04") due to 1 previous error
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu), tokio 1.53.1 (cargo, features = ["full"])

## rust-L3-03-async-await-basics-q05

```yaml
id: rust-L3-03-async-await-basics-q05
skill: rust
level: L3
lesson: rust-L3-03-async-await-basics
format: fill-blank
difficulty: 3
tags: [async-move, e0373, tokio-spawn]
source: https://docs.rs/tokio/1.53.1/tokio/task/fn.spawn.html
last-verified: 2026-09-26
status: verified
```

### Stem

Without the missing keyword, rustc reports E0373: "async block may
outlive the current function, but it borrows `name`". Fill the blank.

### Code

```rust
#[tokio::main]
async fn main() {
    let name = String::from("job-1");
    let h = tokio::spawn(async ____ {
        println!("running {name}");
    });
    h.await.unwrap();
}
```

### Answer

`move`

### Why

A spawned task must be `'static`, because the runtime may run it after
the spawning function returns. `async move` makes the block take
ownership of `name` instead of borrowing it; rustc notes that "async
blocks are not executed immediately and must either take a reference or
ownership of outside variables they use". The program prints
`running job-1`.

### Verified-output

```text
running job-1
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu), tokio 1.53.1 (cargo, features = ["full"])

## rust-L3-03-async-await-basics-q06

```yaml
id: rust-L3-03-async-await-basics-q06
skill: rust
level: L3
lesson: rust-L3-03-async-await-basics
format: predict-output
difficulty: 4
tags: [cancellation, timeout, drop]
source: https://docs.rs/tokio/1.53.1/tokio/time/fn.timeout.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

`slow` takes one second; the timeout is 50 ms, and `main` then waits
long enough for `slow` to have finished. What is printed?

### Code

```rust
use std::time::Duration;
use tokio::time::{sleep, timeout};

async fn slow() -> u32 {
    println!("start");
    sleep(Duration::from_secs(1)).await;
    println!("end");
    7
}

#[tokio::main]
async fn main() {
    match timeout(Duration::from_millis(50), slow()).await {
        Ok(v) => println!("got {v}"),
        Err(_) => println!("timed out"),
    }
    sleep(Duration::from_millis(1200)).await;
    println!("exit");
}
```

### Answer

```
start
timed out
exit
```

### Why

`timeout` owns the inner future; when the deadline passes it returns
`Err` and drops that future — "the future is canceled". A dropped future
is never polled again, so `end` never prints. Cancellation in Rust is
just drop at an `.await` point, which is why code after an `.await` may
never run.

### Verified-output

```text
start
timed out
exit
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu), tokio 1.53.1 (cargo, features = ["full"])

## rust-L3-03-async-await-basics-q07

```yaml
id: rust-L3-03-async-await-basics-q07
skill: rust
level: L3
lesson: rust-L3-03-async-await-basics
format: debug-snippet
difficulty: 3
tags: [async-main, e0752, runtime]
source: https://doc.rust-lang.org/error_codes/E0752.html
last-verified: 2026-09-26
status: verified
```

### Stem

A first async program fails with ``error[E0752]: `main` function is not
allowed to be `async` ``. What is the fix?

### Code

```rust
async fn fetch() -> u32 {
    42
}

async fn main() {
    println!("{}", fetch().await);
}
```

### Options

- A) Add a runtime entry point such as `#[tokio::main]`, which turns
  `main` into a sync fn that starts a runtime and blocks on the body
- B) Change the call to `fetch().await?` and make `main` return a
  `Result`, since async `main` needs an error type to report
- C) Switch the crate to edition 2024 in `Cargo.toml`, since async
  `main` became stable as part of the 2024 edition changes
- D) Remove `.await` and call `fetch()` directly, since `main` runs
  every future created in its body when the program exits

### Answer

A

### Why

`main` is called by the OS entry code, which cannot poll a future, and
the standard library ships no executor. `#[tokio::main]` rewrites
`async fn main` into a normal `fn main` that builds a runtime and calls
`block_on` on the original body.

### Why not

- B) The return type does not matter; E0752 is about `async` itself.
- C) No edition allows an `async fn main`; this code already compiles
  under edition 2024 and fails.
- D) Futures that are never polled never run; nothing drives them at
  exit.

### Verified-output

```text
error[E0752]: `main` function is not allowed to be `async`
 --> rust-L3-03-async-await-basics-q07.rs:5:1
  |
5 | async fn main() {
  | ^^^^^^^^^^^^^^^ `main` function is not allowed to be `async`

error: aborting due to 1 previous error

For more information about this error, try `rustc --explain E0752`.
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L3-03-async-await-basics-q08

```yaml
id: rust-L3-03-async-await-basics-q08
skill: rust
level: L3
lesson: rust-L3-03-async-await-basics
format: mcq
difficulty: 3
tags: [join, same-task, parallelism]
source: https://docs.rs/tokio/1.53.1/tokio/macro.join.html
last-verified: 2026-09-26
status: verified
```

### Stem

A teammate uses `tokio::join!(parse_big_file(), fetch_config())` to
use two CPU cores for a CPU-heavy parse. What does `join!` give them?

### Options

- A) Two worker threads, since `join!` spawns every branch as its own
  task on the runtime's pool of worker threads for parallelism
- B) Two OS threads outside the runtime, since `join!` moves each
  branch to a blocking thread when it does not yield for some time
- C) Concurrency on one task only: both futures are polled in turn on
  the current task, so a long CPU stretch stalls the other one
- D) Sequential runs, since `join!` awaits the first branch to its end
  and only then begins polling the second branch that was given

### Answer

C

### Why

tokio's docs: `join!` "evaluates them concurrently on the same task.
Each async expression evaluates to a future and the futures from each
expression are multiplexed on the current task." Interleaving happens
only at `.await` points; for parallel CPU work use `tokio::spawn` (or
`spawn_blocking`) for each branch.

### Why not

- A) That is `tokio::spawn`; `join!` spawns nothing.
- B) tokio never moves a running future to another thread on its own.
- D) Both branches are polled from the first poll of `join!`; a branch
  with a shorter timer finishes first.

## rust-L3-03-async-await-basics-q09

```yaml
id: rust-L3-03-async-await-basics-q09
skill: rust
level: L3
lesson: rust-L3-03-async-await-basics
format: fill-blank
difficulty: 4
tags: [async-blocks, question-mark, e0282]
source: https://doc.rust-lang.org/std/keyword.async.html
last-verified: 2026-09-26
status: verified
```

### Stem

Using `?` inside an async block fails with E0282 "type annotations
needed". Fill the blank with the error type so it compiles.

### Code

```rust
#[tokio::main]
async fn main() {
    let fut = async {
        let n: u32 = "5".parse()?;
        Ok::<u32, ____>(n * 2)
    };
    println!("{:?}", fut.await);
}
```

### Answer

`std::num::ParseIntError` (also accepted: `ParseIntError` with a
`use std::num::ParseIntError;`)

### Why

An async block has no written return type, so `?` does not know which
error type to convert into: the `From` target is unconstrained. Naming
the `Result` type on the final `Ok` fixes it. The program prints
`Ok(10)`.

### Verified-output

```text
Ok(10)
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu), tokio 1.53.1 (cargo, features = ["full"])

## rust-L3-03-async-await-basics-q10

```yaml
id: rust-L3-03-async-await-basics-q10
skill: rust
level: L3
lesson: rust-L3-03-async-await-basics
format: what-breaks
difficulty: 4
tags: [async-recursion, e0733, box-pin]
source: https://doc.rust-lang.org/error_codes/E0733.html
last-verified: 2026-09-26
status: verified
```

### Stem

A tree walker is ported to async with a direct recursive call. What
does rustc do?

### Scenario

```rust
async fn fib(n: u32) -> u64 {
    if n < 2 {
        n as u64
    } else {
        fib(n - 1).await + fib(n - 2).await
    }
}

#[tokio::main]
async fn main() {
    println!("{}", fib(10).await);
}
```

### Options

- A) It rejects it with E0733: the future would contain itself and be
  infinitely sized, so the recursive call needs `Box::pin`
- B) It compiles and prints `55`, since the compiler boxes the inner
  futures on its own when an async fn happens to call itself
- C) It compiles, then overflows the stack at run time, since every
  nested future is kept on the stack of the one runtime thread
- D) It rejects it with E0391, a cycle found while computing the type
  of `fib`, which no form of indirection is able to resolve

### Answer

A

### Why

An async fn compiles to a state machine that stores its awaited
sub-futures inline, so a direct self-call would make the type contain
itself. rustc says a recursive `async fn` call "must introduce
indirection such as `Box::pin` to avoid an infinitely sized future";
`Box::pin(fib(n - 1)).await` compiles and prints `55`.

### Why not

- B) Native `async fn` never boxes implicitly.
- C) The failure is at compile time; the size problem is in the type.
- D) The cycle is resolved by boxing, which rustc suggests.

### Verified-output

```text
error[E0733]: recursion in an async fn requires boxing
 --> src/bin/rust-L3-03-async-await-basics-q10.rs:1:1
  |
1 | async fn fib(n: u32) -> u64 {
  | ^^^^^^^^^^^^^^^^^^^^^^^^^^^
...
5 |         fib(n - 1).await + fib(n - 2).await
  |         ---------------- recursive call here
  |
  = note: a recursive `async fn` call must introduce indirection such as `Box::pin` to avoid an infinitely sized future

For more information about this error, try `rustc --explain E0733`.
error: could not compile `tok` (bin "rust-L3-03-async-await-basics-q10") due to 1 previous error
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu), tokio 1.53.1 (cargo, features = ["full"])

## rust-L3-03-async-await-basics-q11

```yaml
id: rust-L3-03-async-await-basics-q11
skill: rust
level: L3
lesson: rust-L3-03-async-await-basics
format: mcq
difficulty: 3
tags: [spawn-blocking, cpu-bound, executor-starvation]
source: https://docs.rs/tokio/1.53.1/tokio/task/fn.spawn_blocking.html
last-verified: 2026-09-26
status: verified
```

### Stem

An HTTP handler hashes a password with a CPU-bound function that takes
about 200 ms and has no `.await` inside. Where should the call run?

### Options

- A) Inline in the handler, since async functions already run on a
  thread pool and a 200 ms call is split up among the workers
- B) Inside `tokio::join!` with the rest of the handler, so the hash
  runs next to the request's other futures and stays concurrent
- C) Inside `tokio::spawn`, so the hash becomes its own async task that
  the scheduler can pause and resume while other tasks proceed
- D) Inside `tokio::task::spawn_blocking`, which runs the closure on a
  thread set aside for blocking work and returns a `JoinHandle`

### Answer

D

### Why

A future that computes for 200 ms without yielding holds its worker
thread the whole time, starving other tasks on it. `spawn_blocking`
"runs the provided closure on a thread dedicated to blocking
operations"; the handler awaits the returned `JoinHandle` and stays
responsive.

### Why not

- A) The runtime cannot split a single synchronous call; it occupies
  one worker until it returns.
- B) `join!` multiplexes on the same task; a non-yielding branch still
  blocks it.
- C) An async task can be paused only at `.await` points; the hash has
  none, so it pins a worker thread.

## rust-L3-03-async-await-basics-q12

```yaml
id: rust-L3-03-async-await-basics-q12
skill: rust
level: L3
lesson: rust-L3-03-async-await-basics
format: predict-output
difficulty: 4
tags: [join, yield-now, poll-order]
source: https://docs.rs/tokio/1.53.1/tokio/macro.join.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```rust
#[tokio::main]
async fn main() {
    let (a, b) = tokio::join!(
        async {
            println!("a1");
            tokio::task::yield_now().await;
            println!("a2");
            1
        },
        async {
            println!("b1");
            2
        }
    );
    println!("{}", a + b);
}
```

### Answer

```
a1
b1
a2
3
```

### Why

`join!` polls the first branch, which prints `a1` and returns `Pending`
at `yield_now`; it then polls the second branch, which runs to the end.
On the next wake-up only the first branch is left, so `a2` follows.
Each branch runs uninterrupted between its `.await` points.

### Verified-output

```text
a1
b1
a2
3
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu), tokio 1.53.1 (cargo, features = ["full"])
