---
lesson: rust-BR-01-ownership-design-defense
title: "Ownership design: defend your choice"
skill: rust
track: ownership-borrowing
level: BR
status: verified
version-pin: "Rust 1.98 (edition 2024)"
question-count: 10
updated: 2026-09-26
---

## rust-BR-01-ownership-design-defense-q01

```yaml
id: rust-BR-01-ownership-design-defense-q01
skill: rust
level: BR
lesson: rust-BR-01-ownership-design-defense
format: what-breaks
difficulty: 4
tags: [rc-refcell, send, architecture]
source: https://doc.rust-lang.org/book/ch16-04-extensible-concurrency-sync-and-send.html
last-verified: 2026-09-26
status: verified
```

### Stem

A document model built as `Rc<RefCell<Node>>` worked well in a
single-threaded desktop app. It is now reused in a server that handles
each request on a tokio multi-thread runtime. What breaks first?

### Scenario

```rust
use std::cell::RefCell;
use std::rc::Rc;
use std::thread;

struct Node {
    text: String,
}

fn main() {
    let doc = Rc::new(RefCell::new(Node { text: "draft".into() }));
    let d2 = Rc::clone(&doc);
    thread::spawn(move || d2.borrow_mut().text.push('!')).join().unwrap();
    println!("{}", doc.borrow().text);
}
```

### Options

- A) Nothing at compile time: the model runs, but `borrow_mut` panics
  under load when two requests edit the same node at the same moment
- B) The build: `Rc` is `!Send` (its count is not atomic), so any code
  that moves the model into a spawned task or thread is rejected
- C) Memory: `Rc` counts are per thread, so each worker thread silently
  gets its own copy of the document and edits are lost between them
- D) Performance only: `Rc` works across threads, but its counter is
  kept in a global lock, so throughput drops as the request rate grows

### Answer

B

### Why

`Rc` updates its count with plain integers, so it is `!Send`, and
`RefCell` is `!Sync`; rustc reports "`Rc<RefCell<Node>>` cannot be sent
between threads safely". The thread-safe counterpart is
`Arc<Mutex<Node>>` or `Arc<RwLock<Node>>`. For the probe: with rare
writes and many readers, `Arc<RwLock<Node>>` lets reads proceed in
parallel, and whole-document snapshots (`Arc<Node>` swapped on write)
avoid read locks entirely.

### Why not

- A) The runtime panic cannot happen, because the program never
  compiles; that is the point of `Send`.
- C) `Rc` does not copy data per thread; it cannot cross threads at all.
- D) `Rc` has no lock; it is simply not allowed across threads.

### Probe

What if the document is shared across threads but written only once a
minute, while reads happen thousands of times per second?

### Verified-output

