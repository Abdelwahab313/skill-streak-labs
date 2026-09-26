---
lesson: rust-L1-06-cargo-basics
title: Cargo, crates & tests
skill: rust
track: tooling-ecosystem
level: L1
status: verified
version-pin: "Rust 1.98 (edition 2024)"
question-count: 12
updated: 2026-09-26
---

## rust-L1-06-cargo-basics-q01

```yaml
id: rust-L1-06-cargo-basics-q01
skill: rust
level: L1
lesson: rust-L1-06-cargo-basics
format: command-recall
difficulty: 1
tags: [cargo-new, project-setup]
source: https://doc.rust-lang.org/book/ch01-03-hello-cargo.html
last-verified: 2026-09-26
status: verified
```

### Stem

Which command creates a new binary package called `hello` — with
`Cargo.toml`, `src/main.rs` and a fresh git repository?

### Answer

`cargo new hello` (accepted: `cargo new --bin hello`)

### Why

`cargo new` scaffolds a package: the manifest, a hello-world
`src/main.rs`, and a git repository with a `.gitignore` of `/target`
(unless you are already inside a repository). Binary is the default;
`--lib` creates `src/lib.rs` instead.

## rust-L1-06-cargo-basics-q02

```yaml
id: rust-L1-06-cargo-basics-q02
skill: rust
level: L1
lesson: rust-L1-06-cargo-basics
format: mcq
difficulty: 2
tags: [cargo-lock, reproducible-builds]
source: https://doc.rust-lang.org/cargo/guide/cargo-toml-vs-cargo-lock.html
last-verified: 2026-09-26
status: verified
```

### Stem

`Cargo.toml` says `regex = "1.5"`. What does `Cargo.lock` add on top of
that?

### Options

- A) The exact resolved version and source of every dependency, so each
  build uses the same versions until `cargo update`
- B) A hash of `Cargo.toml` used only to detect edits to the manifest,
  so Cargo knows when the package must be rebuilt from scratch
- C) A list of dependencies that are forbidden from updating, written
  by hand when a version must stay pinned
- D) The compiled artifacts of every dependency, cached so that later
  builds can skip compiling them again

### Answer

A

### Why

`Cargo.toml` describes dependencies broadly (a SemVer range, written by
you); `Cargo.lock` records the exact versions and sources Cargo
resolved, and is maintained by Cargo. Builds reuse it until
`cargo update` writes a new one — the Cargo guide's advice is "when in
doubt, check `Cargo.lock` into version control".

### Why not

- B) Change detection is done by fingerprints under `target/`, not the
  lockfile.
- C) The lockfile is not meant to be edited by hand; pinning is done in
  `Cargo.toml` (e.g. `"=1.5.4"`).
- D) Compiled artifacts live in `target/`; the lockfile is a small text
  file of versions and checksums.

## rust-L1-06-cargo-basics-q03

```yaml
id: rust-L1-06-cargo-basics-q03
skill: rust
level: L1
lesson: rust-L1-06-cargo-basics
format: cloze-config
difficulty: 1
tags: [cargo-toml, edition]
source: https://doc.rust-lang.org/cargo/reference/manifest.html
last-verified: 2026-09-26
status: verified
```

### Stem

This is the manifest `cargo new hello` generates with Cargo 1.98. Fill
the blank.

### Config

```toml
[package]
name = "hello"
version = "0.1.0"
edition = "____"

[dependencies]
```

### Answer

`2024`

### Why

`cargo new` fills in the latest stable edition, which for Cargo 1.98
is 2024 (the Cargo reference says so, and `cargo new` on cargo 1.98.1
writes `edition = "2024"`).
The `edition` key applies to every target in the package — binaries,
tests, examples.

## rust-L1-06-cargo-basics-q04

