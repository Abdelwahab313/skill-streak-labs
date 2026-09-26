---
lesson: rust-BR-02-async-vs-threads-tradeoffs
title: "Async vs threads: tradeoffs"
skill: rust
track: concurrency-async
level: BR
status: verified
version-pin: "Rust 1.98 (edition 2024)"
question-count: 10
updated: 2026-09-26
---

## rust-BR-02-async-vs-threads-tradeoffs-q01

```yaml
id: rust-BR-02-async-vs-threads-tradeoffs-q01
skill: rust
level: BR
lesson: rust-BR-02-async-vs-threads-tradeoffs
format: mcq
difficulty: 4
tags: [async-vs-threads, idle-connections, memory]
source: https://doc.rust-lang.org/std/thread/index.html#stack-size
last-verified: 2026-09-26
status: verified
```

### Stem

A push gateway holds 50 000 WebSocket connections that are idle 99% of
the time. You chose async tasks over one OS thread per connection.
Which argument best defends that choice?

### Options

- A) Async code runs each request faster than threaded code, because
  futures compile to state machines that skip the cost of the kernel
- B) OS threads cannot block on socket reads, so a thread per
  connection would have to poll every socket in a busy loop instead
- C) Each OS thread reserves its own stack (2 MiB by default in std)
  and kernel state, while an idle task is only its future's bytes
- D) The Rust standard library limits a process to 4 096 threads, so
  50 000 threads would fail at spawn time before any work is done

### Answer

C

### Why

std: the default stack size "is 2 MiB on all Tier-1 platforms", and
each thread also costs a kernel scheduling entry. 50 000 threads means
~100 GB of reserved address space and constant scheduler overhead for
connections that do nothing; 50 000 idle tasks cost their state
machines only. For the probe: 16 CPU-bound jobs gain nothing from async
— there is no waiting to overlap — so a thread pool (one thread per
core) is simpler and just as fast.

### Why not

- A) Per request, async is not faster; its win is cheap *waiting*.
- B) Blocking reads are the normal thread-per-connection model.
- D) std imposes no thread limit; limits come from the OS and memory.

### Probe

What if the service instead ran 16 CPU-bound image resizes at a time?

## rust-BR-02-async-vs-threads-tradeoffs-q02

```yaml
id: rust-BR-02-async-vs-threads-tradeoffs-q02
skill: rust
level: BR
lesson: rust-BR-02-async-vs-threads-tradeoffs
format: predict-output
difficulty: 5
tags: [timeout, cooperative-scheduling, cpu-bound]
source: https://docs.rs/tokio/1.53.1/tokio/time/fn.timeout.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A 10 ms timeout wraps a request handler that accidentally does 200 ms
of CPU work without any `.await`. What does the program print?

### Code

```rust
use std::time::{Duration, Instant};
use tokio::time::timeout;

fn busy(ms: u64) -> u64 {
    let start = Instant::now();
    let mut n = 0u64;
    while start.elapsed() < Duration::from_millis(ms) {
        n = n.wrapping_add(1);
    }
    n
}

#[tokio::main]
async fn main() {
    let r = timeout(Duration::from_millis(10), async {
        busy(200);
        "finished"
    })
    .await;
    println!("{r:?}");
}
```

### Answer

`Ok("finished")`

### Why

Async cancellation is cooperative: a timeout can only take effect when
the inner future yields. tokio's docs: "the future is polled before the
timeout is checked, so if the future does not yield during execution
then it is possible for the future to complete and exceed the timeout
without returning an error." For the probe: to bound CPU work, run it
on a thread (`spawn_blocking` or a pool) and time out the *wait*; the
work itself keeps running unless it checks a cancellation flag.

### Probe

How do you enforce a real deadline on CPU-heavy work?

### Verified-output

```text
Ok("finished")
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu), tokio 1.53.1 (cargo, features = ["full"])