```text
error[E0277]: `Rc<RefCell<Node>>` cannot be sent between threads safely
  --> rust-BR-01-ownership-design-defense-q01.rs:12:19
   |
12 |     thread::spawn(move || d2.borrow_mut().text.push('!')).join().unwrap();
   |     ------------- -------^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
   |     |             |
   |     |             `Rc<RefCell<Node>>` cannot be sent between threads safely
   |     |             within this `{closure@rust-BR-01-ownership-design-defense-q01.rs:12:19: 12:26}`
   |     required by a bound introduced by this call
   |
   = help: within `{closure@rust-BR-01-ownership-design-defense-q01.rs:12:19: 12:26}`, the trait `Send` is not implemented for `Rc<RefCell<Node>>`
note: required because it's used within this closure
  --> rust-BR-01-ownership-design-defense-q01.rs:12:19
   |
12 |     thread::spawn(move || d2.borrow_mut().text.push('!')).join().unwrap();
   |                   ^^^^^^^
note: required by a bound in `spawn`
  --> /rustc/48a229ceaefd4985c50990b14116b6d856af0985/library/std/src/thread/functions.rs:125:0

error: aborting due to 1 previous error

For more information about this error, try `rustc --explain E0277`.
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-BR-01-ownership-design-defense-q02

```yaml
id: rust-BR-01-ownership-design-defense-q02
skill: rust
level: BR
lesson: rust-BR-01-ownership-design-defense
format: mcq
difficulty: 4
tags: [api-design, string-parameters, caller-control]
source: https://rust-lang.github.io/api-guidelines/flexibility.html#caller-decides-where-to-copy-and-place-data-c-caller-control
last-verified: 2026-09-26
status: verified
```

### Stem

`User::new(name)` stores the name in a `String` field. Most callers
already hold a `String` they no longer need. You chose `fn new(name:
String)`. Which argument best defends it against `fn new(name: &str)`?

### Options

- A) `&str` would force a lifetime parameter onto `User`, so every
  struct that holds a `User` would need that lifetime as well
- B) `String` parameters are faster to pass than `&str`, because a
  `String` is a single pointer while `&str` is both a pointer and a length
- C) `&str` cannot accept string literals from callers without an
  explicit `.to_string()`, which makes the API noisy to call
- D) The function needs ownership; taking `String` lets callers move
  theirs in, while `&str` forces a second copy inside `new` for them

### Answer

D

### Why

The API guidelines: "If a function requires ownership of an argument,
it should take ownership of the argument rather than borrowing and
cloning the argument." With `&str`, `new` must call `to_owned()`, so a
caller holding a `String` pays for a second allocation and copy. For
the probe: if `new` only *reads* the name (say, to validate it), take
`&str`, because then the guideline reverses — borrow what you do not
need to own. `impl Into<String>` is a variant that also accepts
literals without `.to_string()`.

### Why not

- A) `&str` as a *parameter* adds no lifetime to `User`, since `new`
  copies the data into an owned field.
- B) `String` is three words (pointer, capacity, length); `&str` is two.
- C) Literals are `&'static str`, which a `&str` parameter accepts
  directly.

### Probe

What if `new` only validated the name and stored a numeric id instead?

## rust-BR-01-ownership-design-defense-q03

```yaml
id: rust-BR-01-ownership-design-defense-q03
skill: rust
level: BR
lesson: rust-BR-01-ownership-design-defense
format: debug-snippet
difficulty: 4
tags: [e0515, borrowed-structs, owned-data]
source: https://doc.rust-lang.org/error_codes/E0515.html
last-verified: 2026-09-26
status: verified
```

### Stem

A zero-copy `Parser<'a>` borrows its input. A new helper loads the input
from a file and returns the parser, and rustc rejects it with E0515.
Which redesign fits a parser that must outlive the loader?

### Code

```rust
struct Parser<'a> {
    src: &'a str,
}

fn load(path: &str) -> Parser<'_> {
    let text = format!("contents of {path}");
    Parser { src: &text }
}

fn main() {
    let p = load("a.toml");
    println!("{}", p.src.len());
}
```

### Options

- A) Make the owner explicit: `load` returns the `String`, and the
  caller builds `Parser { src: &text }` from the buffer it holds
- B) Return `Parser<'static>` by leaking the text with `Box::leak`, so
  the parser can be kept for as long as needed without any copy
- C) Store `Rc<str>` in the parser and give each token a clone of the
  `Rc`, so the text lives exactly as long as the longest token
- D) Put the `String` and a `&str` into it in the same struct, so the
  struct owns the text and keeps a borrow of it for fast parsing

### Answer

A

### Why

The text is a local of `load`, so no borrow of it can leave the
function: rustc says "cannot return value referencing local variable
`text`". Zero-copy parsers borrow from a buffer the *caller* owns, so
the loader hands the buffer to the caller, and the parser borrows it
there. (A `Parser` with `src: String` is the other honest option.) For the
probe: with a 2 GB file, return the owned buffer from `load` and parse
it by reference in the caller, so the copy never happens and the
borrows stay short.

### Why not

- B) Leaking works for one-off startup data, but a server loading files
  per request would grow memory without bound.
- C) Reference counting per token adds allocation and count traffic to
  a parser whose point was avoiding copies.
- D) A struct that borrows from itself is not expressible with plain
  references; it needs pinning or a self-referential crate.

### Probe

What if the file is 2 GB and memory is tight?

### Verified-output

