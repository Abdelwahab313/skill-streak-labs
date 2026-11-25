# A Bundler Ecosystem in Five Classes

_Workbench · dependency updates · 4 stages · 120 min_

Practice brief written for the Ruby track. Answer notes live in [README.md](README.md). Don't open them until you finish.

## Overview

A dependency-update bot supports each package manager through the same five classes, registered by name:
a fetcher pulls the manifest and lockfile out of the repo, a parser turns them into dependencies, an update
checker asks the registry what newer versions exist, a file updater rewrites the files, and a metadata finder
locates the source repo for the PR description. Build the Bundler one, in plain Ruby.

- Implement `starter/bundler.rb`. Every public method already has its Sorbet `sig`; keep them. `sorbet-runtime`
  checks them on every call, so a wrong argument or return type raises `TypeError`.
- Provided, don't change: `dependency.rb` (`Dependency`, `DependencyFile`, `DeclaredRequirement` as `T::Struct`s,
  plus `DependencyFileNotFound` and `NoChangeError`), `registry.rb` (`Updater::Ecosystems.register(kind, name, klass)`
  and `.for(kind, name)`), `fakes.rb` (`FakeRepo`: absolute path → content; `FakeIndex`: published versions with
  yanked flags, and gem metadata), `testkit.rb`, `fixtures/` and the stage specs.
- Regex and line parsing are fine. Don't load Bundler's own parser.
- Use `Gem::Version` and `Gem::Requirement` for versions and constraints.
- Time box: stage 1 ~20 min, stage 2 ~35 min, stage 3 ~35 min, stage 4 ~30 min.

```ruby
Dependency(name:, version:, requirements: [DeclaredRequirement(file:, requirement:, groups:)], top_level:,
           source: nil, previous_version: nil, previous_requirements: nil)  # plus #git?, #production?
```

## Stage 1: FileFetcher

```ruby
FileFetcher.required_files_in?(filenames) -> T::Boolean
FileFetcher.required_files_message -> String
FileFetcher.new(repo:, directory: "/").fetch_files -> T::Array[DependencyFile]
```

- A Bundler project needs a `Gemfile`. `Gemfile.lock` and `.ruby-version` are fetched when present.
- Return them in the order `Gemfile`, `Gemfile.lock`, `.ruby-version`. Each file's `name` is relative; its `directory` is the one you fetched from.
- Missing `Gemfile` → `DependencyFileNotFound` whose `file_path` is the full path, e.g. `/backend/Gemfile`.

Hidden tests: 6.

<details><summary>Stage 2 (open after finishing stage 1)</summary>

## Stage 2: FileParser

```ruby
FileParser.new(dependency_files:)   # raises DependencyFileNotFound without a Gemfile
FileParser#parse -> T::Array[Dependency]   # sorted by name
```

From the `Gemfile`:
- `gem "name"` or `gem 'name'`, then zero or more string constraints (`"~> 7.1"`, `">= 1.1", "< 2.0"`), then options. Join several constraints with `", "`. No constraint → `nil`.
- Groups from `group :a, :b do ... end` blocks and from `group: :x` / `group: [:x, :y]` options. Other blocks (`platforms`, `source ... do`) must not break the nesting.
- `git: "url"` with an optional `branch:`, `ref:` or `tag:` → `source: { type: "git", url:, branch: }`.
- Ignore comments, `source`, `ruby`, `require:` and `platforms:`.

From `Gemfile.lock`:
- Spec lines in the `GEM`, `GIT` and `PATH` sections are indented 4 spaces: `    rails (7.1.3)`. Lines indented 6 are that gem's own dependencies; skip them. A platform suffix (`1.16.2-x86_64-linux`) is not part of the version, and a gem listed once per platform is still one dependency.
- `DEPENDENCIES` lists the top-level gems.

Every gem in the Gemfile is a top-level `Dependency` with one requirement from `"Gemfile"` and the locked version (`nil` without a lockfile). Every other locked gem is transitive: `top_level: false`, no requirements.

Hidden tests: 11.

</details>

<details><summary>Stage 3 (open after finishing stage 2)</summary>

## Stage 3: UpdateChecker

```ruby
UpdateChecker.new(dependency:, index:, versioning_strategy: :bump_versions)  # also :lockfile_only, :widen
#latest_version -> T.nilable(Gem::Version)
#latest_resolvable_version_with_no_unlock -> T.nilable(Gem::Version)
#up_to_date? / #can_update? -> T::Boolean
#updated_requirements(target = latest_version) -> T::Array[DeclaredRequirement]
```

- Candidates: the index's versions, minus yanked ones, minus pre-releases unless the current version is a pre-release. Git-sourced gems have no candidates.
- No-unlock: the highest candidate that also satisfies the Gemfile requirement.
- `up_to_date?` is true when there's nothing newer. `can_update?` is false for git gems.
- `updated_requirements` per strategy (requirement `nil` always stays `nil`; `file` and `groups` are kept):
  - `:lockfile_only`: unchanged.
  - `:bump_versions`: `~> 7.1.3` → `~> 7.2.1` and `~> 3.1` → `~> 4.0` (same precision); an exact pin `2.2.8` → `3.1.7`; an upper bound the target breaks moves to the next major, `< 2.0` → `< 3.0`; lower bounds stay.
  - `:widen`: unchanged if the target already satisfies the requirement; otherwise `~> 7.1.3` → `>= 7.1.3, < 8.0.0`, `2.2.8` → `>= 2.2.8, < 4.0.0`, `< 2.0` → `< 3.0`.
- Unknown strategy → `ArgumentError`.

Hidden tests: 11.

</details>

<details><summary>Stage 4 (open after finishing stage 3)</summary>

## Stage 4: FileUpdater, MetadataFinder and registration

```ruby
FileUpdater.new(dependencies:, dependency_files:)   # raises DependencyFileNotFound without a Gemfile
FileUpdater#updated_dependency_files -> T::Array[DependencyFile]   # only the files that changed
MetadataFinder.new(dependency:, index:).source_url -> T.nilable(String)
```

Each dependency passed in carries its new `version` and `requirements` and the old ones in `previous_version` and `previous_requirements`.

- Gemfile: when the requirement changed, rewrite that gem's constraint strings in place. Keep the quote style, constraint order, options and trailing comment. Every other byte stays the same.
- Lockfile: move the spec line from the previous version to the new one, keeping any platform suffix, on every platform line. Update the gem's `DEPENDENCIES` line when the requirement changed; an exact pin is written `= 2.2.9` there. Leave the 6-space lines of other gems alone.
- Nothing changed → `NoChangeError`.
- `source_url`: the repository root (`https://github.com/rails/rails`) from the git source, or from the gem's `source_code_uri`, then `homepage_uri`, but only on github.com, gitlab.com or bitbucket.org. Otherwise `nil`.
- Register all five classes under `"bundler"` for the kinds `:file_fetcher`, `:file_parser`, `:update_checker`, `:file_updater` and `:metadata_finder`. The last spec drives fetch → parse → check → update through the registry only.

Hidden tests: 10.

</details>

## How to run

From `skill_streak_labs/ruby/`:

```sh
bundle exec rspec 04-workbench/03-bundler-ecosystem-plugin/starter
bundle exec rspec 04-workbench/03-bundler-ecosystem-plugin/starter/stage2_spec.rb
```

A reference solution is in `starter/reference.rb.txt`. It's a spoiler, so read it only after you finish.
