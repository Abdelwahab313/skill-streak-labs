---
lesson: rust-L3-07-declarative-macros
title: Declarative macros (macro_rules!)
skill: rust
track: types-traits
level: L3
status: verified
version-pin: "Rust 1.98 (edition 2024)"
question-count: 12
updated: 2026-09-26
---

## rust-L3-07-declarative-macros-q01

```yaml
id: rust-L3-07-declarative-macros-q01
skill: rust
level: L3
lesson: rust-L3-07-declarative-macros
format: predict-output
difficulty: 3
tags: [repetition, recursion, macro-rules]
source: https://doc.rust-lang.org/reference/macros-by-example.html#repetitions
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```rust
macro_rules! max_of {
    ($x:expr) => { $x };
    ($x:expr, $($rest:expr),+) => {{
        let a = $x;
        let b = max_of!($($rest),+);
        if a > b { a } else { b }
    }};
}

fn main() {
    println!("{}", max_of!(3, 9, 4));
}
```

### Answer

`9`

### Why

The second rule peels off the first expression and recurses on the rest
with `$($rest),+`, until the single-expression rule ends the recursion.
The expansion is nested blocks comparing `3` with `max_of!(9, 4)`,
which is itself `9`.

### Verified-output

```text
9
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L3-07-declarative-macros-q02

```yaml
id: rust-L3-07-declarative-macros-q02
skill: rust
level: L3
lesson: rust-L3-07-declarative-macros
format: fill-blank
difficulty: 3
tags: [fragment-specifiers, ident]
source: https://doc.rust-lang.org/reference/macros-by-example.html#metavariables
last-verified: 2026-09-26
status: verified
```

### Stem

The macro generates a getter method whose name is passed in. Fill in
the fragment specifier.

### Code

```rust
struct Point {
    x: i32,
}

macro_rules! getter {
    ($name:____) => {
        impl Point {
            fn $name(&self) -> i32 {
                self.x
            }
        }
    };
}

getter!(get_x);

fn main() {
    println!("{}", Point { x: 5 }.get_x());
}
```

### Answer

`ident`

### Why

A function name must be an identifier token, and `ident` matches
"an IDENTIFIER_OR_KEYWORD except `_`". `expr` would match `get_x` too,
but an expression cannot be pasted where the grammar expects a name,
so the item would not parse. The program prints `5`.

### Verified-output

```text
5
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L3-07-declarative-macros-q03

```yaml
id: rust-L3-07-declarative-macros-q03
skill: rust
level: L3
lesson: rust-L3-07-declarative-macros
format: predict-output
difficulty: 4
tags: [hygiene, local-variables]
source: https://doc.rust-lang.org/reference/macros-by-example.html#hygiene
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

Both the caller and the macro body have a local named `x`. What does
this program print?

### Code

```rust
macro_rules! with_x {
    ($e:expr) => {{
        let x = 10;
        $e + x
    }};
}

fn main() {
    let x = 1;
    println!("{}", with_x!(x * 2));
}
```

### Answer

`12`

### Why

The Reference: macros have "mixed-site hygiene", so "local variables are
looked up at the macro definition site". The `x` in the caller's tokens
`x * 2` keeps meaning the caller's `x` (1), and the macro's own
`let x = 10` is a different binding: `1 * 2 + 10 = 12`. Textual
substitution would give `10 * 2 + 10 = 30`.

### Verified-output

```text
12
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L3-07-declarative-macros-q04

```yaml
id: rust-L3-07-declarative-macros-q04
skill: rust
level: L3
lesson: rust-L3-07-declarative-macros
format: debug-snippet
difficulty: 3
tags: [trailing-comma, repetition, optional-fragment]
source: https://doc.rust-lang.org/reference/macros-by-example.html#repetitions
last-verified: 2026-09-26
status: verified
```

### Stem

`sum!(1, 2, 3,)` fails with "unexpected end of macro invocation". Which
matcher accepts the trailing comma and still works without it?

### Code

```rust
macro_rules! sum {
    ($($x:expr),*) => { 0 $(+ $x)* };
}