## rust-BR-02-async-vs-threads-tradeoffs-q03

```yaml
id: rust-BR-02-async-vs-threads-tradeoffs-q03
skill: rust
level: BR
lesson: rust-BR-02-async-vs-threads-tradeoffs
format: mcq
difficulty: 4
tags: [std-mutex, tokio-mutex, async-locking]
source: https://docs.rs/tokio/1.53.1/tokio/sync/struct.Mutex.html
last-verified: 2026-09-26
status: verified
```

### Stem

An async service keeps an in-memory `HashMap` cache; each access locks,
reads or inserts, and unlocks with no `.await` inside. A reviewer asks
for `tokio::sync::Mutex`. You keep `std::sync::Mutex`. Your defense?

### Options

- A) `std::sync::Mutex` is lock-free, so it cannot block a runtime
  worker thread even when the lock is highly contended by many tasks
- B) The lock is never held across `.await`, so the cheaper blocking
  mutex fits; the async mutex exists to be held across `.await`
- C) `tokio::sync::Mutex` cannot guard a `HashMap`, because its guard
  does not implement `DerefMut` for collection types in the cache
- D) `tokio::sync::Mutex` is `!Send`, so it cannot be shared through an
  `Arc` between tasks that run on different worker threads

### Answer

B

### Why

tokio's docs: "it is ok and often preferred to use the ordinary `Mutex`
from the standard library in asynchronous code. The feature that the
async mutex offers over the blocking mutex is the ability to keep it
locked across an `.await` point", which makes it more expensive. Short,
non-awaiting critical sections block a worker for nanoseconds. For the
probe: once the critical section must `.await` (a DB call), switch to
the async mutex — or better, restructure so the lock is not held across
I/O.

### Why not

- A) `std::sync::Mutex` does block; it just blocks very briefly here.
- C) tokio's guard implements `DerefMut`; any `T` works.
- D) `tokio::sync::Mutex<T>` is `Send + Sync` for `T: Send`.

### Probe

What if the critical section had to query a database before inserting?

## rust-BR-02-async-vs-threads-tradeoffs-q04

```yaml
id: rust-BR-02-async-vs-threads-tradeoffs-q04
skill: rust
level: BR
lesson: rust-BR-02-async-vs-threads-tradeoffs
format: what-breaks
difficulty: 4
tags: [block-on, nested-runtime, sync-async-bridge]
source: https://docs.rs/tokio/1.53.1/tokio/runtime/struct.Runtime.html
last-verified: 2026-09-26
status: verified
```

### Stem

A sync library function is called from an async handler, and inside it
builds a runtime to `block_on` an async client. What happens?

### Scenario

```rust
#[tokio::main]
async fn main() {
    let rt = tokio::runtime::Runtime::new().unwrap();
    let v = rt.block_on(async { 1 });
    println!("{v}");
}
```

### Options

- A) It prints `1`, because the inner runtime has its own worker
  threads and never touches the thread the outer runtime is using
- B) It deadlocks silently, because both runtimes wait on the same
  worker thread to finish its current task before they can proceed
- C) It prints `1` with a warning on stderr, because tokio detects the
  nesting and falls back to running the future on the outer runtime
- D) It panics with "Cannot start a runtime from within a runtime",
  because `block_on` would block a thread that drives async tasks

### Answer

D

### Why

`block_on` parks the current thread until the future completes; on a
runtime worker that would stall every task scheduled there, so tokio
panics instead: "attempted to block the current thread while the thread
is being used to drive asynchronous tasks". For the probe: bridge the
other way — keep one runtime, and call the sync code from async via
`spawn_blocking`; if sync code must call async code, pass it a
`Handle` and call it from a non-runtime thread.

### Why not

- A) Creating the runtime succeeds; blocking on it from a worker is
  what tokio refuses.
- B) tokio detects the case and panics rather than deadlocking.
- C) There is no fallback; the call panics.

