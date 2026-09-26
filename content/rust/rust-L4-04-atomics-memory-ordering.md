---
lesson: rust-L4-04-atomics-memory-ordering
title: Atomics & memory ordering
skill: rust
track: concurrency-async
level: L4
status: verified
version-pin: "Rust 1.98 (edition 2024)"
question-count: 12
updated: 2026-09-26
---

## rust-L4-04-atomics-memory-ordering-q01

```yaml
id: rust-L4-04-atomics-memory-ordering-q01
skill: rust
level: L4
lesson: rust-L4-04-atomics-memory-ordering
format: predict-output
difficulty: 3
tags: [fetch-add, relaxed, counters]
source: https://doc.rust-lang.org/std/sync/atomic/struct.Atomic.html
last-verified: 2026-09-26
status: verified
```

### Stem

Four threads each increment a shared counter 100 000 times with
`Relaxed`. What does the program print?

### Code

```rust
use std::sync::atomic::{AtomicUsize, Ordering::Relaxed};
use std::thread;

static HITS: AtomicUsize = AtomicUsize::new(0);

fn main() {
    thread::scope(|s| {
        for _ in 0..4 {
            s.spawn(|| {
                for _ in 0..100_000 {
                    HITS.fetch_add(1, Relaxed);
                }
            });
        }
    });
    println!("{}", HITS.load(Relaxed));
}
```

### Answer

`400000`

### Why

`fetch_add` is one indivisible read-modify-write, so no increment is
lost whatever the ordering. `Relaxed` gives up ordering with *other*
memory, which a pure counter does not need; the scope's joins make the
final load see every increment.

### Verified-output

```text
400000
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L4-04-atomics-memory-ordering-q02

```yaml
id: rust-L4-04-atomics-memory-ordering-q02
skill: rust
level: L4
lesson: rust-L4-04-atomics-memory-ordering
format: mcq
difficulty: 4
tags: [relaxed, memory-ordering]
source: https://doc.rust-lang.org/std/sync/atomic/enum.Ordering.html
last-verified: 2026-09-26
status: verified
```

### Stem

What exactly does `Ordering::Relaxed` guarantee for an atomic
operation?

### Options

- A) The operation is atomic and also acts as a full fence, so no
  memory access in the thread can move across it in either direction
- B) The operation itself is atomic, but it orders no other memory
  accesses: other threads may see surrounding writes in any order
- C) The operation is atomic and becomes visible to every other thread
  before the next instruction runs in the thread that performed it
- D) The operation is atomic only on x86; on weaker architectures such
  as ARM a relaxed load may observe a torn, half-written value

### Answer

B

### Why

std: `Relaxed` means "No ordering constraints, only atomic operations."
Each atomic still has one modification order that every thread agrees
on, and no torn values are possible. What is missing is any ordering
between this operation and other reads and writes, so it cannot be used
to publish data.

### Why not

- A) That describes `SeqCst` fences, not relaxed operations.
- C) No ordering, not even `SeqCst`, promises "visible before the next
  instruction"; visibility has no timing guarantee.
- D) Atomicity holds on every target for every ordering.

## rust-L4-04-atomics-memory-ordering-q03

```yaml
id: rust-L4-04-atomics-memory-ordering-q03
skill: rust
level: L4
lesson: rust-L4-04-atomics-memory-ordering
format: fill-blank
difficulty: 4
tags: [release-acquire, message-passing]
source: https://doc.rust-lang.org/std/sync/atomic/enum.Ordering.html#variant.Release
last-verified: 2026-09-26
status: verified
```

### Stem

The producer writes `DATA`, then sets `READY`; the consumer spins on
`READY` with `Acquire`. Fill in the store ordering that makes `DATA`
visible to the consumer.

### Code

```rust
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::thread;

static DATA: AtomicU64 = AtomicU64::new(0);
static READY: AtomicBool = AtomicBool::new(false);

