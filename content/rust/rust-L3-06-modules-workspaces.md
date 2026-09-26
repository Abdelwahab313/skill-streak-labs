---
lesson: rust-L3-06-modules-workspaces
title: Modules, visibility & workspaces
skill: rust
track: tooling-ecosystem
level: L3
status: verified
version-pin: "Rust 1.98 (edition 2024)"
question-count: 12
updated: 2026-09-26
---

## rust-L3-06-modules-workspaces-q01

```yaml
id: rust-L3-06-modules-workspaces-q01
skill: rust
level: L3
lesson: rust-L3-06-modules-workspaces
format: mcq
difficulty: 3
tags: [visibility, pub-crate, pub-super]
source: https://doc.rust-lang.org/reference/visibility-and-privacy.html
last-verified: 2026-09-26
status: verified
```

### Stem

In `crate::storage::disk::io`, a helper `fn checksum()` must be
callable from anywhere under `crate::storage` but not from `crate::api`.
Which visibility says exactly that?

### Options

- A) `pub(super) fn checksum()`, which opens the helper to every module
  that sits above `io`, all the way up to the crate root
- B) `pub(crate) fn checksum()`, which limits the helper to modules
  under `storage`, the module where the helper's parent lives
- C) `pub fn checksum()` with `io` declared as a private module, which
  keeps the helper visible to all of `storage` and nothing else
- D) `pub(in crate::storage) fn checksum()`, which makes the helper
  visible within `crate::storage` and everything nested under it

### Answer

D

### Why

The Reference: "`pub(in path)` makes an item visible within the
provided path", where the path must be an ancestor module. The helper
is two levels below `storage`, so only a named path reaches exactly
that far, and it keeps meaning the same if `io` moves again.

### Why not

- A) `pub(super)` means "visible to the parent module" — here `disk`
  only, so the rest of `storage` is locked out.
- B) `pub(crate)` exposes it to the entire crate, `crate::api` included.
- C) A private `io` is visible only inside `disk`, so `pub` items in it
  are reachable from `disk` and below, not from the rest of `storage`.


## rust-L3-06-modules-workspaces-q02

```yaml
id: rust-L3-06-modules-workspaces-q02
skill: rust
level: L3
lesson: rust-L3-06-modules-workspaces
format: debug-snippet
difficulty: 3
tags: [privacy, e0603, sibling-modules]
source: https://doc.rust-lang.org/reference/visibility-and-privacy.html
last-verified: 2026-09-26
status: verified
```

### Stem

rustc reports E0603 "function `parse` is private". Which change fixes
it without making `parse` part of the crate's public API?

### Code

```rust
mod config {
    fn parse(s: &str) -> u32 {
        s.len() as u32
    }
}

mod server {
    pub fn start() -> u32 {
        crate::config::parse("port")
    }
}

fn main() {
    println!("{}", server::start());
}
```

### Options

- A) Mark it `pub(crate) fn parse`, so every module in this crate may
  call it while other crates still cannot reach it at all
- B) Move `mod server` inside `mod config`, because a private function
  becomes visible to every module that is declared after it
- C) Add `use crate::config::parse;` at the top of `server`, because
  importing a private item into scope grants access to that item
- D) Mark both `pub mod config` and `pub fn parse`, because a sibling
  module can call a function only if its whole path is fully `pub`

### Answer

A

### Why

A private item "may be accessed by the current module and its
descendants" only; `server` is a sibling of `config`, not a descendant.
`pub(crate)` widens it to the crate and no further. The program then
prints `4`.

### Why not

- B) Nesting `server` inside `config` would work, but because
  descendants may see private items — declaration order plays no part;
  and it restructures the crate for a helper.
- C) A `use` is subject to the same privacy check and fails with E0603.
- D) `config` is private to the crate root, and `server` is a
  descendant of the root, so `pub fn parse` alone would suffice; making
  `config` `pub` too puts `parse` in the public API.

### Verified-output

```text
error[E0603]: function `parse` is private
 --> rust-L3-06-modules-workspaces-q02.rs:9:24
  |
9 |         crate::config::parse("port")
  |                        ^^^^^ private function
  |
note: the function `parse` is defined here
 --> rust-L3-06-modules-workspaces-q02.rs:2:5
  |
2 |     fn parse(s: &str) -> u32 {
  |     ^^^^^^^^^^^^^^^^^^^^^^^^

error: aborting due to 1 previous error

For more information about this error, try `rustc --explain E0603`.
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L3-06-modules-workspaces-q03

```yaml
id: rust-L3-06-modules-workspaces-q03
skill: rust
level: L3
lesson: rust-L3-06-modules-workspaces
format: predict-output
difficulty: 3
tags: [privacy, descendants, super]
source: https://doc.rust-lang.org/reference/visibility-and-privacy.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