### Probe

How should a sync library call async code when it may be invoked from
either context?

### Verified-output

```text
[stderr]

thread 'main' (122) panicked at /usr/local/cargo/registry/src/index.crates.io-1949cf8c6b5b557f/tokio-1.53.1/src/runtime/scheduler/multi_thread/mod.rs:91:9:
Cannot start a runtime from within a runtime. This happens because a function (like `block_on`) attempted to block the current thread while the thread is being used to drive asynchronous tasks.
note: run with `RUST_BACKTRACE=1` environment variable to display a backtrace
[exit status 101]
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu), tokio 1.53.1 (cargo, features = ["full"])

## rust-BR-02-async-vs-threads-tradeoffs-q05

```yaml
id: rust-BR-02-async-vs-threads-tradeoffs-q05
skill: rust
level: BR
lesson: rust-BR-02-async-vs-threads-tradeoffs
format: predict-output
difficulty: 4
tags: [abort, join-error, task-cancellation]
source: https://docs.rs/tokio/1.53.1/tokio/task/struct.JoinHandle.html#method.abort
last-verified: 2026-09-26
status: verified
```

### Stem

A request is cancelled, so its spawned task is aborted. What does the
program print?

### Code

```rust
use std::time::Duration;

#[tokio::main]
async fn main() {
    let h = tokio::spawn(async {
        tokio::time::sleep(Duration::from_secs(10)).await;
        "done"
    });
    h.abort();
    match h.await {
        Ok(v) => println!("ok {v}"),
        Err(e) => println!("cancelled={} panic={}", e.is_cancelled(), e.is_panic()),
    }
}
```

### Answer

`cancelled=true panic=false`

### Why

`abort` drops the task's future at its next `.await`, and awaiting the
handle then returns a cancelled `JoinError`. Async tasks can be cancelled
from outside; OS threads cannot be killed safely at all in Rust — they
must poll a flag. For the probe: tokio's docs note that "tasks spawned
using `spawn_blocking` cannot be aborted because they are not async",
so blocking work needs its own stop signal.

### Probe

What if the work had been started with `spawn_blocking` instead?

### Verified-output

```text
cancelled=true panic=false
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu), tokio 1.53.1 (cargo, features = ["full"])

## rust-BR-02-async-vs-threads-tradeoffs-q06

```yaml
id: rust-BR-02-async-vs-threads-tradeoffs-q06
skill: rust
level: BR
lesson: rust-BR-02-async-vs-threads-tradeoffs
format: what-breaks
difficulty: 5
tags: [localset, send-futures, rc-state]
source: https://docs.rs/tokio/1.53.1/tokio/task/struct.LocalSet.html
last-verified: 2026-09-26
status: verified
```

### Stem

Each connection keeps an `Rc`-based parser graph that is expensive to
convert to `Arc`. `tokio::spawn` rejects the tasks as `!Send`. Which
design keeps `Rc` and what does it give up?

### Scenario

```rust
use std::rc::Rc;

#[tokio::main(flavor = "current_thread")]
async fn main() {
    let local = tokio::task::LocalSet::new();
    local
        .run_until(async {
            let state = Rc::new(5);
            let s = Rc::clone(&state);
            tokio::task::spawn_local(async move { println!("local {s}") })
                .await
                .unwrap();
        })
        .await;
}
```

### Options

- A) A `LocalSet` with `spawn_local`: `!Send` tasks run on one thread,
  giving up parallelism across cores for that set of tasks
- B) `tokio::spawn` with `unsafe impl Send` on the connection type,
  since the scheduler rarely moves a task once it has started it
- C) `spawn_blocking` for each connection, since blocking threads do
  not require `Send` and each connection gets its own thread for `Rc`
- D) `std::thread::spawn` with a runtime per thread, which removes the
  `Send` requirement without giving up anything at all in exchange

### Answer

A

### Why