fn main() {
    let consumer = thread::spawn(|| {
        while !READY.load(Ordering::Acquire) {
            std::hint::spin_loop();
        }
        DATA.load(Ordering::Relaxed)
    });
    DATA.store(42, Ordering::Relaxed);
    READY.store(true, Ordering::____);
    println!("{}", consumer.join().unwrap());
}
```

### Answer

`Release` (also accepted: `SeqCst`)

### Why

std: a `Release` store makes "all previous operations become ordered
before any load of this value with `Acquire` (or stronger) ordering".
When the consumer's `Acquire` load reads `true`, the earlier `DATA`
write is guaranteed visible, so it prints `42`. With `Relaxed` here the
consumer could see `READY == true` and still read `0`.

### Verified-output

```text
42
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L4-04-atomics-memory-ordering-q04

```yaml
id: rust-L4-04-atomics-memory-ordering-q04
skill: rust
level: L4
lesson: rust-L4-04-atomics-memory-ordering
format: mcq
difficulty: 4
tags: [acquire, happens-before]
source: https://doc.rust-lang.org/std/sync/atomic/enum.Ordering.html#variant.Acquire
last-verified: 2026-09-26
status: verified
```

### Stem

A `Release` store and an `Acquire` load are on the same atomic. When
does the pair create a happens-before edge between the two threads?

### Options

- A) Always, as soon as both operations have executed, whatever value
  the load returns, since both use orderings stronger than `Relaxed`
- B) Only if the two threads run on the same CPU core, since acquire
  and release are enforced by the cache of a single core in hardware
- C) Only if both operations also use `SeqCst`, since acquire and
  release alone order memory within a single thread and not across
- D) Only if the `Acquire` load reads the value written by that
  `Release` store; then everything before the store is visible after

### Answer

D

### Why

std on `Acquire`: "if the loaded value was written by a store operation
with `Release` (or stronger) ordering, then all subsequent operations
become ordered after that store." The synchronization is conditional
on reading that write — which is why consumers loop until they see the
flag rather than loading once.

### Why not

- A) A load that reads an older value synchronizes with nothing.
- B) The guarantee is architecture-independent and holds across cores.
- C) Acquire/release is exactly the cross-thread pairing; `SeqCst` adds
  a global order on top.

## rust-L4-04-atomics-memory-ordering-q05

```yaml
id: rust-L4-04-atomics-memory-ordering-q05
skill: rust
level: L4
lesson: rust-L4-04-atomics-memory-ordering
format: what-breaks
difficulty: 4
tags: [lost-updates, load-store, read-modify-write]
source: https://doc.rust-lang.org/std/sync/atomic/struct.Atomic.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A refactor splits `fetch_add` into a load and a store "for
readability". What does the program print on a 4-core machine?

### Scenario

```rust
use std::sync::atomic::{AtomicUsize, Ordering::Relaxed};
use std::thread;

static HITS: AtomicUsize = AtomicUsize::new(0);

fn main() {
    thread::scope(|s| {
        for _ in 0..4 {
            s.spawn(|| {
                for _ in 0..100_000 {
                    let v = HITS.load(Relaxed);
                    HITS.store(v + 1, Relaxed);
                }
            });
        }
    });
    println!("{}", HITS.load(Relaxed));
}
```

### Options

- A) Usually far less than `400000`: two threads can load the same `v`
  and both store `v + 1`, so increments are lost between the calls
- B) Exactly `400000`, because each load and each store is atomic, so
  the pair of calls cannot be interleaved with another thread's pair
- C) Exactly `400000` only with `SeqCst`; with `Relaxed` the result is
  lower because the stores are not yet visible when threads join
- D) Nothing: it fails to compile, because a load followed by a store
  on the same atomic is rejected by the `invalid_atomic_ordering` lint

### Answer

A

### Why

Each call is atomic, but the pair is not: between one thread's `load`
and `store`, another thread can do the same and one update overwrites
the other. Five real runs on 4 cores printed values from 100 630 to 171 904
out of 400 000; the number changes on every run. Stronger orderings do not help; the fix is a
single RMW (`fetch_add`) or a `compare_exchange` loop.

### Why not

- B) Atomic individual operations do not make a sequence atomic.
- C) `SeqCst` load plus store still has the same race window.
- D) The lint checks the ordering argument of each call, not how calls
  are combined.

### Verified-output

```text
171904
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L4-04-atomics-memory-ordering-q06