`secret` is private. What happens when this program is compiled and
run?

### Code

```rust
mod vault {
    fn secret() -> u8 {
        42
    }

    pub mod teller {
        pub fn read() -> u8 {
            super::secret()
        }
    }
}

fn main() {
    println!("{}", vault::teller::read());
}
```

### Answer

It compiles and prints `42`.

### Why

Privacy in Rust flows downward: a private item is visible in its own
module and every descendant. `teller` is a child of `vault`, so it may
call `super::secret()`, and `main` reaches it only through the public
`teller::read`. This is the usual way to keep helpers private while
child modules share them.

### Verified-output

```text
42
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L3-06-modules-workspaces-q04

```yaml
id: rust-L3-06-modules-workspaces-q04
skill: rust
level: L3
lesson: rust-L3-06-modules-workspaces
format: fill-blank
difficulty: 3
tags: [visibility, pub-super]
source: https://doc.rust-lang.org/reference/visibility-and-privacy.html
last-verified: 2026-09-26
status: verified
```

### Stem

`tokenize` should be callable from `parser` (the parent module) but
from nowhere else. Fill the blank.

### Code

```rust
mod parser {
    pub mod lexer {
        pub(____) fn tokenize(s: &str) -> Vec<&str> {
            s.split(' ').collect()
        }
    }

    pub fn parse(s: &str) -> usize {
        lexer::tokenize(s).len()
    }
}

fn main() {
    println!("{}", parser::parse("let x = 1"));
}
```

### Answer

`super`

### Why

"`pub(super)` makes an item visible to the parent module." The parent
of `lexer` is `parser`, so `parser::parse` may call it, while `main`
may not. The program prints `4`.

### Verified-output

```text
4
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L3-06-modules-workspaces-q05

```yaml
id: rust-L3-06-modules-workspaces-q05
skill: rust
level: L3
lesson: rust-L3-06-modules-workspaces
format: what-breaks
difficulty: 3
tags: [private-fields, e0451, constructors]
source: https://doc.rust-lang.org/reference/visibility-and-privacy.html
last-verified: 2026-09-26
status: verified
```

### Stem

`Config` gained a private `retries` field. What happens to the caller?

### Scenario

```rust
mod settings {
    pub struct Config {
        pub name: String,
        retries: u32,
    }

    impl Config {
        pub fn retries(&self) -> u32 {
            self.retries
        }
    }
}

fn main() {
    let c = settings::Config { name: "api".into(), retries: 3 };
    println!("{} {}", c.name, c.retries());
}
```

### Options

- A) It compiles and prints `api 3`, since a struct literal is allowed
  to set private fields when the struct itself is marked `pub`
- B) It compiles, but `retries` is silently reset to `0` because the
  caller is not allowed to write to a private field of `Config`
- C) E0451 on `retries`: a private field makes the struct literal
  unusable outside `settings`, so a constructor such as `new` is needed
- D) E0616 on `c.retries()`: a method that has the same name as a
  private field cannot be called from outside of the module either

### Answer

C

### Why

Building a struct with a literal requires every field to be visible at
that point, and `retries` is private to `settings`. One private field is
the usual way to force callers through `Config::new` and keep the right
to add fields later.

### Why not

- A) `pub` on the struct makes the *type* nameable; each field has its
  own visibility.
- B) Rust never silently defaults a field; it is a compile error.
- D) Methods and fields live in different namespaces; the `pub fn
  retries` is callable.

### Verified-output

```text
error[E0451]: field `retries` of struct `Config` is private
  --> rust-L3-06-modules-workspaces-q05.rs:15:52
   |
15 |     let c = settings::Config { name: "api".into(), retries: 3 };
   |                                                    ^^^^^^^ private field

error: aborting due to 1 previous error

For more information about this error, try `rustc --explain E0451`.
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L3-06-modules-workspaces-q06

```yaml
id: rust-L3-06-modules-workspaces-q06
skill: rust
level: L3
lesson: rust-L3-06-modules-workspaces
format: cloze-config
difficulty: 3
tags: [workspace-dependencies, cargo-toml, inheritance]
source: https://doc.rust-lang.org/cargo/reference/workspaces.html#the-dependencies-table
last-verified: 2026-09-26
status: verified
min-version: "Cargo 1.64"
```

### Stem

The workspace root pins `util = { path = "util" }` under
`[workspace.dependencies]`. Fill the member's manifest so it inherits
that entry and adds one feature.

### Config

```toml
# app1/Cargo.toml
[package]
name = "app1"
version = "0.1.0"
edition = "2024"

