---
lesson: rust-L2-05-strings-utf8
title: String, &str & UTF-8
skill: rust
track: ownership-borrowing
level: L2
status: verified
version-pin: "Rust 1.98 (edition 2024)"
question-count: 12
updated: 2026-09-26
---

## rust-L2-05-strings-utf8-q01

```yaml
id: rust-L2-05-strings-utf8-q01
skill: rust
level: L2
lesson: rust-L2-05-strings-utf8
format: debug-snippet
difficulty: 2
tags: [string-indexing, utf-8, e0277]
source: https://doc.rust-lang.org/book/ch08-02-strings.html
last-verified: 2026-09-26
status: verified
```

### Stem

rustc reports ``error[E0277]: the type `str` cannot be indexed by
`{integer}` ``. What is the idiomatic way to get the first character?

### Code

```rust
fn main() {
    let s = String::from("hello");
    let h = s[0];
    println!("{h}");
}
```

### Options

- A) Cast the index with `s[0 as usize]`, because string indices must be
  `usize` and the literal was inferred as `i32`
- B) Write `s.as_bytes()[0] as char`, which returns the first character
  of any string without examining the rest of it
- C) Write `s.get(0)`, which is the checked version of indexing and
  returns an `Option<char>` for the first position
- D) Write `s.chars().next()`, which decodes the first UTF-8 scalar
  value and returns it as an `Option<char>`

### Answer

D

### Why

`String` does not support integer indexing: a byte offset may land
inside a multi-byte UTF-8 character, and indexing is expected to be
O(1), which finding the n-th `char` cannot be. `chars()` decodes UTF-8
from the start; `.next()` gives the first `char` or `None` for an empty
string. rustc's note points to `.chars().nth()`.

### Why not

- A) `usize` integers fail the same way: `str` implements `Index` only
  for ranges.
- B) Works only for ASCII; for `"é"` it returns the first *byte*
  (`0xC3`) reinterpreted as `Ã`.
- C) `str::get` takes a range (`s.get(0..1)`) and returns `Option<&str>`;
  it never yields a `char`.

## rust-L2-05-strings-utf8-q02

```yaml
id: rust-L2-05-strings-utf8-q02
skill: rust
level: L2
lesson: rust-L2-05-strings-utf8
format: predict-output
difficulty: 2
tags: [utf-8, len, chars]
source: https://doc.rust-lang.org/book/ch08-02-strings.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

What does this program print?

### Code

```rust
fn main() {
    let s = "Здравствуйте";
    println!("{} {}", s.len(), s.chars().count());
}
```

### Answer

`24 12`

### Why

`len()` returns the length in *bytes* of the UTF-8 encoding. Each
Cyrillic letter here takes 2 bytes, so 12 characters are 24 bytes.
`chars().count()` decodes and counts Unicode scalar values — and costs
O(n), unlike `len()`.

## rust-L2-05-strings-utf8-q03

```yaml
id: rust-L2-05-strings-utf8-q03
skill: rust
level: L2
lesson: rust-L2-05-strings-utf8
format: predict-output
difficulty: 3
tags: [string-slicing, char-boundary, panic]
source: https://doc.rust-lang.org/book/ch08-02-strings.html
last-verified: 2026-09-26
status: verified
```

### Stem

What happens when this program runs?

### Code

```rust
fn main() {
    let s = "Здравствуйте";
    let first = &s[0..1];
    println!("{first}");
}
```

### Options

- A) It panics: "end byte index 1 is not a char boundary; it is inside
  'З' (bytes 0..2 of string)"
- B) It prints `З`, because string ranges count characters rather than
  bytes when the text is not plain ASCII
- C) It prints the replacement character `�`, because the slice holds
  half of a two-byte UTF-8 sequence
- D) It fails to compile with E0277, because `str` does not support
  indexing by a range of integers at all

### Answer

A

### Why

String slice ranges are byte offsets, and a `&str` must always be valid
UTF-8. Byte 1 falls in the middle of `З` (bytes 0..2), so the slice is
checked at runtime and panics with that message (verbatim from rustc
1.98.1; the Book still shows an older wording, "byte index 1 is not a
char boundary ... of `Здравствуйте`"). `&s[0..2]` would give `З`.

### Why not

- B) Ranges are in bytes, never characters.
- C) Rust never produces an invalid or lossy `&str` from slicing; it
  panics instead (lossy decoding is `String::from_utf8_lossy`).
- D) Range indexing on `str` is supported; only single-integer indexing
  is not.

## rust-L2-05-strings-utf8-q04

```yaml
id: rust-L2-05-strings-utf8-q04
skill: rust
level: L2
lesson: rust-L2-05-strings-utf8
format: mcq
difficulty: 2
tags: [deref-coercion, api-design, str-params]
source: https://doc.rust-lang.org/book/ch15-02-deref.html
last-verified: 2026-09-26
status: verified
```

### Stem

`fn shout(s: &str) -> String` is called as both `shout(&owned)` with
`owned: String` and `shout("yo")`. Why does `&owned` type-check?

### Options

- A) The compiler clones `owned` into a temporary `&'static str` at the
  call site, which is then freed as soon as the call returns