```yaml
id: rust-L4-04-atomics-memory-ordering-q06
skill: rust
level: L4
lesson: rust-L4-04-atomics-memory-ordering
format: debug-snippet
difficulty: 3
tags: [invalid-atomic-ordering, store, acquire]
source: https://doc.rust-lang.org/std/sync/atomic/struct.Atomic.html#method.store
last-verified: 2026-09-26
status: verified
```

### Stem

rustc denies this with "atomic stores cannot have `Acquire` or `AcqRel`
ordering". What should the store use to publish the flag?

### Code

```rust
use std::sync::atomic::{AtomicBool, Ordering};

static READY: AtomicBool = AtomicBool::new(false);

fn main() {
    READY.store(true, Ordering::Acquire);
    println!("{}", READY.load(Ordering::Acquire));
}
```

### Options

- A) `Ordering::AcqRel`, since a flag that is both written and read by
  different threads needs both halves of the acquire-release pair
- B) `Ordering::Relaxed`, since a store never needs ordering; only the
  loads that read the flag decide what memory becomes visible
- C) `Ordering::Release` (or `SeqCst`), since acquire applies to loads
  and a store takes part in the pairing as the release half
- D) Keep `Acquire` and add `#[allow(invalid_atomic_ordering)]`, since
  the lint is only a style warning about the name of the ordering

### Answer

C

### Why

std: for `store`, "Possible values are `SeqCst`, `Release` and
`Relaxed`", and it "Panics if order is `Acquire` or `AcqRel`". With a
literal ordering, rustc's deny-by-default `invalid_atomic_ordering`
lint catches it at compile time. Acquire describes what a *load* sees;
the store's side of the pair is `Release`.

### Why not

- A) `AcqRel` is also invalid for a plain store; it is for
  read-modify-write operations.
- B) A `Relaxed` store would compile but not publish earlier writes to
  an acquiring reader.
- D) Silencing the lint turns it into the documented runtime panic.

### Verified-output

```text
error: atomic stores cannot have `Acquire` or `AcqRel` ordering
 --> rust-L4-04-atomics-memory-ordering-q06.rs:6:23
  |
6 |     READY.store(true, Ordering::Acquire);
  |                       ^^^^^^^^^^^^^^^^^
  |
  = help: consider using ordering modes `Release`, `SeqCst` or `Relaxed`
  = note: `#[deny(invalid_atomic_ordering)]` on by default

error: aborting due to 1 previous error
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L4-04-atomics-memory-ordering-q07

```yaml
id: rust-L4-04-atomics-memory-ordering-q07
skill: rust
level: L4
lesson: rust-L4-04-atomics-memory-ordering
format: predict-output
difficulty: 3
tags: [compare-exchange, cas]
source: https://doc.rust-lang.org/std/sync/atomic/struct.Atomic.html#method.compare_exchange
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```rust
use std::sync::atomic::{AtomicU32, Ordering::SeqCst};

fn main() {
    let a = AtomicU32::new(7);
    let r1 = a.compare_exchange(5, 10, SeqCst, SeqCst);
    let r2 = a.compare_exchange(7, 10, SeqCst, SeqCst);
    println!("{r1:?} {r2:?} {}", a.load(SeqCst));
}
```

### Answer

`Err(7) Ok(7) 10`

### Why

`compare_exchange(current, new, ..)` writes `new` only if the value
equals `current`, and in both cases returns the value it found: `Err`
with the actual value on mismatch, `Ok` with the old value on success.
Returning the actual value lets a CAS loop retry without an extra load.

### Verified-output

```text
Err(7) Ok(7) 10
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L4-04-atomics-memory-ordering-q08

