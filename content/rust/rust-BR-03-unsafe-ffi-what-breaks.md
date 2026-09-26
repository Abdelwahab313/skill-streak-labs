---
lesson: rust-BR-03-unsafe-ffi-what-breaks
title: "Unsafe & FFI: what breaks"
skill: rust
track: memory-unsafe-internals
level: BR
status: verified
version-pin: "Rust 1.98 (edition 2024)"
question-count: 10
updated: 2026-09-26
---

## rust-BR-03-unsafe-ffi-what-breaks-q01

```yaml
id: rust-BR-03-unsafe-ffi-what-breaks-q01
skill: rust
level: BR
lesson: rust-BR-03-unsafe-ffi-what-breaks
format: what-breaks
difficulty: 4
tags: [c-strings, nul-terminator, ffi]
source: https://doc.rust-lang.org/std/ffi/struct.CString.html
last-verified: 2026-09-26
status: verified
```

### Stem

A logging shim passes a Rust `&str` to a C function that expects a
`const char *`. Where does it break?

### Scenario

```rust
use std::ffi::c_char;

unsafe extern "C" {
    fn puts(s: *const c_char) -> i32;
}

fn log(msg: &str) {
    unsafe { puts(msg.as_ptr() as *const c_char) };
}

fn main() {
    let owned = String::from("disk full");
    log(&owned[..4]);
}
```

### Options

- A) Nowhere: `str` data always ends in a hidden 0 byte, so C sees the
  string end right where the Rust slice itself ends
- B) At compile time: casting `*const u8` to `*const c_char` is rejected
  unless the pointer comes from a `CString` or from a `CStr` value
- C) At run time in C: a `&str` has no 0 terminator, so `puts` reads
  past the slice and past the allocation until it meets any 0 byte
- D) Only on Windows, where `c_char` is signed, while on Linux the
  bytes line up with what C expects and the call is well defined

### Answer

C

### Why

Rust strings carry their length in the pointer and have no terminator;
C finds the end by scanning for a 0 byte. `&owned[..4]` points into
`"disk full"`, so C prints past `disk` into bytes Rust never promised,
then keeps going until some 0 byte happens to appear. `CString::new`
builds a copy "ensuring that there is a trailing 0 byte". For the probe:
if the message may contain `\0`, `CString::new` returns `Err(NulError)`
— decide to escape, truncate or reject, but never pass it silently.

### Why not

- A) String slices share the parent's buffer; there is no hidden
  terminator after a slice.
- B) Pointer casts between integer-like types are allowed; nothing
  checks where the pointer came from.
- D) Signedness of `c_char` is irrelevant; the missing terminator
  breaks every platform.

### Probe

What if a log message can itself contain a `\0` byte?

## rust-BR-03-unsafe-ffi-what-breaks-q02

```yaml
id: rust-BR-03-unsafe-ffi-what-breaks-q02
skill: rust
level: BR
lesson: rust-BR-03-unsafe-ffi-what-breaks
format: predict-output
difficulty: 3
tags: [cstring, nul-error]
source: https://doc.rust-lang.org/std/ffi/struct.CString.html#method.new
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```rust
use std::ffi::CString;

fn main() {
    let bad = CString::new("ab\0c");
    let good = CString::new("abc").unwrap();
    println!("{} {:?}", bad.is_err(), good.as_bytes_with_nul());
}
```

### Answer

`true [97, 98, 99, 0]`

### Why

`CString::new` appends the terminator and "the provided data should not
contain any 0 bytes in it"; an interior `\0` returns `Err(NulError)`,
because C would read `"ab"` and silently drop the rest. For the probe:
for text that may contain NUL (binary blobs, user input), pass a pointer
plus a length to a C API that accepts one, instead of a C string.

### Probe

What if the data is binary and legitimately contains 0 bytes?

### Verified-output

```text
true [97, 98, 99, 0]
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-BR-03-unsafe-ffi-what-breaks-q03

```yaml
id: rust-BR-03-unsafe-ffi-what-breaks-q03
skill: rust
level: BR
lesson: rust-BR-03-unsafe-ffi-what-breaks
format: what-breaks
difficulty: 4
tags: [dangling-pointers, temporaries, cstring]
source: https://doc.rust-lang.org/std/ffi/struct.CString.html#method.as_ptr
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A one-liner builds the C string and takes its pointer in the same
statement. Tests pass and print `5`. What is the verdict?

### Scenario

```rust
use std::ffi::{c_char, CString};

