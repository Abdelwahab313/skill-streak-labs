# Type the Update Checker

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [starter/](starter/) · reference: [starter/reference.rb.txt](starter/reference.rb.txt)

_Workbench · Sorbet · 4 stages · 60 min_

## Why this item exists

`dependabot-core` is typed end to end: on 2026-11-05, `common/lib` had 90 files at `# typed: strong` and 21 at `strict`, none below; `bundler/lib` 15 and 27. The base classes use `abstract!` (`common/lib/dependabot/file_fetchers/base.rb:48`, `file_updaters/base.rb:15`) and `overridable`. Workbench 01 hands you the sigs to read; this item makes you write them, which is the gap an interviewer will probe if Sorbet is new to you.

## Cheat sheet: every construct the reference uses

| Construct | Where | What it says |
|---|---|---|
| `extend T::Sig` | each class | enables `sig` |
| `sig { params(name: String).returns(T::Array[Gem::Version]) }` | `Registry#versions` | argument and return types; runtime checks both |
| `.void` | constructors | return value is not meaningful |
| `T.nilable(Time)` | `released_at` | `Time` or `nil` |
| `T::Array[X]`, `T::Hash[K, V]` | throughout | generics; at runtime only the container class is checked, not the elements |
| `T.any(String, Gem::Requirement)` | `ignored_versions:` | a union |
| `T::Boolean` | predicates | `true` or `false`, not "truthy" |
| `T.anything` | `PackageData` alias | the top type: anything goes in, nothing can be called on it without narrowing. Not `T.untyped`, which switches checking off |
| `T.type_alias { ... }` | `PackageData`, `Versions` | a named type |
| `T.let(value, Type)` | `@ignored` | declares an instance variable's type where Sorbet can't infer it. Ivars assigned straight from a typed constructor parameter don't need it |
| `T.cast(x, Type)` | `versions_of`, `source_url` | a downcast, for values Sorbet sees as `T.anything`; sorbet-runtime checks it too, so bad registry data raises `TypeError` right there |
| `class Dependency < T::Struct` + `const :name, String` | `Dependency` | typed value object; `const` = no setter, `prop` = setter; `default:` makes it optional |
| `extend T::Helpers` + `abstract!` | `BaseChecker` | class can't be instantiated |
| `sig { abstract.returns(...) }` + empty body | `latest_version` | subclasses must implement; calling an unimplemented one raises `NotImplementedError` |
| `sig { override.returns(...) }` | `UpdateChecker#latest_version` | required when implementing an abstract or `overridable` method |
| `sig { returns(X) }` before `attr_reader` | `dependency`, `registry` | sigs apply to generated readers too |

Strictness levels, which only `srb tc` enforces: `# typed: false` (parse, report syntax and constant errors), `true` (type-check method bodies, untyped calls allowed), `strict` (every method needs a sig, every ivar a type, no implicit `T.untyped`), `strong` (no `T.untyped` even explicitly). Specs are usually `false`.

## Stage notes

- **Stage 1.** The `source_url` spec is the one that teaches something: sorbet-runtime wraps the method and checks the return value, so a registry that hands back `42` fails at the boundary instead of three calls later in a string interpolation. That's the argument for typing the edges of a system that parses other people's files.
- **Stage 2.** `T::Struct` replaces eight lines of `attr_reader` and `initialize` with three `const` lines and gets validation for free. Give the abstract methods an **empty** body (`def latest_version; end`): sorbet-runtime never runs the body of an `abstract` method (it raises `NotImplementedError` itself when a subclass forgets one), and `srb tc` rejects a non-empty one.
- **Stage 3.** `ignored_versions: T::Array[T.any(String, Gem::Requirement)]` is honest about what `Gem::Requirement.new` accepts. `now: Time` with a `Time.now` default is how you keep tests deterministic without a clock object. `return false if @cooldown_days.nil?` narrows `@cooldown_days` for the rest of the method, instance variable or not: `T.must` there is an error in `srb tc` ("`T.must` called on `Integer`, which is never `nil`", 7015). `T.must` is for a nilable you can't narrow by a check, such as the result of calling a method a second time, or `hash[key]` when you know the key exists.
- **Stage 4.** `T.untyped` is the escape hatch that makes a sig lie. The `grep` spec is crude, but it's the same rule `typed: strong` enforces statically.

## What `srb tc` would add that runtime checks can't

- Errors before any code runs, on paths no spec exercises.
- Flow typing: after `return if x.nil?`, `x` is non-nil for the rest of the method; calling a method on a nilable without a check is an error.
- Exhaustiveness: `T.absurd(x)` at the end of a `case` over a union or `T::Enum` fails when a new member is added.
- Dead-code and unreachable-branch warnings, unknown-method errors, wrong arity.
- Element types inside `T::Array[...]` and `T::Hash[...]` are checked statically; the runtime only checks the container.
- Third-party gems get types through RBI files generated by `tapioca` (dependabot-core ships `bin/tapioca` and a `sorbet/` directory).

## Interview follow-ups

- *Runtime checks cost something. Where do you turn them off?* `T::Configuration.default_checked_level = :never` or `.checked(:tests)` on hot sigs. Dependabot keeps them on; correctness of a PR beats microseconds.
- *When would you use `T::Struct` vs `Data.define`?* `Data` is stdlib, immutable, no deps; `T::Struct` validates types and integrates with `srb tc`. In a Sorbet codebase, `T::Struct`.
- *`T.must` or raise your own error?* `T.must` for "can't happen"; a domain error with a message for "the input was wrong".
- *How do you type a hash from JSON?* Don't carry it far. Parse it into a `T::Struct` at the boundary, which is what the fake registry here should really do instead of `T::Hash[Symbol, T.anything]`.
- *What's `overridable`?* Marks a concrete method that subclasses may override with `override.`; without it, overriding a sig'd method is an error. dependabot-core's `FileUpdaters::Base#updated_dependency_files` is one.

## Verification

- 2026-11-06, Ruby 3.4.10, RSpec 3.13, sorbet-runtime 0.6.12984.
- The reference (`starter/reference.rb.txt` copied over `checker.rb` in `/tmp/skill-streak-ruby/wb05/`) passes all 30 examples: stage 1 6/6, stage 2 9/9, stage 3 8/8, stage 4 7/7.
- On the untyped starter as shipped: stage 4 passes 7/7 by design; stages 1-3 fail 16 of their 23 examples (stage 1 5/6, stage 2 5/9, stage 3 6/8). The seven that pass untyped are the ones that are true of the behaviour regardless of types (nilable returns, required keywords, no setters, `NotImplementedError` from the base, mixed `ignored_versions`).