```yaml
id: rust-L4-04-atomics-memory-ordering-q08
skill: rust
level: L4
lesson: rust-L4-04-atomics-memory-ordering
format: mcq
difficulty: 5
tags: [seqcst, total-order, store-buffering]
source: https://doc.rust-lang.org/std/sync/atomic/enum.Ordering.html#variant.SeqCst
last-verified: 2026-09-26
status: verified
```

### Stem

Thread 1: `X.store(true); if !Y.load() { enter() }`. Thread 2:
`Y.store(true); if !X.load() { enter() }`. Both must never `enter` at
once. Which ordering does that require on all four operations?

### Options

- A) `SeqCst`, because only it adds a single total order of these
  operations that all threads agree on, which rules out both loads
  reading `false`
- B) `Release` stores with `Acquire` loads, because each load then
  sees the other thread's store once that store has been executed
- C) `Relaxed`, because each variable is written by only one thread,
  so there is no conflicting write that could need ordering at all
- D) `AcqRel` on every operation, because it combines acquire and
  release, which together are strictly stronger than `SeqCst` for these four operations

### Answer

A

### Why

With acquire/release both threads may read `false`: each store can sit
in a store buffer while the other thread's load runs, and no
acquire-release pair exists because neither load reads the other's
store. std: `SeqCst` "additionally preserv[es] a total order of such
operations across all threads", and in any single order one of the
stores comes first, so at least one load sees `true`.

### Why not

- B) Acquire/release only orders memory relative to a store the load
  actually reads; here each load reads the initial `false`.
- C) Single-writer variables still need ordering between *different*
  variables.
- D) `AcqRel` is for read-modify-write operations and is weaker than
  `SeqCst`, not stronger.

## rust-L4-04-atomics-memory-ordering-q09

```yaml
id: rust-L4-04-atomics-memory-ordering-q09
skill: rust
level: L4
lesson: rust-L4-04-atomics-memory-ordering
format: mcq
difficulty: 4
tags: [spinlock, acquire-release]
source: https://doc.rust-lang.org/std/sync/atomic/enum.Ordering.html
last-verified: 2026-09-26
status: verified
```

### Stem

A spin lock takes the lock with `LOCKED.compare_exchange(false, true,
?, Relaxed)` and releases it with `LOCKED.store(false, ?)`. Which
orderings are the minimal correct pair?

### Options

- A) `Relaxed` on both, because the lock flag itself is atomic and so
  the protected data is automatically safe to read inside the lock
- B) `Release` to lock and `Acquire` to unlock, because the lock must
  publish the new owner and the unlock must observe that it happened
- C) `Acquire` to lock and `Release` to unlock, so the writes of the
  previous holder are visible to the thread that takes the lock next
- D) `SeqCst` to lock and `Relaxed` to unlock, because only acquiring
  the lock needs ordering while releasing it cannot reorder anything

### Answer

C

### Why

Unlocking must publish the critical section's writes (`Release`), and
locking must see them (`Acquire`): the next owner's successful CAS reads
the `false` written by the last unlock, which creates the
happens-before edge. That is also where the names come from — you
*acquire* a lock and *release* it.

### Why not

- A) The flag would be race-free while the data it guards would not be.
- B) The directions are swapped; a `Release` CAS does not make the
  previous holder's writes visible.
- D) A `Relaxed` unlock lets the critical section's writes appear after
  the lock looks free.

## rust-L4-04-atomics-memory-ordering-q10

```yaml
id: rust-L4-04-atomics-memory-ordering-q10
skill: rust
level: L4
lesson: rust-L4-04-atomics-memory-ordering
format: fill-blank
difficulty: 4
tags: [compare-exchange-weak, cas-loop]
source: https://doc.rust-lang.org/std/sync/atomic/struct.Atomic.html#method.compare_exchange_weak
last-verified: 2026-09-26
status: verified
```