unsafe extern "C" {
    fn strlen(s: *const c_char) -> usize;
}

fn main() {
    let p = CString::new("hello").unwrap().as_ptr();
    println!("{}", unsafe { strlen(p) });
}
```

### Options

- A) Undefined behavior: the temporary `CString` is freed at the end of
  the `let`, so `p` dangles; rustc warns about exactly this pattern
- B) Sound: `as_ptr` extends the lifetime of the temporary `CString`
  to the enclosing block, because the pointer is stored in a variable that is used later
- C) Sound but leaky: the `CString` is never freed, since a raw pointer
  to it is still alive when the statement ends at the semicolon
- D) A compile error: the borrow checker rejects storing a pointer to a
  temporary value in a `let` binding that is used later in `main`

### Answer

A

### Why

Temporaries die at the end of their statement, and raw pointers do not
extend lifetimes. rustc 1.98 warns: "this creates a dangling pointer
because temporary `CString` is dropped at end of statement". The `5`
is luck — the freed bytes happened to survive. Bind the `CString` to a
variable that outlives every use of the pointer. For the probe: if C
keeps the pointer after the call returns, transfer ownership with
`CString::into_raw` and free it later with `CString::from_raw`.

### Why not

- B) Temporary lifetime extension applies to references in specific
  syntactic positions, never to raw pointers returned by a method.
- C) The `CString` is freed; nothing leaks, which is the problem.
- D) Raw pointers are not tracked by the borrow checker, so it cannot
  reject this; only the lint catches it.

### Probe

What if the C library stores the pointer and reads it again later?

### Verified-output

```text
[rustc]
warning: this creates a dangling pointer because temporary `CString` is dropped at end of statement
 --> rust-BR-03-unsafe-ffi-what-breaks-q03.rs:8:44
  |
8 |     let p = CString::new("hello").unwrap().as_ptr();
  |             ------------------------------ ^^^^^^ pointer created here
  |             |
  |             this `CString` is dropped at end of statement
  |
  = help: bind the `CString` to a variable such that it outlives the pointer returned by `as_ptr`
  = note: a dangling pointer is safe, but dereferencing one is undefined behavior
  = note: returning a pointer to a local variable will always result in a dangling pointer
  = note: for more information, see <https://doc.rust-lang.org/reference/destructors.html>
  = note: `#[warn(dangling_pointers_from_temporaries)]` on by default

warning: 1 warning emitted
[run]
5
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-BR-03-unsafe-ffi-what-breaks-q04

```yaml
id: rust-BR-03-unsafe-ffi-what-breaks-q04
skill: rust
level: BR
lesson: rust-BR-03-unsafe-ffi-what-breaks
format: debug-snippet
difficulty: 5
tags: [unwinding, extern-c, catch-unwind]
source: https://doc.rust-lang.org/nomicon/ffi.html#ffi-and-unwinding
last-verified: 2026-09-26
status: verified
```

### Stem

A Rust callback registered with a C library panics on bad input. In
tests the process dies with "panic in a function that cannot unwind".
Which fix keeps the C caller alive and reports the failure?

### Code

```rust
extern "C" fn callback(x: i32) -> i32 {
    if x < 0 {
        panic!("negative input");
    }
    x * 2
}

fn main() {
    println!("{}", callback(2));
    println!("{}", callback(-1));
}
```

### Options

- A) Nothing is needed, because the panic unwinds into the C caller,
  which can catch it like a C++ exception thrown from a library call
- B) Wrap the body in `std::panic::catch_unwind` and turn a panic into
  an error code, so no unwind ever reaches the `extern "C"` boundary
- C) Build with `panic = "abort"` in the release profile, so the panic
  is turned into an error return value that C code can check for instead
- D) Change the ABI to `extern "Rust"`, which has a stable calling
  convention that C code can call through a normal function pointer

### Answer

B

### Why

`extern "C"` is a non-unwinding ABI: since Rust 1.81 a panic reaching it
aborts the process ("panic in a function that cannot unwind"). The
Rustonomicon: "if you do not expect unwinding to cross an ABI boundary,
use one of the non-unwind ABI strings" — and then stop panics before the
boundary. `catch_unwind` converts the panic into a return code; the
fixed program prints `4` then `-1`. For the probe: `extern "C-unwind"`
lets the panic cross, which only makes sense if the C++ caller can
propagate or catch Rust panics as foreign exceptions.

### Why not