```text
error[E0515]: cannot return value referencing local variable `text`
 --> rust-BR-01-ownership-design-defense-q03.rs:7:5
  |
7 |     Parser { src: &text }
  |     ^^^^^^^^^^^^^^-----^^
  |     |             |
  |     |             `text` is borrowed here
  |     returns a value referencing data owned by the current function

error: aborting due to 1 previous error

For more information about this error, try `rustc --explain E0515`.
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-BR-01-ownership-design-defense-q04

```yaml
id: rust-BR-01-ownership-design-defense-q04
skill: rust
level: BR
lesson: rust-BR-01-ownership-design-defense
format: predict-output
difficulty: 4
tags: [cow, allocation-avoidance]
source: https://doc.rust-lang.org/std/borrow/enum.Cow.html
last-verified: 2026-09-26
status: verified
```

### Stem

A header normalizer returns `Cow<str>` so that already-clean input is
not copied. What does the program print?

### Code

```rust
use std::borrow::Cow;

fn normalize(s: &str) -> Cow<'_, str> {
    if s.contains(' ') {
        Cow::Owned(s.replace(' ', "-"))
    } else {
        Cow::Borrowed(s)
    }
}

fn main() {
    for h in ["content-type", "x custom id"] {
        let n = normalize(h);
        let kind = if matches!(n, Cow::Borrowed(_)) { "borrowed" } else { "owned" };
        println!("{n} {kind}");
    }
}
```

### Answer

```
content-type borrowed
x-custom-id owned
```

### Why

`Cow` can "enclose and provide immutable access to borrowed data, and
clone the data lazily when mutation or ownership is required". Clean
headers — the common case — cost no allocation; only dirty ones pay
for a new `String`. For the probe: if 99% of inputs need rewriting,
`Cow` saves almost nothing and adds a branch and an enum to every
caller; returning `String` is simpler.

### Probe

What if 99% of the inputs contain spaces?

### Verified-output

```text
content-type borrowed
x-custom-id owned
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-BR-01-ownership-design-defense-q05

```yaml
id: rust-BR-01-ownership-design-defense-q05
skill: rust
level: BR
lesson: rust-BR-01-ownership-design-defense
format: what-breaks
difficulty: 4
tags: [rc-cycles, weak, memory-leaks]
source: https://doc.rust-lang.org/book/ch15-06-reference-cycles.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A tree stores children as `Rc<Node>` and gives each child an `Rc` back
to its parent. What happens when the last outside handle is dropped?

### Scenario

```rust
use std::cell::RefCell;
use std::rc::Rc;

struct Node {
    parent: RefCell<Option<Rc<Node>>>,
    children: RefCell<Vec<Rc<Node>>>,
}

fn main() {
    let root = Rc::new(Node { parent: RefCell::new(None), children: RefCell::new(vec![]) });
    let leaf = Rc::new(Node { parent: RefCell::new(None), children: RefCell::new(vec![]) });
    *leaf.parent.borrow_mut() = Some(Rc::clone(&root));
    root.children.borrow_mut().push(Rc::clone(&leaf));
    let probe = Rc::downgrade(&root);
    drop(root);
    drop(leaf);
    println!("root alive: {}", probe.upgrade().is_some());
}
```

### Options

- A) Both nodes are freed, because Rust's ownership rules guarantee
  that every value is dropped once no variable in scope names it at all
- B) The program panics with "already borrowed", because the parent
  and child `RefCell`s are both borrowed while the nodes drop
- C) Both nodes leak and the program prints `root alive: true`: each
  holds a strong count on the other, so neither count reaches zero
- D) The compiler rejects the cycle, because `Rc` values that point
  back at one another would form a type of infinite size

### Answer

C

### Why

The Book: "Preventing memory leaks entirely is not one of Rust’s
guarantees", and `Rc` cycles are the classic leak. The fix is to make
back-edges `Weak<Node>` (`Rc::downgrade`), so only parent-to-child
links own. For the probe: with a million nodes churning, `Rc`/`Weak`
bookkeeping costs allocation and counts per node; an arena (`Vec<Node>`
with `usize` indices, or a slot map with generational keys) makes
freeing the whole structure one deallocation.

### Why not

- A) Ownership guarantees no use-after-free, not that everything is
  freed; leaks are memory safe.
- B) No `RefCell` borrow is live at the drops.
- D) `Rc<Node>` is a pointer, so the type has a finite size; the cycle
  is only in values.

### Probe

What if the tree holds a million nodes and nodes are inserted and
removed constantly?

### Verified-output

```text
root alive: true
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-BR-01-ownership-design-defense-q06