```yaml
id: rust-L1-06-cargo-basics-q04
skill: rust
level: L1
lesson: rust-L1-06-cargo-basics
format: mcq
difficulty: 2
tags: [semver, caret-requirements, dependencies]
source: https://doc.rust-lang.org/cargo/reference/specifying-dependencies.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A manifest declares `rand = "0.8.5"`. Which versions may Cargo resolve
it to?

### Options

- A) Exactly `0.8.5` and nothing else, because a bare version string in
  `Cargo.toml` pins the dependency precisely
- B) Any version `>=0.8.5, <1.0.0`, because the caret default only
  blocks changes to the major version number
- C) Any version `>=0.8.5` including `2.x`, because a bare version
  string sets a minimum and no upper bound
- D) Any version `>=0.8.5, <0.9.0`, because for `0.x` releases the minor
  number is treated as the breaking one

### Answer

D

### Why

A bare version is a caret requirement: `"0.8.5"` means `^0.8.5`. Versions
are compatible when their left-most non-zero component matches, so for
`0.8.5` that is the minor `8`: `>=0.8.5, <0.9.0`. For `1.2.3` it would be
`>=1.2.3, <2.0.0`.

### Why not

- A) Exact pins need `=0.8.5`; this is the npm-lockfile mental model.
- B) That is the rule for `>=1.0` versions; below 1.0 the minor number
  plays the major's role.
- C) An unbounded minimum is `>=0.8.5`, which must be written
  explicitly.

## rust-L1-06-cargo-basics-q05

```yaml
id: rust-L1-06-cargo-basics-q05
skill: rust
level: L1
lesson: rust-L1-06-cargo-basics
format: command-recall
difficulty: 1
tags: [cargo-test, test-filter]
source: https://doc.rust-lang.org/book/ch11-02-running-tests.html
last-verified: 2026-09-26
status: verified
```

### Stem

Your crate has 200 tests. Which command runs only the tests whose name
contains `parse`?

### Answer

`cargo test parse`

### Why

The first positional argument to `cargo test` is a name filter:
every test whose full path (module included, e.g. `tests::parse_empty`)
contains the substring runs, and the rest are reported as
`filtered out`.

## rust-L1-06-cargo-basics-q06

```yaml
id: rust-L1-06-cargo-basics-q06
skill: rust
level: L1
lesson: rust-L1-06-cargo-basics
format: predict-output
difficulty: 2
tags: [cargo-test, ignore, test-summary]
source: https://doc.rust-lang.org/book/ch11-02-running-tests.html
last-verified: 2026-09-26
status: verified
```

### Stem

`cargo test` on this library — what is the `test result:` line for the
unit tests?

### Code

```rust
pub fn add(left: u64, right: u64) -> u64 {
    left + right
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn it_works() {
        println!("debug: computing 2 + 2");
        assert_eq!(add(2, 2), 4);
    }

    #[test]
    #[ignore]
    fn slow_check() {
        assert_eq!(add(1, 1), 2);
    }
}
```

### Options

- A) `test result: ok. 2 passed; 0 failed; 0 ignored; 0 measured; 0
  filtered out`
- B) `test result: ok. 1 passed; 0 failed; 1 ignored; 0 measured; 0
  filtered out`
- C) `test result: ok. 1 passed; 0 failed; 0 ignored; 0 measured; 1
  filtered out`
- D) `test result: FAILED. 1 passed; 1 failed; 0 ignored; 0 measured; 0
  filtered out`

### Answer

B

### Why

`#[ignore]` keeps a test compiled but skips it in a normal run; it is
counted as `ignored` (run it with `cargo test -- --ignored`). The
`println!` in the passing test is captured, so it does not appear. A
real run on Cargo 1.98 prints the line in B followed by the elapsed
time.

### Why not

- A) Assumes `#[ignore]` is cosmetic; ignored tests do not run.
- C) `filtered out` counts tests excluded by a name filter, which this
  run does not have.
- D) Skipping is not failing; the run is `ok`.

## rust-L1-06-cargo-basics-q07

```yaml
id: rust-L1-06-cargo-basics-q07
skill: rust
level: L1
lesson: rust-L1-06-cargo-basics
format: fill-blank
difficulty: 1
tags: [test-attribute, unit-tests]
source: https://doc.rust-lang.org/book/ch11-01-writing-tests.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so `cargo test` runs this function as a test.

### Code

```rust
#[cfg(test)]
mod tests {
    #[____]
    fn two_plus_two() {
        assert_eq!(2 + 2, 4);
    }
}
```

### Answer

`test`

### Why

`#[test]` marks a function for the test harness: `cargo test` builds a
test-runner binary that calls each annotated function and reports
pass/fail. `#[cfg(test)]` on the module only controls compilation; it
does not make the functions inside tests.

## rust-L1-06-cargo-basics-q08

```yaml
id: rust-L1-06-cargo-basics-q08
skill: rust
level: L1
lesson: rust-L1-06-cargo-basics
format: debug-snippet
difficulty: 2
tags: [unit-tests, modules, e0425]
source: https://doc.rust-lang.org/book/ch11-01-writing-tests.html
last-verified: 2026-09-26
status: verified
```

### Stem

`cargo test` fails with ``error[E0425]: cannot find function `add` in
this scope``, pointing inside `it_works`. What is missing?

### Code

```rust
pub fn add(left: u64, right: u64) -> u64 {
    left + right
}

#[cfg(test)]
mod tests {
    #[test]
    fn it_works() {
        assert_eq!(add(2, 2), 4);
    }
}
```

### Options

- A) `add` must be marked `#[test]` as well, because the test harness
  compiles only functions carrying the attribute
- B) `add` must be declared inside `mod tests`, because a test can only
  call functions defined in its own module body
- C) A `use super::*;` line inside `mod tests`, because the test module
  is an inner module with its own scope
- D) A `pub` on `mod tests`, because private modules cannot see the
  items that are defined in their parent module

### Answer

C

### Why

`mod tests` is an ordinary inner module with normal scoping rules, so
names from the parent are not automatically visible. `use super::*;`
glob-imports the parent's items, which is why `cargo new --lib`
generates that line in its template test module.

### Why not

- A) `#[test]` marks test entry points; the code under test compiles
  normally.
- B) Tests commonly call parent-module code — that is their purpose —
  once it is imported.
- D) Child modules can already see private items of their ancestors;
  what is missing is a path or import, not visibility.

