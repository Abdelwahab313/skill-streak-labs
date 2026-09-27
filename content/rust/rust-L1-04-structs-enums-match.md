---
lesson: rust-L1-04-structs-enums-match
title: Structs, enums & match
skill: rust
track: types-traits
level: L1
status: verified
version-pin: "Rust 1.98 (edition 2024)"
question-count: 12
updated: 2026-09-26
---

## rust-L1-04-structs-enums-match-q01

```yaml
id: rust-L1-04-structs-enums-match-q01
skill: rust
level: L1
lesson: rust-L1-04-structs-enums-match
format: predict-output
difficulty: 2
tags: [struct-update-syntax, partial-move]
source: https://doc.rust-lang.org/book/ch05-01-defining-structs.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

Does this compile? If so, what does it print?

### Code

```rust
#[derive(Debug)]
struct User {
    name: String,
    active: bool,
    logins: u64,
}

fn main() {
    let u1 = User { name: String::from("ann"), active: true, logins: 1 };
    let u2 = User { logins: 2, ..u1 };
    println!("{} {} {}", u1.active, u2.name, u2.logins);
}
```

### Answer

It compiles and prints `true ann 2`.

### Why

`..u1` moves the fields it copies over: `name` (a `String`) is moved
into `u2`, while `active` is `Copy` and is duplicated. `u1` is now
partially moved — unusable as a whole, but its un-moved and `Copy`
fields such as `u1.active` can still be read.

## rust-L1-04-structs-enums-match-q02

```yaml
id: rust-L1-04-structs-enums-match-q02
skill: rust
level: L1
lesson: rust-L1-04-structs-enums-match
format: debug-snippet
difficulty: 2
tags: [struct-update-syntax, e0382, partial-move]
source: https://doc.rust-lang.org/book/ch05-01-defining-structs.html
last-verified: 2026-09-26
status: verified
```

### Stem

Printing both structs fails with `` error[E0382]: borrow of partially
moved value: `u1` ``. What moved?

### Code

```rust
#[derive(Debug)]
struct User {
    name: String,
    active: bool,
    logins: u64,
}

fn main() {
    let u1 = User { name: String::from("ann"), active: true, logins: 1 };
    let u2 = User { logins: 2, ..u1 };
    println!("{u1:?} {u2:?}");
}
```

### Options

- A) All of `u1` moved into `u2`, because `..u1` always consumes the
  entire source struct regardless of its field types
- B) Only `u1.name` moved, because `..u1` assigns the remaining fields
  and a `String` field moves rather than copies
- C) Nothing moved; the error comes from `{u1:?}` needing `u1` by value
  while `u2` still holds a reference into it
- D) `u1.logins` moved, because the field overridden in the literal is
  taken out of the source struct and discarded

### Answer

B

### Why

Struct update syntax behaves like field-by-field assignment of every
field not listed explicitly. `name` is a `String`, so it moves; `active`
is `Copy`. rustc's note names the culprit: "partial move occurs because
`u1.name` has type `String`". Clone the name (`name: u1.name.clone()`)
to keep `u1` whole.

### Why not

- A) `u1.active` is still readable afterwards, which a whole-struct
  move would forbid.
- C) `u2` owns its fields; update syntax never creates references into
  the source.
- D) Explicitly listed fields are not taken from `u1` at all — `logins`
  there is untouched.

## rust-L1-04-structs-enums-match-q03

```yaml
id: rust-L1-04-structs-enums-match-q03
skill: rust
level: L1
lesson: rust-L1-04-structs-enums-match
format: debug-snippet
difficulty: 1
tags: [match, exhaustiveness, e0004]
source: https://doc.rust-lang.org/book/ch06-02-match.html
last-verified: 2026-09-26
status: verified
```

### Stem

rustc reports `error[E0004]: non-exhaustive patterns: `Coin::Quarter`
not covered`. What does the compiler require?

### Code

```rust
enum Coin {
    Penny,
    Nickel,
    Dime,
    Quarter,
}

fn cents(c: Coin) -> u8 {
    match c {
        Coin::Penny => 1,
        Coin::Nickel => 5,
        Coin::Dime => 10,
    }
}

