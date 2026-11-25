# A Toy Resolver

_Workbench · dependency resolution · 4 stages · 110 min_

Practice brief for the Ruby track. Answer notes live in [README.md](README.md). Don't open them until you finish.

## Overview

Every dependency-update bot ends up asking a resolver the same question: given what the manifest wants and what the registry has, which exact versions go in the lockfile? Build a small one. The interviewer gives you one stage at a time: first the graph, then picking versions with backtracking, then explaining a conflict the way Bundler does, then the conservative update that only moves what must move.

- Implement `starter/resolver.rb`. `starter/testkit.rb` (the package index and two lockfiles) and the specs are provided; don't change them.
- The index is a plain hash: `name => version string => { dependency name => requirement string }`. Requirements are `Gem::Requirement` syntax (`= 7.1.0`, `~> 1.0`, `< 7`, `>= 4.5`).
- Versions are `Gem::Version`. Root requirements come as `{ name => requirement string }`, the Gemfile's view.
- Plain Ruby. Everything must be deterministic: sort by name wherever there is a tie.
- Time box: stage 1 ~20 min, stage 2 ~35 min, stage 3 ~25 min, stage 4 ~30 min.

```ruby
ToyResolver::Graph.new(index, chosen)        # chosen: { name => Gem::Version }
ToyResolver::Resolver.new(index)
ToyResolver::CircularDependency              # #path
ToyResolver::VersionConflict                 # #package, #requirements, #explanation
```

## Stage 1: The graph

```ruby
graph.dependencies_of(name)  # => [names], sorted
graph.topological_order      # => [names], dependencies before dependents
graph.cycles                 # => [[names...]], each path starts and ends on the same package
```

- `chosen` is a complete set: every dependency of a chosen version must itself be chosen, else `KeyError` naming the missing package.
- `topological_order`: when several packages are ready at once, the alphabetically first goes next. So the order for the rails 7.0.0 set is `thor, tzinfo, activesupport, railties, rails`.
- `cycles` returns each cycle as the path that closes it, e.g. `["cyclic-a", "cyclic-b", "cyclic-a"]`, found by walking packages in name order. `topological_order` raises `CircularDependency` with that path when there is one.

Hidden tests: 6 tests.

<details><summary>Stage 2 (open after finishing stage 1)</summary>

## Stage 2: Resolve

```ruby
resolver.resolve(roots) # => { name => Gem::Version }, sorted by name
```

- Choose, for every package that ends up required, the **highest** version that satisfies every requirement placed on it: the Gemfile's and every chosen dependent's.
- Try the highest candidate first and backtrack when a later package can't be satisfied. Which package to decide next: the alphabetically first one that has requirements but no version yet.
- Pre-release versions are skipped unless one of the requirements on that package names a pre-release (`Gem::Requirement#prerelease?`).
- Unknown package, no matching version, or no combination that works: raise `VersionConflict` (the message is stage 3's job; any message passes here).
- `resolve({})` is `{}`.

Hidden tests: 8 tests.

</details>

<details><summary>Stage 3 (open after finishing stage 2)</summary>

## Stage 3: Explain the conflict

Bundler's "Could not find compatible versions" message is what users actually read. Make yours as exact.

```ruby
error.package       # => "activesupport"
error.requirements  # => [["rails 7.1.0", "= 7.1.0"], ["sidekiq 6.0.0", "< 7"]]
error.explanation   # == error.message
```

Three shapes, tested character for character (two-space indent on the demand lines, no trailing newline):

```
Could not find compatible versions for activesupport:
  rails 7.1.0 requires activesupport = 7.1.0
  sidekiq 6.0.0 requires activesupport < 7
```
```
Could not find a version of thor matching >= 3
  Gemfile requires thor >= 3
```
```
Could not find package nokogiri
  Gemfile requires nokogiri >= 1.15
```

- A requirer is `Gemfile` for a root, or `"<name> <version>"` for a chosen package.
- The two lines of a conflict are a pair of requirements no published version satisfies together: the older demand first (the one recorded earlier), the newer one second. So a Gemfile line always comes before a transitive one on the same package.
- Report the **first dead end** the search hit, even if backtracking then tried other versions. With roots `rails ~> 7.1` and `sidekiq = 6.0.0`, that is `rails 7.2.0 requires activesupport = 7.2.0`.

Hidden tests: 6 tests.

</details>

<details><summary>Stage 4 (open after finishing stage 3)</summary>

## Stage 4: Conservative update

```ruby
resolver.resolve(roots, locked: { name => Gem::Version }, unlock: [names])
resolver.minimal_unlock(roots, locked:, target:)   # => { versions: {...}, unlocked: [names] }
ToyResolver::Resolver.diff(locked, resolved)      # => { name => [from, to] }
```

- A locked package that is not in `unlock` is **pinned**: if it is required, only its locked version is a candidate, as if `Gemfile.lock requires <name> = <version>` were one more demand, recorded just before the first other demand on that package. That is also how it shows up in an explanation: the `Gemfile.lock` line comes first. A pin that nothing requires any more is dropped, not forced in.
- Packages in `unlock`, and packages not in the lock at all, go highest-first as in stage 2.
- Consequence to notice: `unlock: ["rails"]` alone leaves rails at 7.0.0, because its pinned dependencies can't follow. That is the honest answer to "can this move without unlocking anything else?".
- `minimal_unlock`: find the smallest set of *other* locked packages that must also be unlocked for `target` to reach the version a full unlock would give it. Try sets in increasing size, each size in name order, and return the first that works, along with the resolution. Everything not in that set stays pinned.
- `diff`: sorted by name; `[from, nil]` for a dropped package, `[nil, to]` for a new one, unchanged packages omitted.

Hidden tests: 8 tests.

</details>

## How to run

From `skill_streak_labs/ruby/`:

```sh
bundle exec rspec 04-workbench/04-toy-resolver/starter
bundle exec rspec 04-workbench/04-toy-resolver/starter/stage3_spec.rb
```

A reference solution is in `starter/reference.rb.txt`. It's a spoiler, so read it only after you finish.