A `LocalSet` is "A set of tasks which are executed on the same thread",
so it can run futures "that do not implement `Send`". The price is that
all of them share one thread. The sample prints `local 5`. For the
probe: to use all cores, run several single-threaded runtimes, each with
its own `LocalSet`, and shard connections across them — a
thread-per-core design.

### Why not

- B) The multi-thread scheduler does move tasks between workers (work
  stealing), so a fake `Send` makes `Rc` counts race.
- C) `spawn_blocking` still requires `F: Send`, and it spends a whole
  thread per connection.
- D) It works, but it gives up a shared scheduler and cross-thread load
  balancing; "nothing at all" is false.

### Probe

How would you still use all 16 cores while keeping `Rc` state?

### Verified-output

```text
local 5
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu), tokio 1.53.1 (cargo, features = ["full"])

## rust-BR-02-async-vs-threads-tradeoffs-q07

```yaml
id: rust-BR-02-async-vs-threads-tradeoffs-q07
skill: rust
level: BR
lesson: rust-BR-02-async-vs-threads-tradeoffs
format: debug-snippet
difficulty: 5
tags: [async-fn-in-trait, send-bounds, generic-spawn]
source: https://blog.rust-lang.org/2023/12/21/async-fn-rpit-in-traits/
last-verified: 2026-09-26
status: verified
```

### Stem

A generic server spawns a task per request using a `Store` trait with a
native `async fn`. rustc says the future "cannot be sent between
threads safely", even though `Mem`'s future is `Send`. Which fix do you
defend for a public trait?

### Code

```rust
trait Store {
    async fn get(&self, key: u32) -> Option<String>;
}

struct Mem;
impl Store for Mem {
    async fn get(&self, _key: u32) -> Option<String> {
        Some("v".into())
    }
}

fn serve<S: Store + Send + Sync + 'static>(store: S) {
    tokio::spawn(async move {
        let v = store.get(1).await;
        println!("{v:?}");
    });
}

#[tokio::main]
async fn main() {
    serve(Mem);
}
```

### Options

- A) Add `+ Send` after `S: Store` in `serve`'s bounds a second time,
  since the compiler needs to see `Send` next to the generic trait
- B) Declare the method as `fn get(&self, key: u32) -> impl Future<Output
  = Option<String>> + Send;` so every impl must return a `Send` future
- C) Replace `tokio::spawn` with `tokio::task::spawn_local`, since that
  function accepts futures of any type, whatever their `Send` status
- D) Mark the whole trait with `#[async_trait(?Send)]`, which tells the
  compiler that the futures of every impl are `Send` by construction

### Answer

B

### Why

A plain `async fn` in a trait promises nothing about `Send`, so generic
code cannot rely on it. The Rust blog post announcing the feature shows
the lint for this: "use of `async fn` in public traits is discouraged as
auto trait bounds cannot be specified". Writing the desugared signature
with `+ Send` makes it part of the contract, and impls may still use
`async fn`. The fixed code prints `Some("v")`. For the probe: if some
users need non-`Send` impls, publish two traits (a `Send` variant) or
leave the bound to the caller via a helper trait.

### Why not

- A) `S: Send` says the store can move threads; it says nothing about
  the future `get` returns.
- C) `spawn_local` needs a `LocalSet` and gives up multi-core
  scheduling; it avoids the bound rather than fixing the trait.
- D) `?Send` means the opposite: futures are *not* required to be
  `Send`.

### Probe

What if some implementors genuinely need non-`Send` futures?

### Verified-output