fn main() {
    println!("{}", cents(Coin::Quarter));
}
```

### Options

- A) A `default:` label at the end of the `match`, as in a C `switch`,
  that runs when no arm matches the value
- B) A `return 0;` statement after the `match`, so that the function
  has a value when none of the arms apply
- C) A `#[non_exhaustive]` attribute on the `match`, which marks the
  missing variants as intentionally ignored
- D) An arm for every possible value — here `Coin::Quarter => 25`, or a
  catch-all `_` arm placed last

### Answer

D

### Why

`match` is exhaustive: the arms together must cover every value of the
scrutinee's type, checked at compile time. Adding the missing variant
(or a trailing `_`) satisfies it, and later adding a new `Coin` variant
will flag every `match` that forgot it.

### Why not

- A) `default:` is C/Java `switch` syntax; Rust's catch-all is `_` or a
  binding pattern.
- B) The `match` is the function's tail expression; the exhaustiveness
  check fails before any fallback code matters.
- C) `#[non_exhaustive]` goes on type definitions to force *downstream*
  crates to add a wildcard; it cannot annotate a `match`.

## rust-L1-04-structs-enums-match-q04

```yaml
id: rust-L1-04-structs-enums-match-q04
skill: rust
level: L1
lesson: rust-L1-04-structs-enums-match
format: predict-output
difficulty: 2
tags: [match-guards, range-patterns, arm-order]
source: https://doc.rust-lang.org/book/ch19-03-pattern-syntax.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```rust
fn main() {
    let n = 7;
    let s = match n {
        0 => "zero",
        x if x % 2 == 0 => "even",
        1..=9 => "small odd",
        _ => "big odd",
    };
    println!("{s}");
}
```

### Answer

`small odd`

### Why

Arms are tried top to bottom and the first match wins. `7` fails `0`;
the binding `x` matches but its guard `x % 2 == 0` is false, so that arm
is skipped; `1..=9` is an inclusive range containing 7.

## rust-L1-04-structs-enums-match-q05

```yaml
id: rust-L1-04-structs-enums-match-q05
skill: rust
level: L1
lesson: rust-L1-04-structs-enums-match
format: fill-blank
difficulty: 1
tags: [methods, self]
source: https://doc.rust-lang.org/book/ch05-03-method-syntax.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank with the receiver so `area` only reads the rectangle and
`r` stays usable after the call.

### Code

```rust
struct Rectangle {
    width: u32,
    height: u32,
}

impl Rectangle {
    fn area(____) -> u32 {
        self.width * self.height
    }
}

fn main() {
    let r = Rectangle { width: 3, height: 4 };
    println!("{}", r.area());
}
```

### Answer

`&self` (accepted: `self: &Self`)

### Why

`&self` is shorthand for `self: &Self`: the method borrows the instance
immutably. Taking `self` by value would consume `r`, and `&mut self`
would require `let mut r` for a method that only reads.

## rust-L1-04-structs-enums-match-q06

```yaml
id: rust-L1-04-structs-enums-match-q06
skill: rust
level: L1
lesson: rust-L1-04-structs-enums-match
format: mcq
difficulty: 1
tags: [enums, variants-with-data]
source: https://doc.rust-lang.org/book/ch06-01-defining-an-enum.html
last-verified: 2026-09-26
status: verified
```

### Stem

`enum IpAddr { V4(u8, u8, u8, u8), V6(String) }` models an address with
one type. What can this Rust enum do that a C `enum` cannot?

### Options

- A) Each variant can carry its own data of a different type and shape,
  such as four bytes in one and a `String` in another
- B) Each variant can be assigned a string value instead of an integer,
  which C restricts to integer constants
- C) A value can hold several variants at the same time, combined like
  bit flags in a single field of the enum
- D) Variants can be added at runtime when new address kinds appear,
  without recompiling any of the code that matches on them

### Answer

A

### Why

Rust enums are tagged unions (sum types): each variant may hold
different types and amounts of data, and the tag records which one is
present. A struct could not store `V4` as four `u8`s and `V6` as a
`String` in the same type — the Book's `IpAddr` motivation.

### Why not

- B) Explicit discriminants are integers in Rust too; payload data is
  what differs, not the discriminant type.
- C) A value is exactly one variant at a time; bit-flag sets are a
  separate pattern (e.g. the `bitflags` crate).