- B) Deref coercion: `String` implements `Deref<Target = str>`, so
  `&String` converts to `&str` at compile time with no copy
- C) `&String` and `&str` are the same type with two names, the way
  `String` and `std::string::String` both refer to one type
- D) The `&` operator on a `String` calls `as_str()` at runtime, which
  allocates a new slice holding a copy of the string's contents

### Answer

B

### Why

Deref coercion converts a reference to a type implementing `Deref` into
a reference to its target, inserted at compile time with no runtime
cost. That is why `&str` is the preferred parameter type: it accepts
literals, `&String`, and anything else that derefs to `str`.

### Why not

- A) Nothing is cloned and no `'static` is involved; the coerced `&str`
  borrows `owned`'s buffer.
- C) `&String` points to the (pointer, len, cap) header; `&str` is a
  (pointer, len) fat pointer — different types.
- D) A `&str` is a view, not a copy; `as_str` also does not allocate.

## rust-L2-05-strings-utf8-q05

```yaml
id: rust-L2-05-strings-utf8-q05
skill: rust
level: L2
lesson: rust-L2-05-strings-utf8
format: fill-blank
difficulty: 2
tags: [string-concatenation, add-operator]
source: https://doc.rust-lang.org/book/ch08-02-strings.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank (one token) so the program compiles and prints
`tic-tac -tac`.

### Code

```rust
fn main() {
    let s1 = String::from("tic");
    let s2 = String::from("-tac");
    let s3 = s1 + ____s2;
    println!("{s3} {s2}");
}
```

### Answer

`&`

### Why

`+` on `String` calls `fn add(self, s: &str) -> String`: the left side
is taken by value (and its buffer reused), the right side must be a
string slice. `&s2` is a `&String`, deref-coerced to `&str`, so `s2`
stays usable.

## rust-L2-05-strings-utf8-q06

```yaml
id: rust-L2-05-strings-utf8-q06
skill: rust
level: L2
lesson: rust-L2-05-strings-utf8
format: debug-snippet
difficulty: 2
tags: [string-concatenation, move, e0382]
source: https://doc.rust-lang.org/book/ch08-02-strings.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

rustc reports ``error[E0382]: borrow of moved value: `s1` `` on the
`println!`. Where did `s1` move?

### Code

```rust
fn main() {
    let s1 = String::from("tic");
    let s2 = String::from("-tac");
    let s3 = s1 + &s2;
    println!("{s1} {s3}");
}
```

### Options

- A) Into `s2`, because `+` appends the left operand onto the right
  operand's buffer and gives ownership to it
- B) Into `println!`, because the macro takes the first argument by
  value and the second one by reference
- C) Into the `+` operator, whose `add(self, s: &str)` takes the left
  `String` by value and returns it extended
- D) Nowhere; `+` borrows both operands, and the error is really about
  `s3` pointing into `s1`'s buffer

### Answer

C

### Why

`add` takes `self`, so `s1` is moved into the call; its buffer is
reused, `s2`'s bytes are appended, and the result is returned as `s3`.
That makes `+` cheap but consumes `s1`. `format!("{s1}{s2}")` borrows
both instead.