```yaml
id: rust-BR-01-ownership-design-defense-q06
skill: rust
level: BR
lesson: rust-BR-01-ownership-design-defense
format: mcq
difficulty: 4
tags: [arc-str, cloning, shared-config]
source: https://doc.rust-lang.org/std/sync/struct.Arc.html
last-verified: 2026-09-26
status: verified
```

### Stem

A 200 KB rendered template is handed to 64 worker tasks that only read
it. You chose `Arc<str>` over cloning a `String` per task. Which
constraint would flip that choice back to `String`?

### Options

- A) Each task must modify its own copy of the template before use, so
  every task needs an independent, mutable buffer of its own
- B) The template is created once at startup and never changes for the
  lifetime of the process, so there is nothing to recompute
- C) The worker tasks run on a multi-thread runtime, so the template is
  read from several threads at once while the server is busy
- D) The number of workers may grow from 64 to 512 during peak hours,
  so more tasks will hold a reference to the template at once

### Answer

A

### Why

"Invoking `clone` on `Arc` produces a new `Arc` instance, which points
to the same allocation": 64 clones cost 64 atomic increments instead of
64 × 200 KB copies. That only works while data is shared read-only.
Per-task mutation needs owned buffers, so cloning a `String` (or an `Arc<String>`
with `Arc::make_mut` copy-on-write) becomes the honest cost. For the
probe: at 512 tasks the `Arc` win grows, since copies scale with task
count and the atomic count does not.

### Why not

- B) Immutable, long-lived data is exactly the case for `Arc<str>`.
- C) `Arc<str>` is `Send + Sync`; multi-threaded reads are its purpose.
- D) More readers strengthen the case for sharing.

### Probe

How does the comparison change if the pool grows to 512 tasks?

## rust-BR-01-ownership-design-defense-q07

```yaml
id: rust-BR-01-ownership-design-defense-q07
skill: rust
level: BR
lesson: rust-BR-01-ownership-design-defense
format: debug-snippet
difficulty: 4
tags: [split-borrows, e0502, method-design]
source: https://doc.rust-lang.org/nomicon/borrow-splitting.html
last-verified: 2026-09-26
status: verified
```

### Stem

`flush` iterates over `self.items` and calls `self.record()`, and rustc
reports E0502. You want no extra allocation per flush. Which fix do you
defend?

### Code

```rust
struct Batch {
    items: Vec<u32>,
    log: Vec<String>,
}

impl Batch {
    fn record(&mut self, msg: String) {
        self.log.push(msg);
    }

    fn flush(&mut self) {
        for it in &self.items {
            self.record(format!("sent {it}"));
        }
    }
}

fn main() {
    let mut b = Batch { items: vec![1, 2], log: vec![] };
    b.flush();
    println!("{:?}", b.log);
}
```

### Options

- A) Iterate over `self.items.clone()`, so the loop owns a copy of the items and the borrow of `self` ends before every call to `record` is made
- B) Wrap `log` in a `RefCell` and make `record` take `&self`, so the
  shared borrow from the loop and the log write can coexist
- C) Use `unsafe` to make a raw-pointer copy of `self` for the `record`
  call, since the method never touches `items` in its own body
- D) Borrow the fields separately — `let Batch { items, log } = self;` —
  and push to `log` directly, since disjoint field borrows are allowed

### Answer

D

### Why

`self.record()` needs all of `&mut self`, which conflicts with the loop's
borrow of `self.items`, even though `record` only touches `log`. The
Rustonomicon: the borrow checker "does understand structs sufficiently
to know that it’s possible to borrow disjoint fields of a struct
simultaneously" — but only when the fields are named directly. Destructuring keeps both borrows
precise and costs nothing. For the probe: if `record` has real logic,
make it a function on the field type (`Log::record(&mut self.log,
..)`) so it borrows only what it touches.

