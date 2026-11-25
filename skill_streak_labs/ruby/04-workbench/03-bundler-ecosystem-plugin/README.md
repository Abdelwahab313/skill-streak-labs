# A Bundler Ecosystem in Five Classes

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [starter/](starter/) · reference: [starter/reference.rb.txt](starter/reference.rb.txt)

_Workbench · dependency updates · 4 stages · 120 min_

## Map to dependabot-core

Checked against a clone of `dependabot/dependabot-core` on 2026-11-06.

| Lab class | Real file | Real base class (`common/lib/dependabot/`) | Methods the base asks for |
|---|---|---|---|
| `FileFetcher` | `bundler/lib/dependabot/bundler/file_fetcher.rb` | `file_fetchers/base.rb` | `fetch_files`, `ecosystem_versions`; `self.required_files_in?`, `self.required_files_message` |
| `FileParser` | `bundler/.../file_parser.rb` | `file_parsers/base.rb` | `parse`, `check_required_files` |
| `UpdateChecker` | `bundler/.../update_checker.rb` | `update_checkers/base.rb` | `latest_version`, `latest_resolvable_version`, `latest_resolvable_version_with_no_unlock`, `lowest_security_fix_version`, `updated_requirements`, ... |
| `FileUpdater` | `bundler/.../file_updater.rb` | `file_updaters/base.rb` | `updated_dependency_files`, `check_required_files` |
| `MetadataFinder` | `bundler/.../metadata_finder.rb` | `metadata_finders/base.rb` | `look_up_source` |
| `Ecosystems.register` | last line of each file, e.g. `Dependabot::FileFetchers.register("bundler", ...)` | one registry per kind | |

The real `Dependabot::Version < Gem::Version` and `Dependabot::Requirement < Gem::Requirement`. Bundler's `Version` subclass is empty; its `Requirement` only splits comma-joined strings and adds dep-string parsing helpers, and matching stays RubyGems' own. Most files in `common/lib` are `# typed: strong`, stricter than the `strict` used here.

## What real Bundler support does that this skips

- **Resolution.** The lab's "latest resolvable" only checks the gem's own requirement. The real checker runs Bundler itself through a native helper (`bundler/helpers/v2` or `v4`, called via `SharedHelpers.run_helper_subprocess`) to see whether the whole lockfile still resolves.
- **Transitive unlocks.** In the `constraints` fixture `rails (7.1.3)` pins `railties (= 7.1.3)`. Moving rails to 7.2.1 by text edit leaves a lockfile Bundler would reject. The real updater regenerates the lockfile with Bundler's own resolver through the native helper (`bundler/helpers/v2/lib/functions/lockfile_updater.rb`), and the checker's full-unlock path (`latest_version_resolvable_with_full_unlock?`, `updated_dependencies_after_full_unlock`) works out which other gems must move together.
- **Gemfile evaluation.** A Gemfile is Ruby: `eval_gemfile`, conditionals, `gemspec`, gems declared in a loop. The real parser hands it to Bundler through the helper (`bundler/helpers/v2/lib/functions/file_parser.rb`). Line parsing is a deliberate simplification.
- **Private sources, credentials, git checkouts, `.gemspec` files, `gems.rb`/`gems.locked`, Bundler version detection.**

## Stage notes

**Stage 1.** Two guard rails: the class method decides "is this a Bundler repo?" before anything is downloaded, and the instance raises with the full path so the job error says which directory was wrong. `filter_map` over the ordered names keeps the optional files optional.

**Stage 2.** Line parsing, three things to get right:
- A stack for blocks. `group ... do` pushes its groups, any other `do` pushes `[]`, `end` pops. The effective groups are `stack.flatten` plus inline `group:`.
- Constraints are the *leading* string arguments: match `, "x"` repeatedly from the start of the rest of the line, stop at the first non-string. A regex over the whole line also catches the strings inside `git:` and comments.
- Lockfile sections are known by a line with no indentation. Only 4-space lines are specs. `||=` keeps the first platform line, and `split("-", 2).first` drops the suffix.

**Stage 3.** Keep `candidates` in one method (yanked, pre-release, git), then the version methods are one-liners over it. `Gem::Requirement.new(*parts)` takes each comma part separately. For `bump` and `widen`, split the requirement into `[op, version]` pairs and transform each; keep the precision of the original (`~> 3.1` stays two segments).

**Stage 4.** Edit in place, never re-render: one regex per line with named groups for the lead, the constraint strings and the tail (options, comment, newline). The lockfile edit is keyed by section plus exact old version, so dependency lines of other gems and the `RUBY VERSION`/`BUNDLED WITH` blocks can't match. Byte-for-byte specs catch the usual slip of trimming a newline.

## Ruby idioms worth showing

`filter_map`, `each_line(chomp: true)`, named captures with `\k<q>` for "same quote as opened", `String#[regex, 1]`, `Data.define` for small value objects, `T::Struct#with` for copies (it can't take nested structs as new values, so build a new `Dependency` for those), `T.let` for instance variables in a `typed: strict` file, `T.must` when a regex group is known to exist.

## Interview follow-ups

- Why a registry instead of a `case` on the ecosystem name? New ecosystems are added without touching the core; the updater looks classes up by the job's `package_manager` (`FileFetchers.for_package_manager(job.package_manager)` in `updater/lib/dependabot/file_fetcher_command.rb`).
- Why separate "latest" from "latest resolvable"? A PR that doesn't resolve is a broken PR; most bug reports are a resolver disagreeing with the checker.
- `lockfile_only` vs `bump_versions` vs `widen`: apps usually want pins bumped, libraries want ranges widened so consumers aren't forced to upgrade.
- Security updates use `lowest_security_fix_version`, the smallest non-vulnerable version, not the latest: least change, least risk.
- How would you test the real thing? Fixture projects under `spec/fixtures/projects/`, registry responses recorded with VCR, run through `bin/test bundler`.

## Verification

- 2026-11-05, Ruby 3.4, RSpec 3.13, sorbet-runtime 0.6.
- Stubs as shipped: stage 1 6/6 failing, stage 2 11/11, stage 3 11/11, stage 4 10/10 (`NotImplementedError`, `UnknownEcosystem` for the registry).
- `reference.rb.txt` copied over `bundler.rb` in `/tmp/skill-streak-ruby/ruby-wb03`: 38 examples, 0 failures.