### Why not

- A) The right operand is only borrowed (`&s2`); it gains nothing.
- B) `println!` borrows all its arguments.
- D) `s3` owns its buffer; nothing points into a freed `s1`.

## rust-L2-05-strings-utf8-q07

```yaml
id: rust-L2-05-strings-utf8-q07
skill: rust
level: L2
lesson: rust-L2-05-strings-utf8
format: predict-output
difficulty: 2
tags: [split, empty-strings]
source: https://doc.rust-lang.org/std/primitive.str.html#method.split
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

What does this program print?

### Code

```rust
fn main() {
    let parts: Vec<&str> = "a,b,,c".split(',').collect();
    println!("{parts:?}");
}
```

### Answer

`["a", "b", "", "c"]`

### Why

`split` yields the text between each pair of separators, so two
contiguous commas produce an empty string. The std docs call this out
and point to `split_whitespace` (for whitespace) or a `filter` on
`!s.is_empty()` when empties are unwanted.

## rust-L2-05-strings-utf8-q08

```yaml
id: rust-L2-05-strings-utf8-q08
skill: rust
level: L2
lesson: rust-L2-05-strings-utf8
format: what-breaks
difficulty: 2
tags: [string-slices, e0502, borrowing]
source: https://doc.rust-lang.org/book/ch04-03-slices.html
last-verified: 2026-09-26
status: verified
```

### Stem

A PR reuses a buffer by clearing it after extracting the first word,
and still prints the word afterwards. What happens?

### Scenario

```rust
fn first_word(s: &str) -> &str {
    s.split(" ").next().unwrap()
}

fn main() {
    let mut s = String::from("hello world");
    let word = first_word(&s);
    s.clear();
    println!("{word}");
}
```

### Options

- A) It compiles and prints `hello`, because `word` copied the bytes of
  the first word out of `s` before `clear()` ran
- B) It compiles and prints an empty line, because `word` now points at
  the cleared, zero-length contents of `s`
- C) It compiles, but reading `word` is undefined behavior, because the
  memory it points to was released by `clear()`
- D) It fails with E0502, because `word` borrows `s` and is still used
  when `clear()` needs a mutable borrow of `s`

### Answer

D

### Why

`word` is a `&str` into `s`'s buffer, so `s` stays immutably borrowed
until `word`'s last use. `clear` takes `&mut self`, which cannot coexist
with that borrow. The borrow checker turns this whole class of
stale-index bugs into compile errors.

### Why not

- A) Slices never copy; `word` is a pointer and length into `s`.
- B) This is what would happen with a stored byte index in some
  languages — the stale-view outcome Rust forbids.
- C) Safe Rust cannot compile undefined behavior; the program is
  rejected.

## rust-L2-05-strings-utf8-q09

```yaml
id: rust-L2-05-strings-utf8-q09
skill: rust
level: L2
lesson: rust-L2-05-strings-utf8
format: mcq
difficulty: 2
tags: [string-vs-str, struct-fields, ownership]
source: https://doc.rust-lang.org/book/ch10-03-lifetime-syntax.html
last-verified: 2026-09-26
status: verified
```

### Stem

A `User` struct is built from request data and stored in a cache that
outlives the request. What type should its `name` field be?

### Options

- A) `String`, because the struct must own its text to outlive the
  request buffer it was parsed from
- B) `&str`, because string slices are cheaper to store and the
  compiler extends the buffer's life to match the struct
- C) `&'static str`, because values placed in a long-lived cache must
  use the `'static` lifetime for every field they hold
- D) `Box<str>`, because a `String` field would make `User` unsized and
  prevent it from being stored in a collection

### Answer

A

### Why

A struct holding `&str` needs a lifetime parameter and can never outlive
the buffer it borrows from. Data that must outlive its source has to be
owned: `String` gives the struct its own heap copy, so the cache entry
is independent of the request.

### Why not

- B) Lifetimes never extend a buffer's life; `User<'a>` would be
  rejected as soon as the request buffer dropped.
- C) Request data is not `'static`; forcing it would require leaking
  every string.