## rust-L1-06-cargo-basics-q09

```yaml
id: rust-L1-06-cargo-basics-q09
skill: rust
level: L1
lesson: rust-L1-06-cargo-basics
format: mcq
difficulty: 2
tags: [edition, cargo-toml, defaults]
source: https://doc.rust-lang.org/cargo/reference/manifest.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

An old hand-written `Cargo.toml` has no `edition` key at all. Which
edition does Cargo 1.98 compile the package with?

### Options

- A) 2024, because a missing key falls back to whatever edition is the
  newest one the installed toolchain supports
- B) 2015, because a missing key falls back to the original edition to
  keep old manifests building as they always did
- C) 2021, because a missing key falls back to the last edition that
  was released before the installed Cargo's own version
- D) None; Cargo 1.98 refuses to build a manifest without an explicit
  edition and asks you to add one first

### Answer

B

### Why

The Cargo reference: if `edition` is absent, the 2015 edition is
assumed for backwards compatibility. `cargo new` always writes the key
(2024 today), so only hand-written or very old manifests hit this
fallback — and then get 2015 semantics such as `async` being usable as
an identifier.

### Why not

- A) Defaulting to the newest edition would silently break old crates
  on every edition release — the thing editions exist to prevent.
- C) There is no "previous edition" rule; the fallback is fixed.
- D) A missing edition is accepted; the key is optional.

## rust-L1-06-cargo-basics-q10

```yaml
id: rust-L1-06-cargo-basics-q10
skill: rust
level: L1
lesson: rust-L1-06-cargo-basics
format: mcq
difficulty: 1
tags: [cargo-check, build]
source: https://doc.rust-lang.org/book/ch01-03-hello-cargo.html
last-verified: 2026-09-26
status: verified
```

### Stem

While iterating on a type error, why run `cargo check` instead of
`cargo build`?

### Options

- A) `cargo check` also runs the unit tests after compiling, so a
  single command covers both the type errors and regressions
- B) `cargo check` builds with optimizations turned on, so the reported
  errors match the ones seen in a release build
- C) `cargo check` formats the code and applies the compiler's fix-it
  suggestions, then reports whatever errors are left
- D) `cargo check` runs the compiler's analysis but skips producing an
  executable, so it finishes faster than `cargo build`

### Answer

D

### Why

`cargo check` type-checks and borrow-checks the package without
generating a binary, which skips code generation — usually much faster
than `cargo build`, and enough to see every compile error.

### Why not

- A) Tests run under `cargo test`; `check` executes nothing.
- B) Optimization levels belong to `--release`, and type errors do not
  depend on them.
- C) Formatting is `cargo fmt` and applying suggestions is `cargo fix`.

## rust-L1-06-cargo-basics-q11

```yaml
id: rust-L1-06-cargo-basics-q11
skill: rust
level: L1
lesson: rust-L1-06-cargo-basics
format: command-recall
difficulty: 1
tags: [cargo-add, dependencies]
source: https://doc.rust-lang.org/cargo/commands/cargo-add.html
last-verified: 2026-09-26
status: verified
```

### Stem

Which Cargo command adds the latest `regex` release to the
`[dependencies]` table of `Cargo.toml` without editing the file by
hand?

### Answer

`cargo add regex` (accepted: `cargo add regex@<version>` with an
explicit version)

### Why

`cargo add` edits the manifest for you, choosing the latest registry
release when no version is given and writing it as a caret requirement.
`--dev` puts the crate under `[dev-dependencies]` instead, so it is only
available to tests, examples and benches.

## rust-L1-06-cargo-basics-q12

```yaml
id: rust-L1-06-cargo-basics-q12
skill: rust
level: L1
lesson: rust-L1-06-cargo-basics
format: debug-snippet
difficulty: 2
tags: [cargo-test, output-capture]
source: https://doc.rust-lang.org/book/ch11-02-running-tests.html
last-verified: 2026-09-26
status: verified
```

### Stem

The test passes, but its `println!` line never appears in the
`cargo test` output. How do you see it?

### Code

```rust
#[test]
fn it_works() {
    println!("debug: computing 2 + 2");
    assert_eq!(2 + 2, 4);
}
```

### Options

- A) Run `cargo test -- --show-output`, which prints the captured
  stdout of passing tests after the results
- B) Replace `println!` with `dbg!`, because stdout is discarded in tests
  and only the debug macro reaches the terminal
- C) Run `cargo test --verbose`, which disables output capture for the
  test binary and streams output as it runs
- D) Make the test fail on purpose, since the harness prints output
  only for failing tests and has no other mode

### Answer

A

### Why

The test harness captures stdout of passing tests and shows it only for
failures. Flags after `--` go to the test binary, and `--show-output`
tells it to print captured output of successful tests too
(`--nocapture` streams it live instead).

### Why not

- B) `dbg!` writes to stderr, which the harness also captures; the macro
  choice is not the issue.
- C) `--verbose` goes to Cargo (it prints the rustc invocations) and
  does not change test capture.
- D) Failing tests do show output, but `--show-output` exists precisely
  to avoid that.