### Why not

- A) It compiles, but clones the whole vector on every flush.
- B) It compiles, but moves a compile-time guarantee into a runtime
  check that can panic, to work around a method signature.
- C) Two live `&mut` paths to the same struct is aliasing UB, whatever
  the method happens to touch today.

### Probe

What if `record` also updated a counter and a timestamp on `Batch`?

### Verified-output

```text
error[E0502]: cannot borrow `*self` as mutable because it is also borrowed as immutable
  --> rust-BR-01-ownership-design-defense-q07.rs:13:13
   |
12 |         for it in &self.items {
   |                   -----------
   |                   |
   |                   immutable borrow occurs here
   |                   immutable borrow later used here
13 |             self.record(format!("sent {it}"));
   |             ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^ mutable borrow occurs here

error: aborting due to 1 previous error

For more information about this error, try `rustc --explain E0502`.
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-BR-01-ownership-design-defense-q08

```yaml
id: rust-BR-01-ownership-design-defense-q08
skill: rust
level: BR
lesson: rust-BR-01-ownership-design-defense
format: what-breaks
difficulty: 4
tags: [iterators, e0502, collect]
source: https://doc.rust-lang.org/book/ch04-02-references-and-borrowing.html
last-verified: 2026-09-26
status: verified
```

### Stem

A registry exposes `fn expired(&self) -> impl Iterator<Item = u32> +
'_`. A cleanup job removes each expired id. What happens, and what is
the defensible fix?

### Scenario

```rust
struct Registry {
    ids: Vec<u32>,
}

impl Registry {
    fn expired(&self) -> impl Iterator<Item = u32> + '_ {
        self.ids.iter().copied().filter(|id| id % 2 == 0)
    }
    fn remove(&mut self, id: u32) {
        self.ids.retain(|x| *x != id);
    }
}

fn main() {
    let mut reg = Registry { ids: vec![1, 2, 3, 4] };
    for id in reg.expired() {
        reg.remove(id);
    }
    println!("{:?}", reg.ids);
}
```

### Options

- A) It compiles and prints `[1, 3]`, because each id is copied out of
  the iterator before `remove` runs on the registry in the loop body
- B) It compiles, but the loop skips elements, because `retain` shifts
  the vector while the iterator is still walking over the old indices
- C) E0502: the iterator borrows `reg` for the whole loop; collect the
  ids into a `Vec` first, or better, do one `retain` pass inside
- D) E0499: `expired` and `remove` both take `&mut self`, so two
  mutable borrows of the registry overlap for the length of the loop

### Answer

C

### Why

The `+ '_` iterator keeps `&reg` alive for the entire `for` loop, so
`reg.remove` cannot take `&mut reg`. Collecting first
(`let ids: Vec<_> = reg.expired().collect();`) ends the borrow; a single
`self.ids.retain(|id| id % 2 != 0)` avoids both the extra `Vec` and the
O(n²) repeated `retain` calls. For the probe: with 10 million ids, the
single `retain` pass is O(n) with no extra memory, while collect-then-
remove is O(n·k).

### Why not

- A) Copying the items does not end the iterator's borrow of the
  registry.
- B) This is the iterator-invalidation bug Rust rules out at compile
  time.
- D) `expired` takes `&self`; the conflict is shared versus mutable,
  E0502.

### Probe

What if the registry holds 10 million ids and half of them expire?

### Verified-output