[dependencies]
util = { ____ = true, features = ["fast"] }
```

### Answer

`workspace`

### Why

`workspace = true` makes the member inherit the version, path and
features from `[workspace.dependencies]`, so the pin lives in one
place. Cargo's docs: "features declared in this table are additive with
the features from `[dependencies]`", so `fast` is added on top. The
short form `util.workspace = true` works when nothing is added.


## rust-L3-06-modules-workspaces-q07

```yaml
id: rust-L3-06-modules-workspaces-q07
skill: rust
level: L3
lesson: rust-L3-06-modules-workspaces
format: command-recall
difficulty: 2
tags: [cargo-test, workspace, package-selection]
source: https://doc.rust-lang.org/cargo/commands/cargo-test.html
last-verified: 2026-09-26
status: verified
```

### Stem

From the workspace root, which command runs the tests of the `util`
member only?

### Answer

`cargo test -p util` (also accepted: `cargo test --package util`)

### Why

`-p`/`--package` selects members by name; without it, a root command in
a workspace with a root package runs for that package, and in a virtual
workspace for all default members. `cargo test --workspace` runs every
member.


## rust-L3-06-modules-workspaces-q08

```yaml
id: rust-L3-06-modules-workspaces-q08
skill: rust
level: L3
lesson: rust-L3-06-modules-workspaces
format: mcq
difficulty: 3
tags: [workspaces, cargo-lock, target-dir]
source: https://doc.rust-lang.org/cargo/reference/workspaces.html
last-verified: 2026-09-26
status: verified
```

### Stem

A monorepo moves three crates into one Cargo workspace. After the
move, where do `Cargo.lock` and the build output live?

### Options

- A) One `Cargo.lock` per member, next to each member's own manifest,
  and one `target/` directory per member crate as well
- B) One `Cargo.lock` and one `target/` at the workspace root, shared
  by every member of the workspace for all builds
- C) One `Cargo.lock` at the root, but a separate `target/` in each
  member so that the builds of different members never collide
- D) No `Cargo.lock` at all for library members, and one `target/` at
  the root that the binary members alone write into

### Answer

B

### Why

Cargo's docs: "All packages share a common `Cargo.lock` file which
resides in the workspace root. All packages share a common output
directory, which defaults to a directory named `target` in the
workspace root." One lock file means one resolved version of each
dependency across the repo.

### Why not

- A) That is the layout of three separate packages, which a workspace
  replaces.
- C) The output directory is shared too, so common dependencies build
  once.
- D) Cargo writes the lock file for workspaces with only libraries as
  well.


## rust-L3-06-modules-workspaces-q09

```yaml
id: rust-L3-06-modules-workspaces-q09
skill: rust
level: L3
lesson: rust-L3-06-modules-workspaces
format: what-breaks
difficulty: 4
tags: [feature-unification, workspaces, cargo-features]
source: https://doc.rust-lang.org/cargo/reference/features.html#feature-unification
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

`util` has features `fast` and `json`; `app1` enables only `fast`, and
`app2` only `json`. Both binaries print which features `util` was
built with. What does `./target/debug/app1` print after a plain
`cargo build` at the workspace root?

### Scenario

```toml
# Cargo.toml (root)
[workspace]
members = ["util", "app1", "app2"]
resolver = "3"

[workspace.dependencies]
util = { path = "util" }

# app1/Cargo.toml
[dependencies]
util = { workspace = true, features = ["fast"] }

# app2/Cargo.toml
[dependencies]
util = { workspace = true, features = ["json"] }
```

### Options

- A) `fast=true json=false`, since each binary links its own copy of
  `util` built with only the features its manifest asked for
- B) `fast=false json=false`, since features set on a workspace-level
  dependency are ignored by Cargo when members add to them
- C) A build error, since two members that ask for different feature
  sets of one path dependency conflict with each other in Cargo
- D) `fast=true json=true`, since building members together unifies
  the features of `util` and compiles it once with both enabled

### Answer

D

### Why

"When a dependency is used by multiple packages, Cargo will use the
union of all features enabled on that dependency when building it."
Building the whole workspace selects both apps, so `util` is compiled
once with `fast` and `json`. `cargo run -p app1` alone prints
`fast=true json=false`. This is why features must be additive.

### Why not

- A) That is what `cargo build -p app1` does; a whole-workspace build
  unifies.
- B) Member features are added on top of the workspace entry.
- C) Differing feature sets are merged, not rejected.

### Verified-output

```text
$ cargo build -q && ./target/debug/app1
app1 sees fast=true json=true
$ cargo run -q -p app1
app1 sees fast=true json=false
```

cargo 1.98.1 (797e8a9bc 2026-08-05), docker rust:1.98.1, workspace with `resolver = "3"`


## rust-L3-06-modules-workspaces-q10