- A) Unwinding out of an `extern "C"` function aborts; C never sees it.
- C) `panic = "abort"` aborts too; it produces no error code.
- D) The Rust ABI is unstable and not callable from C.

### Verified-output

```text
4

thread 'main' (56) panicked at a04.rs:3:9:
negative input
note: run with `RUST_BACKTRACE=1` environment variable to display a backtrace

thread 'main' (56) panicked at /rustc/48a229ceaefd4985c50990b14116b6d856af0985/library/core/src/panicking.rs:225:5:
panic in a function that cannot unwind
stack backtrace:
[39 backtrace frames elided]
thread caused non-unwinding panic. aborting.
[exit status 134]
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

### Probe

What if the caller is C++ code that wants to catch the panic?

## rust-BR-03-unsafe-ffi-what-breaks-q05

```yaml
id: rust-BR-03-unsafe-ffi-what-breaks-q05
skill: rust
level: BR
lesson: rust-BR-03-unsafe-ffi-what-breaks
format: what-breaks
difficulty: 4
tags: [allocators, box-into-raw, ownership-across-ffi]
source: https://doc.rust-lang.org/std/boxed/struct.Box.html#method.into_raw
last-verified: 2026-09-26
status: verified
```

### Stem

A Rust library returns `Box::into_raw(Box::new(session))` to C. The C
side later calls `free(ptr)` when done. What breaks?

### Scenario

```c
/* C caller */
Session *s = session_new(7);
use_session(s);
free(s);   /* instead of session_free(s) */
```

### Options

- A) Nothing: Rust's `Box` allocates with `malloc`, so `free` releases
  the same memory block and C cleanup works on every platform
- B) Only a leak: `free` succeeds, but the `Session` fields that own
  heap data are never freed because their destructors are skipped entirely
- C) A compile error in the C code, because `session_new` returns an
  opaque type that C cannot pass to `free` without a cast first
- D) Undefined behavior: Rust's allocator need not be C's, and `Drop`
  never runs; the library must export `session_free` to take it back

### Answer

D

### Why

std: after `into_raw`, "the caller is responsible for the memory
previously managed by the `Box`", and "the easiest way to do this is to
convert the raw pointer back into a `Box` with the `Box::from_raw`
function". Only Rust knows which allocator produced the block (a
program may set `#[global_allocator]`), and only `from_raw` runs
`Drop`. So export `session_free(p)` that calls `Box::from_raw`. For
the probe: make `session_free` accept null and document that each
pointer is freed exactly once; the Rust side cannot detect a double
free.

### Why not

- A) Rust's global allocator is replaceable and is not guaranteed to be
  `malloc`.
- B) Skipped destructors are one problem; mismatched allocators are UB
  on top of that.
- C) Any object pointer converts to `void *` implicitly in C.

### Probe

What if C code calls `session_free` twice on the same pointer?

## rust-BR-03-unsafe-ffi-what-breaks-q06

```yaml
id: rust-BR-03-unsafe-ffi-what-breaks-q06
skill: rust
level: BR
lesson: rust-BR-03-unsafe-ffi-what-breaks
format: predict-output
difficulty: 4
tags: [box-from-raw, ffi-handles, drop]
source: https://doc.rust-lang.org/std/boxed/struct.Box.html#method.from_raw
last-verified: 2026-09-26
status: verified
```

### Stem

The library exports a constructor and a destructor for an opaque handle.
What does this test driver print?

### Code

```rust
pub struct Session(u32);

impl Drop for Session {
    fn drop(&mut self) {
        println!("drop {}", self.0);
    }
}

#[unsafe(no_mangle)]
pub extern "C" fn session_new(id: u32) -> *mut Session {
    Box::into_raw(Box::new(Session(id)))
}

#[unsafe(no_mangle)]
pub unsafe extern "C" fn session_free(p: *mut Session) {
    if !p.is_null() {
        drop(unsafe { Box::from_raw(p) });
    }
}

fn main() {
    let p = session_new(7);
    println!("created");
    unsafe { session_free(p) };
    unsafe { session_free(std::ptr::null_mut()) };
    println!("end");
}
```

### Answer

```
created
drop 7
end
```

### Why

`Box::into_raw` hands ownership to the caller without running `Drop`;
`Box::from_raw` takes it back, so dropping the box runs `Drop` and frees
the memory through Rust's allocator. The null check makes
`session_free(NULL)` a no-op, like C's `free(NULL)`. For the probe: a
second call with the same non-null pointer is a double free — the handle
design cannot prevent it, so document "free exactly once" in the header.