```text
error[E0502]: cannot borrow `reg` as mutable because it is also borrowed as immutable
  --> rust-BR-01-ownership-design-defense-q08.rs:17:9
   |
16 |     for id in reg.expired() {
   |               -------------
   |               |
   |               immutable borrow occurs here
   |               immutable borrow later used here
17 |         reg.remove(id);
   |         ^^^^^^^^^^^^^^ mutable borrow occurs here

error: aborting due to 1 previous error

For more information about this error, try `rustc --explain E0502`.
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-BR-01-ownership-design-defense-q09

```yaml
id: rust-BR-01-ownership-design-defense-q09
skill: rust
level: BR
lesson: rust-BR-01-ownership-design-defense
format: predict-output
difficulty: 4
tags: [mem-take, state-machines, moving-out-of-mut]
source: https://doc.rust-lang.org/std/mem/fn.take.html
last-verified: 2026-09-26
status: verified
```

### Stem

A connection state machine needs to move the `String` buffer out of the
current state, through `&mut self`, without cloning it. What does the
program print?

### Code

```rust
#[derive(Default, Debug)]
enum State {
    #[default]
    Idle,
    Buffering(String),
    Sending(String),
}

struct Conn {
    state: State,
}

impl Conn {
    fn advance(&mut self) {
        self.state = match std::mem::take(&mut self.state) {
            State::Buffering(buf) => State::Sending(buf),
            other => other,
        };
    }
}

fn main() {
    let mut c = Conn { state: State::Buffering("hello".into()) };
    c.advance();
    println!("{:?}", c.state);
}
```

### Answer

`Sending("hello")`

### Why

`mem::take` "replaces `dest` with the default value of `T`, returning
the previous `dest` value", so the match gets the old state by value
and can move `buf` into the new variant; `Idle` fills the gap for an
instant. No clone, no `Option` wrapper. For the probe: if a panic could
happen between `take` and the assignment, the connection would be left
`Idle` — acceptable here because the arms cannot panic; otherwise use
`mem::replace` with a dedicated `Poisoned` state.

### Probe

What if one of the match arms could panic before the new state is
assigned?

### Verified-output

```text
Sending("hello")
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-BR-01-ownership-design-defense-q10

```yaml
id: rust-BR-01-ownership-design-defense-q10
skill: rust
level: BR
lesson: rust-BR-01-ownership-design-defense
format: what-breaks
difficulty: 5
tags: [scoped-threads, arc, fan-out]
source: https://doc.rust-lang.org/std/thread/fn.scope.html
last-verified: 2026-09-26
status: verified
```

### Stem

A function receives `data: &[u8]` (2 GB, read-only) and must checksum
it with 8 threads before returning. Which design holds up, and where do
the others fail?

### Scenario

```rust
use std::thread;

fn checksum(data: &[u8]) -> u64 {
    thread::scope(|s| {
        let parts: Vec<_> = data
            .chunks(data.len().div_ceil(8))
            .map(|c| s.spawn(move || c.iter().map(|&b| b as u64).sum::<u64>()))
            .collect();
        parts.into_iter().map(|h| h.join().unwrap()).sum()
    })
}

fn main() {
    let data = vec![1u8; 1_000_000];
    println!("{}", checksum(&data));
}
```

### Options

- A) `Arc<Vec<u8>>` with one clone per thread, because `thread::spawn`
  requires `'static` data and `Arc` is the only safe way to provide that to it
- B) `thread::scope` borrowing chunks of the slice, which needs no copy
  and no `'static`, because the scope joins every thread before return
- C) `data.to_vec()` once per thread, so each thread owns its input and
  no lifetime of the caller's slice ever has to be proven by rustc
- D) `Rc<[u8]>` shared between the threads, which avoids copying the
  data and costs less than an atomic count in `Arc` would per clone

### Answer

B

### Why

std: "scoped threads can borrow non-`'static` data, as the scope
guarantees all threads will be joined at the end of the scope." The
caller's `&[u8]` is split into chunks with zero copies; the sample
prints `1000000`. For the probe: if the threads must keep running after
`checksum` returns (a background indexer), borrowing is impossible, and
`Arc<[u8]>` — built once from an owned `Vec` — becomes the right tool.

### Why not

- A) `Arc` needs ownership of the data; from a borrowed `&[u8]` that
  means one full 2 GB copy into the `Arc` first.
- C) Eight 2 GB copies is 16 GB of memory traffic, and out-of-memory on
  most machines.
- D) `Rc` is `!Send`; rustc rejects it in any spawned thread.

### Probe

What if the worker threads have to outlive the call to `checksum`?

### Verified-output

```text
1000000
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)