```yaml
id: rust-L3-06-modules-workspaces-q10
skill: rust
level: L3
lesson: rust-L3-06-modules-workspaces
format: what-breaks
difficulty: 3
tags: [use-paths, e0432, crate-root]
source: https://doc.rust-lang.org/reference/items/use-declarations.html
last-verified: 2026-09-26
status: verified
```

### Stem

A module moved from the crate root into `net`. What does rustc do with
the import?

### Scenario

```rust
mod util {
    pub fn parse(s: &str) -> usize {
        s.len()
    }
}

mod net {
    use util::parse;

    pub fn handle(s: &str) -> usize {
        parse(s)
    }
}

fn main() {
    println!("{}", net::handle("GET"));
}
```

### Options

- A) It compiles and prints `3`, because paths in `use` are always
  resolved from the crate root, whichever module holds them
- B) E0603, because `util` is a private module and so its items can
  only be imported by modules that are declared inside of it
- C) E0432 unresolved import: `util` is not in scope inside `net`, and
  the path must start with `crate::` or `super::` instead
- D) E0425, because `parse` is found but cannot be called by name
  without a full path at the point where it is being used

### Answer

C

### Why

Since the 2018 edition, a `use` path is resolved relative to the
current module (or names an external crate). Inside `net`, the name
`util` is neither, so the import fails; `use crate::util::parse;` or
`use super::util::parse;` fixes it. The program then prints `3`.

### Why not

- A) Crate-root-relative `use` paths were the 2015 edition rule.
- B) `util` is private to the crate root, and `net` is a descendant of
  the root, so privacy is not the problem.
- D) Resolution fails at the `use`; `parse` is never found.

### Verified-output

```text
error[E0432]: unresolved import `util`
 --> rust-L3-06-modules-workspaces-q10.rs:8:9
  |
8 |     use util::parse;
  |         ^^^^
  |
  = note: `use` statements changed in Rust 2018; read more at <https://doc.rust-lang.org/edition-guide/rust-2018/module-system/path-clarity.html>
help: a similar path exists
  |
8 |     use crate::util::parse;
  |         +++++++

error: aborting due to 1 previous error

For more information about this error, try `rustc --explain E0432`.
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L3-06-modules-workspaces-q11

```yaml
id: rust-L3-06-modules-workspaces-q11
skill: rust
level: L3
lesson: rust-L3-06-modules-workspaces
format: predict-output
difficulty: 4
tags: [glob-imports, shadowing, name-resolution]
source: https://doc.rust-lang.org/reference/items/use-declarations.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A glob import and a local function have the same name. What does this
program print?

### Code

```rust
mod helpers {
    pub fn name() -> &'static str {
        "glob"
    }
}

use helpers::*;

fn name() -> &'static str {
    "local"
}

fn main() {
    println!("{}", name());
}
```

### Answer

`local`

### Why

The Reference: "Items and named imports are allowed to shadow names from
glob imports in the same namespace." The local `fn name` wins without
an ambiguity error; a *named* import `use helpers::name;` next to the
local fn would instead be E0255.

### Verified-output

```text
local
```

rustc 1.98.1 (48a229cea 2026-09-01), `rustc --edition 2024`, docker rust:1.98.1 (aarch64-unknown-linux-gnu)

## rust-L3-06-modules-workspaces-q12

```yaml
id: rust-L3-06-modules-workspaces-q12
skill: rust
level: L3
lesson: rust-L3-06-modules-workspaces
format: mcq
difficulty: 3
tags: [module-files, file-layout]
source: https://doc.rust-lang.org/reference/items/modules.html#module-source-filenames
last-verified: 2026-09-26
status: verified
```

### Stem

`src/lib.rs` has `mod net;`, and `src/net.rs` has `mod tcp;`. Where
does rustc look for the contents of `crate::net::tcp`?

### Options

- A) `src/tcp.rs` next to `lib.rs`, because every outlined module is
  looked up in the directory of the crate root file `lib.rs`
- B) `src/net/tcp.rs` (or `src/net/tcp/mod.rs`), a directory named
  after the parent module holding a file named after the child
- C) `src/net.rs` itself, because a module declared in a non-`mod.rs`
  file must have its body written inline in that same file
- D) Any `tcp.rs` below `src/`, found by searching the tree, with an
  error only if two files named `tcp.rs` exist in the tree

### Answer

B

### Why

"Ancestor module path components are directories, and the module’s
contents are in a file with the name of the module plus the `.rs`
extension." So `crate::net::tcp` maps to `src/net/tcp.rs`, or
`src/net/tcp/mod.rs`; having both is an error. Since Rust 1.30 `net.rs`
and a `net/` directory can sit side by side.

### Why not

- A) Only children of the crate root live next to `lib.rs`.
- C) Non-`mod.rs` files may declare outlined children since 1.30.
- D) There is no search; the path mirrors the module path exactly.