- D) `String` is a sized, 3-word type; `Box<str>` is a valid owned
  alternative but not required for sizing.

## rust-L2-05-strings-utf8-q10

```yaml
id: rust-L2-05-strings-utf8-q10
skill: rust
level: L2
lesson: rust-L2-05-strings-utf8
format: mcq
difficulty: 2
tags: [utf-8, indexing, complexity]
source: https://doc.rust-lang.org/book/ch08-02-strings.html
last-verified: 2026-09-26
status: verified
```

### Stem

A teammate coming from Python asks why `s.chars().nth(1000)` exists but
`s[1000]` returning a `char` does not. What is the design reason?

### Options

- A) `char` values are 4 bytes, so indexing would have to allocate a
  new buffer to return one from a string stored as bytes
- B) Strings are immutable in Rust, and indexing syntax is reserved for
  types whose elements can be assigned through it as well
- C) UTF-8 characters vary in width, so finding the n-th one means a
  scan from the start, and `[]` is expected to take O(1)
- D) Indexing would reveal the string's internal pointer, which the
  standard library hides to keep `String` values `Send`

### Answer

C

### Why

A `String` is a `Vec<u8>` of UTF-8; characters take 1–4 bytes. There is
no way to jump to the n-th `char` without walking the bytes before it,
and the Book notes that indexing is expected to be constant time. The
explicit `chars().nth(n)` makes the O(n) cost visible.

### Why not

- A) Returning a `char` by value needs no allocation.
- B) `String` is mutable, and `Index` does not require `IndexMut`.
- D) Indexing has nothing to do with `Send`; `&str` slices already
  expose byte pointers safely.

## rust-L2-05-strings-utf8-q11

```yaml
id: rust-L2-05-strings-utf8-q11
skill: rust
level: L2
lesson: rust-L2-05-strings-utf8
format: predict-output
difficulty: 2
tags: [utf-8, char, len-utf8]
source: https://doc.rust-lang.org/std/primitive.char.html#method.len_utf8
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```rust
fn main() {
    println!("{} {}", 'e'.len_utf8(), 'é'.len_utf8());
}
```

### Answer

`1 2`

### Why

`len_utf8` returns how many bytes the `char` needs in UTF-8: 1 for ASCII
`e` (U+0065), 2 for `é` (U+00E9). A `char` value itself is always 4
bytes; only its encoded form in a `String` varies (1–4 bytes).

## rust-L2-05-strings-utf8-q12

```yaml
id: rust-L2-05-strings-utf8-q12
skill: rust
level: L2
lesson: rust-L2-05-strings-utf8
format: debug-snippet
difficulty: 2
tags: [e0515, format, return-owned]
source: https://doc.rust-lang.org/error_codes/E0515.html
last-verified: 2026-09-26
status: verified
```

### Stem

rustc reports `error[E0515]: cannot return reference to temporary
value`. What is the right fix?

### Code

```rust
fn greet(name: &str) -> &str {
    &format!("hi {name}")
}

fn main() {
    println!("{}", greet("ann"));
}
```

### Options

- A) Store the result in a `static` first, `static GREETING: String =
  format!(...)`, and return a reference to that static instead
- B) Return the owned value: `fn greet(name: &str) -> String` with body
  `format!("hi {name}")`, moving it to the caller
- C) Annotate the return type as `&'static str`, which tells the
  compiler to keep the formatted string alive for the program
- D) Bind it first with `let s = format!("hi {name}");` and return `&s`,
  so the reference points at a named local instead

### Answer

B

### Why

`format!` builds a new `String` owned by the function; it is dropped
when `greet` returns, so no reference to it can escape. Returning the
`String` itself transfers ownership to the caller — the E0515 docs'
advice to return an owned value.

### Why not

- A) A `static` initializer must be a constant expression; rustc
  rejects `format!` there with E0015 (non-const formatting macro), and
  it could not use the argument anyway.
- C) An annotation cannot extend a temporary's life; this still fails
  with E0515.
- D) A named local is dropped at return just like the temporary; this
  fails with E0515 "cannot return reference to local variable `s`".
