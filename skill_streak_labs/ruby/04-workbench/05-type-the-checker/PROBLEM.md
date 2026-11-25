# Type the Update Checker

_Workbench · Sorbet · 4 stages · 60 min_

Practice brief for the Ruby track. Answer notes live in [README.md](README.md). Don't open them until you finish.

## Overview

`starter/checker.rb` is a small, working, untyped update checker: a `Dependency`, a fake `Registry`, an abstract-in-spirit `BaseChecker` and the `UpdateChecker` that picks the next version. The codebase you are joining types everything with Sorbet, so the interviewer hands you this file and says: type it, without changing what it does.

- Edit `starter/checker.rb` only. `starter/testkit.rb` and the specs are provided; don't change them.
- `sorbet-runtime` is already required. There is no `srb tc` here; the specs check the types **at runtime** (wrong-typed calls must raise `TypeError`, sigs must exist, structs must validate).
- The file is marked `# typed: strict` as the target. A real `srb tc` run would reject it until every method has a sig and every instance variable a type.
- **Stage 4 passes before you start.** It is the behaviour suite plus a check that you never reach for `T.untyped`. It has to stay green all the way through.
- Time box: stage 1 ~10 min, stage 2 ~15 min, stage 3 ~25 min, stage 4 is a re-run.

## Stage 1: Sigs on `Registry`

Every public method gets a `sig`. The specs check that:

- `Registry.new("not a hash")`, `versions(:rails)` and `released_at("rails", "7.1.0")` raise `TypeError`.
- `released_at` for an unknown version and `source_url` for a package without one return `nil` with no error.
- `source_url` for the `"broken"` package in the testkit, whose data holds `42`, raises `TypeError`: the return type is checked too, and the registry data is not yours to trust.

Hidden tests: 6 tests.

<details><summary>Stage 2 (open after finishing stage 1)</summary>

## Stage 2: `T::Struct` and the abstract base

- `Dependency` becomes a `T::Struct` with `const` fields: `name` (`String`), `version` (`Gem::Version`), `requirements` (`T::Array[String]`, default `[]`). Construction with a missing field raises `ArgumentError`; a wrong type raises `TypeError`; there are no setters.
- `BaseChecker` becomes abstract: `BaseChecker.new(...)` raises, `latest_version` and `latest_resolvable_version` are declared `abstract`, and a subclass that forgets one raises `NotImplementedError` when the method is called. `can_update?` stays concrete.
- The base constructor is typed: `registry: "rubygems"` raises `TypeError`.

Hidden tests: 9 tests.

</details>

<details><summary>Stage 3 (open after finishing stage 2)</summary>

## Stage 3: Sigs on `UpdateChecker`

- Every public method of `UpdateChecker` and `BaseChecker` has a sig, the attribute readers included.
- Constructor keywords are typed: `dependency`, `registry`, `ignored_versions` (strings **or** `Gem::Requirement` objects), `cooldown_days` (nilable integer), `now` (`Time`).
- `latest_version` and `latest_resolvable_version` are nilable and implement the abstract methods. `up_to_date?`, `ignored?` and `can_update?` return `T::Boolean`.
- The specs read the file and expect these constructs to appear: `T.let(`, `T.cast(`, `T.nilable(`, `T::Array[`, `T::Hash[`, `T.any(`, `T::Boolean`, `abstract!`, `abstract.`, `override.`. Each has a natural place; if you find yourself adding one just to pass, you have missed where it belongs.

Hidden tests: 8 tests.

</details>

<details><summary>Stage 4 (open after finishing stage 3)</summary>

## Stage 4: Behaviour unchanged

Re-run the whole folder. The behaviour specs (highest release, pre-releases skipped, ignore list, cooldown with an injected clock, resolvable version inside the requirements, exact requirements bumped, `can_update?` and `up_to_date?`) still pass, and `checker.rb` contains no `T.untyped`.

Hidden tests: 7 tests.

</details>

## How to run

From `skill_streak_labs/ruby/`:

```sh
bundle exec rspec 04-workbench/05-type-the-checker/starter
bundle exec rspec 04-workbench/05-type-the-checker/starter/stage1_spec.rb
```

A reference solution is in `starter/reference.rb.txt`. It's a spoiler, so read it only after you finish.