```text
error: future cannot be sent between threads safely
   --> src/bin/rust-BR-02-async-vs-threads-tradeoffs-q07.rs:13:5
    |
 13 | /     tokio::spawn(async move {
 14 | |         let v = store.get(1).await;
 15 | |         println!("{v:?}");
 16 | |     });
    | |______^ future created by async block is not `Send`
    |
    = help: within `{async block@src/bin/rust-BR-02-async-vs-threads-tradeoffs-q07.rs:13:18: 13:28}`, the trait `Send` is not implemented for `impl Future<Output = Option<String>>`
note: future is not `Send` as it awaits another future which is not `Send`
   --> src/bin/rust-BR-02-async-vs-threads-tradeoffs-q07.rs:14:17
    |
 14 |         let v = store.get(1).await;
    |                 ^^^^^^^^^^^^ await occurs here on type `impl Future<Output = Option<String>>`, which is not `Send`
note: required by a bound in `tokio::spawn`
   --> /usr/local/cargo/registry/src/index.crates.io-1949cf8c6b5b557f/tokio-1.53.1/src/task/spawn.rs:176:21
    |
174 |     pub fn spawn<F>(future: F) -> JoinHandle<F::Output>
    |            ----- required by a bound in this function
175 |     where
176 |         F: Future + Send + 'static,
    |                     ^^^^ required by this bound in `spawn`
help: `Send` can be made part of the associated future's guarantees for all implementations of `Store::get`
    |
  2 -     async fn get(&self, key: u32) -> Option<String>;
  2 +     fn get(&self, key: u32) -> impl std::future::Future<Output = Option<String>> + Send;
    |

error: could not compile `tok` (bin "rust-BR-02-async-vs-threads-tradeoffs-q07") due to 1 previous error
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu), tokio 1.53.1 (cargo, features = ["full"])

## rust-BR-02-async-vs-threads-tradeoffs-q08

```yaml
id: rust-BR-02-async-vs-threads-tradeoffs-q08
skill: rust
level: BR
lesson: rust-BR-02-async-vs-threads-tradeoffs
format: what-breaks
difficulty: 4
tags: [cpu-bound, thread-pools, rayon]
source: https://docs.rs/tokio/1.53.1/tokio/index.html#cpu-bound-tasks-and-blocking-code
last-verified: 2026-09-26
status: verified
```

### Stem

A nightly job decodes 40 000 images (about 50 ms of CPU each) and does
no network I/O. A teammate proposes `tokio::spawn` for each image.
Where does that plan fail, and what do you use instead?

### Scenario

```text
40 000 images · ~50 ms CPU each · 16 cores · no I/O while decoding
proposal: for img in images { tokio::spawn(async move { decode(img) }); }
```

### Options

- A) It fails at compile time, since `tokio::spawn` rejects closures and
  futures whose body contains no `.await` at any point inside them
- B) It fails by running every image on a single thread, since tokio
  never runs more than one task at a time without an explicit `join!`
- C) It fails by using 40 000 OS threads at once, since `tokio::spawn`
  creates a new thread for every task that it is handed to run
- D) It works but blocks the async workers for the whole run; a CPU
  pool such as rayon fits, since there is no waiting to overlap

### Answer

D

### Why

tokio's docs: code "that spends a long time without reaching an
`.await` will prevent other tasks from running", and "If your code is
CPU-bound ... you could consider using the rayon library". With no I/O,
async adds scheduling machinery and no overlap; a work-stealing CPU pool
sized to the cores is the right tool. For the probe: if the same process
also serves HTTP, keep decoding off the runtime's workers
(`spawn_blocking` or rayon) so request latency does not spike.

### Why not

- A) Futures without `.await` compile fine; they just never yield.
- B) The multi-thread runtime runs one task per worker at a time, on
  all cores.
- C) Tasks are multiplexed onto a fixed set of worker threads.

### Probe

What if the same process also serves latency-sensitive HTTP requests?

## rust-BR-02-async-vs-threads-tradeoffs-q09

```yaml
id: rust-BR-02-async-vs-threads-tradeoffs-q09
skill: rust
level: BR
lesson: rust-BR-02-async-vs-threads-tradeoffs
format: what-breaks
difficulty: 4
tags: [thread-per-connection, blocking-io, scaling]
source: https://doc.rust-lang.org/std/thread/index.html#stack-size
last-verified: 2026-09-26
status: verified
```

### Stem

An internal admin API serves at most 20 concurrent users with blocking
`std::net` I/O and one thread per connection. A reviewer demands a
rewrite to async. Which constraint would actually justify it?

### Scenario

```text
today: ≤ 20 concurrent connections · blocking std::net · 1 thread each
simple code, no async runtime dependency, p99 latency within target
```

### Options

- A) Expected load grows to tens of thousands of mostly idle
  connections, where per-thread stacks and scheduling would dominate
- B) The team wants shorter request latency, since async I/O always
  answers a single request faster than a blocking read would
- C) The API must be safe from data races, which only async code can
  guarantee at compile time because its tasks never share threads
- D) The code will later run on Linux, which has no support for many
  threads and therefore requires an async design for any server

### Answer

A

### Why

At 20 connections, 20 threads cost ~40 MiB of reserved stack and
negligible scheduling; blocking code is simpler to write, debug and
profile. Async earns its complexity when connection counts reach the
thousands, mostly waiting (the per-thread 2 MiB default stack adds up).
For the probe: if a single slow dependency makes a few threads hang, a
thread pool with timeouts on the sockets bounds the damage without
rewriting everything.

### Why not

- B) Async does not make one request faster; it makes many waiting
  requests cheaper.
- C) Rust's `Send`/`Sync` rules prevent data races in threaded code
  too.
- D) Linux runs thousands of threads well; the limit is memory and
  scheduling cost, not support.

### Probe

What if one downstream dependency sometimes hangs for 30 seconds?

## rust-BR-02-async-vs-threads-tradeoffs-q10

```yaml
id: rust-BR-02-async-vs-threads-tradeoffs-q10
skill: rust
level: BR
lesson: rust-BR-02-async-vs-threads-tradeoffs
format: what-breaks
difficulty: 4
tags: [runtime-context, tokio-spawn, panics]
source: https://docs.rs/tokio/1.53.1/tokio/task/fn.spawn.html
last-verified: 2026-09-26
status: verified
```

### Stem

A sync `main` calls a library helper that uses `tokio::spawn` for
background flushing, without starting a runtime first. What happens?

### Scenario

```rust
fn main() {
    let h = tokio::spawn(async { 1 });
    drop(h);
}
```

### Options

- A) It compiles and exits normally, and the task runs later on a
  global runtime that tokio creates lazily on first use of `spawn`
- B) It fails to compile, because `tokio::spawn` can only be called
  from inside an `async fn` and `main` here is a plain function
- C) It panics at runtime: "there is no reactor running, must be called
  from the context of a Tokio 1.x runtime"
- D) It compiles and exits normally without the task ever running,
  because nothing awaited the `JoinHandle` before `main` returned

### Answer

C

### Why

`tokio::spawn` looks up the current runtime from thread-local context;
with none entered it panics. Libraries that spawn tasks therefore
impose a runtime on callers, which is why many take a
`tokio::runtime::Handle` or leave spawning to the application. For the
probe: a library that may run without tokio should expose async
functions and let the caller drive them, or use a runtime-agnostic
executor interface.

### Why not

- A) tokio has no implicit global runtime.
- B) `spawn` is a normal function; the check happens at run time.
- D) The panic happens inside `spawn`, before `main` can return.

### Probe

How should a library that needs background work avoid forcing a
runtime choice on its users?

### Verified-output

```text
[stderr]

thread 'main' (376) panicked at src/bin/rust-BR-02-async-vs-threads-tradeoffs-q10.rs:2:13:
there is no reactor running, must be called from the context of a Tokio 1.x runtime
note: run with `RUST_BACKTRACE=1` environment variable to display a backtrace
[exit status 101]
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu), tokio 1.53.1 (cargo, features = ["full"])