fn main() {
    println!("{}", sum!(1, 2, 3,));
}
```

### Options

- A) `($($x:expr,)*)`, which moves the comma inside the repetition so
  that every expression is followed by its own comma token
- B) `($($x:expr),*,)`, which adds one literal comma after the
  repetition so the last separator is matched on its own
- C) `($($x:expr),* $(,)?)`, which adds an optional comma after the
  repetition that matches zero or one trailing comma token
- D) `($($x:tt),*)`, which matches raw token trees so that the extra
  comma is read as one more element and simply skipped

### Answer

C

### Why

`$(,)?` is an optional fragment: "`?` — indicates an optional fragment
with zero or one occurrence". After the separated repetition consumes
`1, 2, 3`, it matches the trailing `,` if present. `sum!(1, 2, 3,)`
and `sum!(1, 2, 3)` both print `6`.

### Why not

- A) Then the comma becomes mandatory after the last item, so
  `sum!(1, 2, 3)` stops matching.
- B) Same problem in reverse: the trailing comma is now required.
- D) `,` is the separator, so a trailing one still leaves the matcher
  expecting another token tree.

### Verified-output

```text
error: unexpected end of macro invocation
 --> rust-L3-07-declarative-macros-q04.rs:6:33
  |
1 | macro_rules! sum {
  | ---------------- when calling this macro
...
6 |     println!("{}", sum!(1, 2, 3,));
  |                                 ^ missing tokens in macro arguments
  |
note: while trying to match meta-variable `$x:expr`
 --> rust-L3-07-declarative-macros-q04.rs:2:8
  |
2 |     ($($x:expr),*) => { 0 $(+ $x)* };
  |        ^^^^^^^

error: aborting due to 1 previous error
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L3-07-declarative-macros-q05

```yaml
id: rust-L3-07-declarative-macros-q05
skill: rust
level: L3
lesson: rust-L3-07-declarative-macros
format: predict-output
difficulty: 3
tags: [expr-fragments, precedence]
source: https://doc.rust-lang.org/reference/macros-by-example.html#transcribing
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

What does this program print?

### Code

```rust
macro_rules! double {
    ($x:expr) => { $x * 2 };
}

fn main() {
    println!("{}", double!(1 + 2));
}
```

### Answer

`6`

### Why

"Metavariables are replaced with the syntax element that matched them":
`$x` is the already-parsed expression `1 + 2`, which behaves as one
node, like a parenthesized group. Unlike a C preprocessor macro, the
result is `(1 + 2) * 2`, not `1 + 2 * 2 = 5`.

### Verified-output

```text
6
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L3-07-declarative-macros-q06

```yaml
id: rust-L3-07-declarative-macros-q06
skill: rust
level: L3
lesson: rust-L3-07-declarative-macros
format: what-breaks
difficulty: 3
tags: [textual-scope, macro-order]
source: https://doc.rust-lang.org/reference/macros-by-example.html#textual-scope
last-verified: 2026-09-26
status: verified
```

### Stem

A tidy-up moves a `macro_rules!` definition to the bottom of the file.
What happens?

### Scenario

```rust
fn main() {
    println!("{}", square!(4));
}

macro_rules! square {
    ($x:expr) => { $x * $x };
}
```

### Options

- A) It fails: "cannot find macro `square` in this scope", because a
  `macro_rules!` macro is usable only after its definition
- B) It compiles and prints `16`, because items in a module are visible
  throughout the module regardless of where they are defined
- C) It compiles once the call is written as `self::square!(4)`, since
  a module-relative path finds macros defined later in the file
- D) It fails with E0425, because `square!(4)` is parsed as a call to a
  function named `square` that has not been declared

### Answer

A

### Why

`macro_rules!` macros use textual scope by default: "the macro enters
the scope after the definition". Unlike functions, order in the file
matters. rustc even notes "a macro with the same name exists, but it
appears later". Move the definition up, or add `#[macro_export]`, which
gives the macro path-based scope at the crate root; the unqualified
lookup then falls back to it.

### Why not

- B) That holds for items such as functions, not for textually scoped
  macros.
- C) A non-exported `macro_rules!` macro has no path-based scope, so
  `self::square!` fails to resolve as well.
- D) The `!` makes it a macro invocation; the error names a macro.

### Verified-output