### Stem

This CAS loop doubles a value atomically. Fill in the method: the
variant of `compare_exchange` that may fail spuriously and is preferred
inside a retry loop.

### Code

```rust
use std::sync::atomic::{AtomicU32, Ordering::Relaxed};

fn main() {
    let a = AtomicU32::new(21);
    let mut cur = a.load(Relaxed);
    loop {
        match a.____(cur, cur * 2, Relaxed, Relaxed) {
            Ok(_) => break,
            Err(actual) => cur = actual,
        }
    }
    println!("{}", a.load(Relaxed));
}
```

### Answer

`compare_exchange_weak`

### Why

std: `compare_exchange_weak` "is allowed to spuriously fail even when
the comparison succeeds, which can result in more efficient code on
some platforms" — on LL/SC architectures such as ARM it avoids an inner
retry loop. A spurious failure just costs one more iteration of a loop
that exists anyway. The program prints `42`.

### Verified-output

```text
42
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L4-04-atomics-memory-ordering-q11

```yaml
id: rust-L4-04-atomics-memory-ordering-q11
skill: rust
level: L4
lesson: rust-L4-04-atomics-memory-ordering
format: mcq
difficulty: 5
tags: [relaxed-publication, weak-memory, testing]
source: https://doc.rust-lang.org/nomicon/atomics.html
last-verified: 2026-09-26
status: verified
```

### Stem

A PR publishes a config with a `Relaxed` store to the flag, and the
author says a million test runs on x86 never showed stale data. What is
the strongest objection?

### Options

- A) The tests are fine, but `Relaxed` is slower than `Release` on x86,
  so the change makes the hot path worse without any benefit to it
- B) The model allows stale reads regardless: the compiler may reorder
  the writes, and ARM hardware reorders what x86 happens to keep
- C) `Relaxed` stores are not guaranteed to ever become visible, so the
  reader may spin forever on some platforms, even without reordering
- D) Tests on x86 cannot run the code in parallel, so a million runs
  exercised a single thread and proved nothing about the concurrency

### Answer

B

### Why

Correctness is defined by the language memory model, not by one CPU.
The Rustonomicon: plain data accesses "are free to be reordered by the
compiler", and "x86/64 provides strong ordering guarantees, while ARM
provides weak ordering guarantees". Code that relies on x86's ordering
can pass every x86 test and fail elsewhere. Only a `Release` store
paired with an `Acquire` load guarantees the reader sees the config.

### Why not

- A) On x86 a `Release` store compiles to a plain store; there is no
  speed difference to argue about.
- C) Relaxed stores do become visible eventually; the problem is
  ordering relative to the config data.
- D) x86 machines run threads in parallel; the tests were concurrent,
  just on a strongly ordered CPU.

## rust-L4-04-atomics-memory-ordering-q12

```yaml
id: rust-L4-04-atomics-memory-ordering-q12
skill: rust
level: L4
lesson: rust-L4-04-atomics-memory-ordering
format: predict-output
difficulty: 3
tags: [fetch-max, rmw-return-values]
source: https://doc.rust-lang.org/std/sync/atomic/struct.Atomic.html#method.fetch_max
last-verified: 2026-09-26
status: verified
```

### Stem

A metrics collector tracks the peak value seen. What does this print?

### Code

```rust
use std::sync::atomic::{AtomicU64, Ordering::Relaxed};

fn main() {
    let peak = AtomicU64::new(3);
    let a = peak.fetch_max(8, Relaxed);
    let b = peak.fetch_max(5, Relaxed);
    println!("{a} {b} {}", peak.load(Relaxed));
}
```

### Answer

`3 8 8`

### Why

`fetch_max` "sets the new value to the result. Returns the previous
value." The first call raises 3 to 8 and returns 3; the second finds 8,
leaves it, and returns 8. Like every `fetch_*` method it is one atomic
read-modify-write, so concurrent peaks are never lost.

### Verified-output

```text
3 8 8
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)