### Probe

What stops C code from freeing the same handle twice?

### Verified-output

```text
created
drop 7
end
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-BR-03-unsafe-ffi-what-breaks-q07

```yaml
id: rust-BR-03-unsafe-ffi-what-breaks-q07
skill: rust
level: BR
lesson: rust-BR-03-unsafe-ffi-what-breaks
format: mcq
difficulty: 5
tags: [send-sync, ffi-handles, thread-safety]
source: https://doc.rust-lang.org/nomicon/send-and-sync.html
last-verified: 2026-09-26
status: verified
```

### Stem

A safe wrapper holds a `*mut ffi::Db` from a C library whose docs say
"a handle may be used from any thread, but not from two threads at
once". Which trait impls do you write?

### Options

- A) `unsafe impl Send` only: moving the handle to another thread is
  fine, but `Sync` would allow two threads to use `&Wrapper` at once
- B) `unsafe impl Send` and `unsafe impl Sync`, since the wrapper's
  methods take `&self` and the C library is documented as thread-aware
- C) Neither, since a raw pointer field makes auto traits impossible to
  add by hand, and the wrapper must stay on the thread that created it
- D) `unsafe impl Sync` only, since sharing references is what threads
  do, and moving the handle between them is never needed in practice

### Answer

A

### Why

"Any thread, one at a time" is exactly `Send` without `Sync`: moving
ownership hands the handle over whole, while `Sync` would let two
threads call `&self` methods concurrently. Raw pointers opt out of both
auto traits, so the wrapper must opt back in deliberately. For the
probe: if concurrent use is needed, wrap it as `Mutex<Wrapper>`, which
is `Sync` when `Wrapper: Send` — the lock supplies the "one at a time".

### Why not

- B) `Sync` would permit concurrent calls through shared references,
  which the C docs forbid.
- C) `unsafe impl Send` on a struct with raw pointers is allowed; that
  is what `unsafe impl` is for.
- D) `Sync` without `Send` still allows concurrent `&` access, the one
  thing the library forbids.

### Probe

What if several threads must share one handle concurrently?

## rust-BR-03-unsafe-ffi-what-breaks-q08

```yaml
id: rust-BR-03-unsafe-ffi-what-breaks-q08
skill: rust
level: BR
lesson: rust-BR-03-unsafe-ffi-what-breaks
format: mcq
difficulty: 5
tags: [enums, ffi, invalid-values]
source: https://doc.rust-lang.org/reference/behavior-considered-undefined.html
last-verified: 2026-09-26
status: verified
```

### Stem

A C callback reports a status as `int`, and the Rust side declares the
parameter as `#[repr(C)] enum Status { Ok = 0, Retry = 1 }`. A newer C
library adds status `2`. Which binding do you defend?

### Options

- A) Keep the enum parameter and add a `_ => ` arm to every `match`,
  which handles any value that a future C library passes in
- B) Keep the enum and mark it `#[non_exhaustive]`, which makes the
  compiler accept unknown discriminants coming in from C code
- C) Take a plain `i32` (or `c_int`) at the boundary and convert with
  `TryFrom`, so an unknown value becomes an error, not an invalid enum
- D) Keep the enum and switch it to `#[repr(u8)]`, so the value fits in
  one byte and unknown statuses can be truncated to a valid variant of the enum

### Answer

C

### Why

An enum value outside its declared discriminants is an invalid value,
and "Producing an invalid value" is undefined behavior the moment C
passes `2` — before any `match` runs, and the optimizer may assume it
cannot happen. Integers accept every bit pattern, so the boundary takes
`c_int` and validates. For the probe: bindgen's docs warn that with `rustified_enum`,
"creating an instance of a Rust enum with an invalid value will cause
undefined behaviour, even if it’s tagged with `#[non_exhaustive]`", and
point to the `newtype_enum` style (an integer newtype with constants).

### Why not

- A) A wildcard arm cannot help once the invalid enum value already
  exists; the UB happened at the boundary.
- B) `#[non_exhaustive]` affects matching in other crates, not which
  bit patterns are valid.
- D) Truncation silently turns new statuses into wrong ones, and the
  type still has invalid values.

### Probe

How should generated bindings represent C enums that may gain values?

## rust-BR-03-unsafe-ffi-what-breaks-q09