```text
error: cannot find macro `square` in this scope
 --> rust-L3-07-declarative-macros-q06.rs:2:20
  |
2 |     println!("{}", square!(4));
  |                    ^^^^^^ consider moving the definition of `square` before this call
  |
note: a macro with the same name exists, but it appears later
 --> rust-L3-07-declarative-macros-q06.rs:5:14
  |
5 | macro_rules! square {
  |              ^^^^^^

warning: unused macro definition: `square`
 --> rust-L3-07-declarative-macros-q06.rs:5:14
  |
5 | macro_rules! square {
  |              ^^^^^^
  |
  = note: `#[warn(unused_macros)]` (part of `#[warn(unused)]`) on by default

error: aborting due to 1 previous error; 1 warning emitted
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L3-07-declarative-macros-q07

```yaml
id: rust-L3-07-declarative-macros-q07
skill: rust
level: L3
lesson: rust-L3-07-declarative-macros
format: mcq
difficulty: 4
tags: [dollar-crate, macro-export, paths]
source: https://doc.rust-lang.org/reference/macros-by-example.html#hygiene
last-verified: 2026-09-26
status: verified
```

### Stem

An exported macro in crate `metrics` expands to `inner::record($e)`.
Users in other crates get "failed to resolve: use of undeclared module
`inner`". What should the macro emit?

### Options

- A) `crate::inner::record($e)`, because `crate` inside a macro body
  always means the crate that defined the macro itself
- B) `self::inner::record($e)`, because `self` in an expanded path
  refers to the module where the macro was declared
- C) `::metrics::inner::record($e)`, because an absolute path with the
  crate's name always resolves in any downstream crate
- D) `$crate::inner::record($e)`, which resolves to the defining crate
  whatever name the user's crate imports it under

### Answer

D

### Why

The Reference: `$crate` "refers to the crate defining the macro, and
can be used at the start of the path to look up items or macros which
are not in scope at the invocation site". Paths in the transcriber are
otherwise resolved at the call site, where `inner` does not exist.

### Why not

- A) `crate` in expanded code resolves at the call site, meaning the
  user's crate.
- B) `self` likewise means the caller's current module.
- C) Breaks if the user renames the dependency in `Cargo.toml`, and
  inside `metrics` itself `::metrics` does not resolve.

## rust-L3-07-declarative-macros-q08

```yaml
id: rust-L3-07-declarative-macros-q08
skill: rust
level: L3
lesson: rust-L3-07-declarative-macros
format: predict-output
difficulty: 4
tags: [token-trees, recursion, counting]
source: https://doc.rust-lang.org/reference/macros-by-example.html#metavariables
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```rust
macro_rules! count {
    () => { 0usize };
    ($head:tt $($tail:tt)*) => { 1usize + count!($($tail)*) };
}

fn main() {
    println!("{}", count!(a b c d));
}
```

### Answer

`4`

### Why

Each `tt` matches one token tree, so the second rule strips one token
and recurses on the rest; the empty rule ends the recursion. The
expansion is `1 + 1 + 1 + 1 + 0`. Deep recursion like this hits the
default `recursion_limit` of 128 on long inputs.

### Verified-output

```text
4
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L3-07-declarative-macros-q09

```yaml
id: rust-L3-07-declarative-macros-q09
skill: rust
level: L3
lesson: rust-L3-07-declarative-macros
format: debug-snippet
difficulty: 4
tags: [follow-set, expr-fragments]
source: https://doc.rust-lang.org/reference/macros-by-example.html#follow-set-ambiguity-restrictions
last-verified: 2026-09-26
status: verified
```

### Stem

The macro definition itself is rejected: "`$a:expr` is followed by
`$b:expr`, which is not allowed for `expr` fragments". What is the fix?

### Code

```rust
macro_rules! pair {
    ($a:expr $b:expr) => { ($a, $b) };
}

fn main() {
    println!("{:?}", pair!(1 2));
}
```

### Options

- A) Change both fragments to `ident`, which rustc accepts in any
  position, and then convert the identifiers back into values
- B) Put a separator after the first fragment, such as `($a:expr,
  $b:expr)`, and call it as `pair!(1, 2)` at every call site
- C) Add `#[allow(macro_follow)]` above the macro, because the check is
  a lint that warns about style and can be switched off locally
- D) Wrap the matcher in square brackets instead of parentheses, since
  only parenthesized matchers restrict what may follow an `expr`

### Answer

B

### Why