- D) Enums are closed at compile time, which is what makes `match`
  exhaustiveness checkable.

## rust-L1-04-structs-enums-match-q07

```yaml
id: rust-L1-04-structs-enums-match-q07
skill: rust
level: L1
lesson: rust-L1-04-structs-enums-match
format: predict-output
difficulty: 2
tags: [let-else, refutable-patterns]
source: https://doc.rust-lang.org/reference/statements.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```rust
fn double(s: &str) -> u32 {
    let Ok(n) = s.parse::<u32>() else {
        return 0;
    };
    n * 2
}

fn main() {
    println!("{} {}", double("21"), double("x"));
}
```

### Answer

`42 0`

### Why

`let ... else` binds `n` when the refutable pattern `Ok(n)` matches;
otherwise the `else` block runs, and it must diverge (here with
`return`). `"21"` parses to 21 and doubles to 42; `"x"` fails to parse,
so the function returns 0.

## rust-L1-04-structs-enums-match-q08

```yaml
id: rust-L1-04-structs-enums-match-q08
skill: rust
level: L1
lesson: rust-L1-04-structs-enums-match
format: mcq
difficulty: 1
tags: [associated-functions, methods]
source: https://doc.rust-lang.org/book/ch05-03-method-syntax.html
last-verified: 2026-09-26
status: verified
```

### Stem

Inside `impl Rectangle`, `fn square(size: u32) -> Self` has no `self`
parameter. How is it called?

### Options

- A) As `r.square(3)` on an existing rectangle, since every function in
  an `impl` block is a method on the instance
- B) As `square(3)` from anywhere in the module, since functions in an
  `impl` block are placed in the enclosing scope
- C) As `Rectangle::square(3)`, since it is an associated function of
  the type rather than a method on an instance
- D) As `Rectangle.square(3)`, since the dot on the type name selects
  a static member the way it does in Java

### Answer

C

### Why

All functions in an `impl` block are associated functions; only those
whose first parameter is `self` are methods callable with `.`. One
without `self` is called through the type with `::`, like
`String::from` — commonly used as a constructor.

### Why not

- A) Method-call syntax requires a `self` receiver; `square` has none.
- B) `impl` functions are namespaced under the type, not exported into
  the module.
- D) Java/C# static-member syntax; rustc rejects it with E0423
  "expected value, found struct `Rectangle`" and suggests `::`.

## rust-L1-04-structs-enums-match-q09

```yaml
id: rust-L1-04-structs-enums-match-q09
skill: rust
level: L1
lesson: rust-L1-04-structs-enums-match
format: debug-snippet
difficulty: 2
tags: [tuple-structs, newtype, e0308]
source: https://doc.rust-lang.org/book/ch05-01-defining-structs.html
last-verified: 2026-09-26
status: verified
```

### Stem

rustc reports `error[E0308]: mismatched types` — "expected `Meters`,
found `Feet`". Both wrap one `f64`. Why is this rejected?

### Code

```rust
struct Meters(f64);
struct Feet(f64);

fn climb(m: Meters) -> f64 {
    m.0
}