```yaml
id: rust-BR-03-unsafe-ffi-what-breaks-q09
skill: rust
level: BR
lesson: rust-BR-03-unsafe-ffi-what-breaks
format: predict-output
difficulty: 3
tags: [c-string-literals, cstr, ffi]
source: https://doc.rust-lang.org/reference/tokens.html#c-string-and-raw-c-string-literals
last-verified: 2026-09-26
status: verified
min-version: "Rust 1.77"
```

### Stem

What does this program print?

### Code

```rust
use std::ffi::c_char;

unsafe extern "C" {
    fn strlen(s: *const c_char) -> usize;
}

fn main() {
    let s = c"hello";
    println!("{} {}", unsafe { strlen(s.as_ptr()) }, s.to_bytes().len());
}
```

### Answer

`5 5`

### Why

A `c"..."` literal is a `&'static CStr` with the terminator added at
compile time, so its pointer is valid for the whole program and needs
no allocation. `strlen` counts up to the 0 byte, and `to_bytes`
excludes it. For the probe: `CStr` borrows and never frees; for a
string C allocated and returns, wrap it with `CStr::from_ptr`, copy
out, and free it with the library's own deallocator.

### Probe

What if C returns a `char *` that the caller must free?

### Verified-output

```text
5 5
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-BR-03-unsafe-ffi-what-breaks-q10

```yaml
id: rust-BR-03-unsafe-ffi-what-breaks-q10
skill: rust
level: BR
lesson: rust-BR-03-unsafe-ffi-what-breaks
format: what-breaks
difficulty: 5
tags: [miri, stacked-borrows, aliasing]
source: https://github.com/rust-lang/miri
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

This code prints `7` in every normal build and test run. What does
Miri say, and what does that verdict mean for shipping it?

### Scenario

```rust
fn main() {
    let mut x = 5;
    let p = &raw mut x;
    let a = unsafe { &mut *p };
    let b = unsafe { &mut *p };
    *b += 1;
    *a += 1;
    println!("{x}");
}
```

### Options

- A) Miri passes it, since both references come from the same raw
  pointer, so they are the same borrow as far as aliasing rules go
- B) Miri reports UB at `*a += 1`: creating `b` invalidated `a`, so
  using `a` breaks the aliasing rules even though the output looks right
- C) Miri cannot analyse it, because Miri only interprets programs
  that contain no `unsafe` blocks and skips all of the others
- D) Miri reports a data race, because two mutable references to one
  integer are always treated by Miri as if they were being used by two threads

### Answer

B

### Why

Two live `&mut` to the same place break Rust's aliasing rules; the
optimizer is allowed to assume `a` was not invalidated by `b`, so a
future compiler may legally produce different output. Miri reports:
"Undefined Behavior: attempting a read access using <495> ... but that
tag does not exist in the borrow stack". Passing tests prove nothing
about UB. For the probe: Miri runs code as an interpreter with "no
access to most platform-specific APIs or FFI", so test the unsafe core
in isolation under Miri and keep FFI calls behind mockable seams.

### Why not

- A) Deriving from one raw pointer does not merge the borrows; each
  `&mut` is a new unique borrow that invalidates the previous one.
- C) Miri exists precisely to check `unsafe` code.
- D) There is one thread; the violation is aliasing, not a race.

### Verified-output

```text
$ cargo run -q
7
$ cargo +nightly miri run
error: Undefined Behavior: attempting a read access using <495> at alloc206[0x0], but that tag does not exist in the borrow stack for this location
 --> src/main.rs:7:5
  |
7 |     *a += 1;
  |     ^^^^^^^ this error occurs as part of an access at alloc206[0x0..0x4]
  |
  = help: this indicates a potential bug in the program: it performed an invalid operation, but the Stacked Borrows rules it violated are still experimental
  = help: see https://github.com/rust-lang/unsafe-code-guidelines/blob/master/wip/stacked-borrows.md for further information
help: <495> was created by a Unique retag at offsets [0x0..0x4]
 --> src/main.rs:4:22
  |
4 |     let a = unsafe { &mut *p };
  |                      ^^^^^^^
help: <495> was later invalidated at offsets [0x0..0x4] by a Unique retag
 --> src/main.rs:5:22
  |
5 |     let b = unsafe { &mut *p };
  |                      ^^^^^^^
```

stable: rustc 1.98.1 (48a229cea 2026-09-01); Miri: rustc 1.100.0-nightly (5ceaf6608 2026-09-25), miri 0.1.0; docker rust:1.98.1

### Probe

Your crate's unsafe code calls into a C library. How do you get it
under Miri?