The Reference: "`expr` and `stmt` may only be followed by one of: `=>`,
`,`, or `;`". The rule keeps macros stable as the expression grammar
grows: a future operator could make `1 2` parse differently. With a
comma the program prints `(1, 2)`.

### Why not

- A) `ident` would not accept `1`, and turning identifiers into values
  changes what the macro means.
- C) It is a hard error, not a lint; there is nothing to allow.
- D) The follow-set rule applies whatever delimiter the matcher uses.

### Verified-output

```text
error: `$a:expr` is followed by `$b:expr`, which is not allowed for `expr` fragments
 --> rust-L3-07-declarative-macros-q09.rs:2:14
  |
2 |     ($a:expr $b:expr) => { ($a, $b) };
  |              ^^^^^^^ not allowed after `expr` fragments
  |
  = note: allowed there are: `=>`, `,` or `;`

error: aborting due to 1 previous error
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L3-07-declarative-macros-q10

```yaml
id: rust-L3-07-declarative-macros-q10
skill: rust
level: L3
lesson: rust-L3-07-declarative-macros
format: predict-output
difficulty: 4
tags: [rule-order, first-match]
source: https://doc.rust-lang.org/reference/macros-by-example.html#transcribing
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

What does this program print?

### Code

```rust
macro_rules! kind {
    ($x:expr) => { "expr" };
    (0) => { "zero" };
}

fn main() {
    println!("{} {}", kind!(0), kind!(1 + 1));
}
```

### Answer

`expr expr`

### Why

The expander "tries each macro rule in turn. It transcribes the first
successful match". `0` is a valid expression, so the first rule always
wins and the literal rule is unreachable. Specific rules must come
before general ones.

### Verified-output

```text
expr expr
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L3-07-declarative-macros-q11

```yaml
id: rust-L3-07-declarative-macros-q11
skill: rust
level: L3
lesson: rust-L3-07-declarative-macros
format: mcq
difficulty: 3
tags: [proc-macros, derive, macro-choice]
source: https://doc.rust-lang.org/book/ch20-05-macros.html
last-verified: 2026-09-26
status: verified
```

### Stem

A team wants `#[derive(Builder)]` on any struct, generating a setter
per field from the struct definition. Which tool fits?

### Options

- A) A procedural derive macro in its own `proc-macro` crate, because
  only proc macros can be used with `#[derive]` on arbitrary types
- B) A `macro_rules!` macro invoked as `#[derive(Builder)]`, because any
  macro in scope can serve as a derive when it matches a struct
- C) A generic `impl<T> Builder for T` blanket impl, because it gives a
  setter per field on every struct in the crate automatically
- D) A build script that edits the struct's source file on disk before
  compilation, which is how `#[derive]` output is produced

### Answer

A

### Why

The Book lists "Custom `#[derive]` macros that specify code added with
the `derive` attribute used on structs and enums" as one kind of
procedural macro, and these must live in a crate with
`proc-macro = true`. `macro_rules!` can generate a builder only when
the struct is written *inside* the macro call.

### Why not

- B) Derive attributes resolve only to derive macros, which are
  procedural.
- C) A blanket impl cannot see a type's field names.
- D) Derives run inside the compiler on tokens; no source file is
  rewritten.

## rust-L3-07-declarative-macros-q12

```yaml
id: rust-L3-07-declarative-macros-q12
skill: rust
level: L3
lesson: rust-L3-07-declarative-macros
format: fill-blank
difficulty: 3
tags: [repetition-operators, one-or-more]
source: https://doc.rust-lang.org/reference/macros-by-example.html#repetitions
last-verified: 2026-09-26
status: verified
```

### Stem

`set!()` with no elements should be a compile error. Fill in the
repetition operator.

### Code

```rust
macro_rules! set {
    ($($x:expr),____ $(,)?) => {{
        let mut s = std::collections::BTreeSet::new();
        $(s.insert($x);)+
        s
    }};
}

fn main() {
    println!("{:?}", set!(3, 1, 3,));
}
```

### Answer

`+`

### Why

"`+` — indicates any number but at least one", so an empty call finds
no matching rule. `*` would accept `set!()` and build an empty set whose
element type cannot be inferred. The program prints `{1, 3}`: duplicates
collapse in the set.

### Verified-output

```text
{1, 3}
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)