fn main() {
    let h = Feet(300.0);
    println!("{}", climb(h));
}
```

### Options

- A) Every struct definition is its own nominal type, so identical
  field layouts do not make two tuple structs interchangeable
- B) Tuple structs cannot be passed by value to functions; they must be
  borrowed as `&Meters` when used as arguments
- C) The compiler compares field names structurally, and the unnamed
  field `0` of `Feet` does not match the one declared in `Meters`
- D) `f64` fields make a struct unsized, so the compiler cannot convert
  one wrapper into the other without a cast

### Answer

A

### Why

Rust typing is nominal: `Meters` and `Feet` are distinct types even
with identical contents, so a function taking `Meters` cannot take a
`Feet`. That is the point of the newtype pattern — unit mix-ups become
compile errors. Convert explicitly, e.g. `Meters(h.0 * 0.3048)`.

### Why not

- B) Tuple structs move into functions like any other value.
- C) Both fields are `.0`; names are not what is compared — the type
  identity is.
- D) `f64` is sized; both structs are 8 bytes, and no implicit
  conversion exists between user types anyway.

## rust-L1-04-structs-enums-match-q10

```yaml
id: rust-L1-04-structs-enums-match-q10
skill: rust
level: L1
lesson: rust-L1-04-structs-enums-match
format: mcq
difficulty: 2
tags: [match, arm-order, unreachable-patterns]
source: https://doc.rust-lang.org/book/ch06-02-match.html
last-verified: 2026-09-26
status: verified
```

### Stem

`let s = match 1 { _ => "any", 1 => "one" };` — what happens when this
is compiled and run?

### Options

- A) It fails to compile with an error, because a wildcard arm is only
  allowed as the final arm of any `match`
- B) It compiles with an `unreachable pattern` warning, and `s` is
  `"any"` because the first matching arm wins
- C) It compiles cleanly and `s` is `"one"`, because a literal pattern
  takes priority over a wildcard pattern
- D) It compiles cleanly and `s` is chosen at random between the two,
  since both arms match the value 1

### Answer

B

### Why

Arms are tested in order and the first matching one runs. `_` matches
everything, so `1 => "one"` can never be reached; rustc keeps the
program but emits `warning: unreachable pattern`. Put catch-alls last.

### Why not

- A) Misplaced catch-alls are a warning (`unreachable_patterns`), not
  an error.
- C) There is no specificity ranking as in CSS or some router tables;
  order alone decides.
- D) `match` is deterministic: top to bottom, first match.

## rust-L1-04-structs-enums-match-q11

```yaml
id: rust-L1-04-structs-enums-match-q11
skill: rust
level: L1
lesson: rust-L1-04-structs-enums-match
format: debug-snippet
difficulty: 1
tags: [debug-trait, derive, e0277]
source: https://doc.rust-lang.org/book/ch05-02-example-structs.html
last-verified: 2026-09-26
status: verified
```

### Stem

This fails with `` error[E0277]: `Rectangle` doesn't implement `Debug` ``.
What is the minimal fix?

### Code

```rust
struct Rectangle {
    width: u32,
    height: u32,
}

fn main() {
    let r = Rectangle { width: 3, height: 4 };
    println!("{r:?}");
}
```

### Options

- A) Replace `{r:?}` with `{r}`, which prints any struct by listing
  each of its fields using the default formatter
- B) Add `use std::fmt::Debug;` at the top, which brings debug printing
  into scope for every type in the file
- C) Make both fields `pub`, since `{:?}` can only print fields that
  are visible outside the struct's module
- D) Put `#[derive(Debug)]` on `Rectangle`, which opts the struct in to
  the `{:?}` formatter with a generated impl

### Answer

D

### Why

Structs get no `Debug` implementation by default — there are many
possible formats, so Rust makes you opt in. `#[derive(Debug)]` generates
one that prints the struct name and fields, exactly what rustc's help
line suggests.

### Why not

- A) `{}` needs `Display`, which is never derived; that fails with its
  own E0277.
- B) Importing the trait does not implement it for your type.
- C) Visibility is not the issue; the trait implementation is missing.

## rust-L1-04-structs-enums-match-q12

```yaml
id: rust-L1-04-structs-enums-match-q12
skill: rust
level: L1
lesson: rust-L1-04-structs-enums-match
format: predict-output
difficulty: 2
tags: [enums, discriminants, casts]
source: https://doc.rust-lang.org/reference/items/enumerations.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```rust
enum Color {
    Red,
    Green = 5,
    Blue,
}

fn main() {
    println!("{} {}", Color::Red as i32, Color::Blue as i32);
}
```

### Options

- A) `0 2`, because variants are numbered by position and an explicit
  value only affects its own variant
- B) `1 6`, because the implicit numbering of variants starts at 1 in
  the same way as a SQL identity column
- C) `0 6`, because unspecified discriminants start at 0 and continue
  from the previous variant's value plus 1
- D) `0 5`, because variants after an explicit value repeat that value
  until another explicit discriminant appears

### Answer

C

### Why

The Reference: an unspecified first discriminant is 0, and each
unspecified later one is the previous variant's plus 1. `Green = 5`
resets the count, so `Blue` is 6. Fieldless enums can be cast to
integers with `as`.

### Why not

- A) Position-based numbering ignores the rule that counting continues
  from the previous discriminant.
- B) Rust (like C) starts at 0, not 1.
- D) Discriminants must be unique; repeating 5 would be a compile error,
  not an implicit rule.
