# Versions, Requirements and the Latest Resolvable

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [starter/](starter/) · reference: [starter/reference.rb.txt](starter/reference.rb.txt)

_Workbench · dependency updates · 4 stages · 100 min_

## Why this item exists

This is the domain of `dependabot-core`. There, `Dependabot::Version < Gem::Version` and `Dependabot::Requirement < Gem::Requirement` (`common/lib/dependabot/version.rb:7`, `requirement.rb:7`, checked 2026-11-06). Bundler's `Version` subclass is empty, and its `Requirement` only splits comma-joined strings and adds parsing helpers; matching is RubyGems' own. npm and Python override parsing for their own syntax. The update-checker base (`common/lib/dependabot/update_checkers/base.rb`) declares the four methods you build in stage 4, plus the full-unlock pair. Building them by hand once makes the real code easy to read.

## Stage 1: Version

- Validate first with one anchored regex (`/\A\d+(?:[.-][0-9A-Za-z]+)*\z/`), then tokenise: `split(/[.-]/)`, then `scan(/\d+|[A-Za-z]+/)` so `rc1` becomes `"rc", 1`.
- `<=>` walks `max(size)` positions with `fetch(i, 0)`. This one rule gives you trailing-zero equality and puts a pre-release below its release: `"rc"` against the padded `0` is String vs Integer, and String sorts lower.
- Return `nil` for a non-`Version`. `Comparable#==` then returns `false`, and `<` raises `ArgumentError`, which is the contract callers expect.
- `release` is `take_while(Integer)`. `major`, `minor` and `patch` read from it with `fetch(i, 0)`.
- If a `Version` will be a hash key or go through `uniq`, define `eql?` and `hash` consistently with `<=>` (`1.0` and `1.0.0` must hash the same, so strip trailing zeros first). The reference does this.
- Sorbet: `Version.new(nil)` raises `TypeError` from the sig, before `initialize` runs, which is why that spec passes on the stub. Under `typed: strict`, instance variables need `T.let` when they're assigned. `T.cast` and `T.must` are the escape hatches; say when you use one and why.

## Stage 2: Requirement

- An operator table: `OPERATORS = { "=" => ->(v, r) { v == r }, ... }.freeze`. Parse each comma part with `/\A(~>|>=|<=|!=|=|>|<)?\s*(\S+)\z/`. Put the longest alternatives first, or `>=` reads as `>`.
- `~>` is `v >= r && v.release < bump(r)`. `bump` drops the last release segment (unless there is only one) and increments the new last one. That's RubyGems' own definition. Comparing the release part keeps `3.0.0.rc1` out of `~> 2.3`.
- `split(",", -1)` keeps the empty trailing part, so `">= 1.0,"` is rejected rather than silently accepted.
- A requirement doesn't decide pre-release policy. The update checker does (stage 4). Keeping those apart is the design point.

## Stage 3: npm ranges

- Normalise first: `gsub(/(>=|<=|>|<|=|\^|~)\s+/, '\1')`, then split on spaces. Handle `||` before anything else, and hyphen ranges before splitting on spaces.
- Desugar every form into plain comparators (`[op, Version]` pairs), then reuse stage 2's operator table. Only the parser is new.
- Caret: find the left-most non-zero part among the parts given. If `major != 0` or minor is missing, bump the major; else if `minor != 0` or patch is missing, bump the minor; else bump the patch.
- Pre-release rule: generated upper bounds (`<2.0.0`) have no pre-release, so `2.0.0-rc.1` fails the "same tuple with a pre-release" check even though it is numerically below `2.0.0`. That's the reason npm has the rule.
- Partial upper bounds in hyphen ranges become `<` the next minor or major, and full ones become `<=`.
- Real npm differs in places that stay out of scope here: `>1.2` means `>=1.3.0`, `-0` lower bounds, build metadata, loose mode.

## Stage 4: UpdateChecker

- Build it as a pipeline of small private predicates: `stable_enough`, then `reject(ignored?)`, then `select(resolvable?)`, then `max`. Each public method is one line, and the difference between them can be read off the code.
- `latest_resolvable_version` vs `..._with_no_unlock`: the second also checks the dependency's own requirement. In `dependabot-core` that's the difference between "widen the manifest" and "lockfile-only bump" (`versioning-strategy: increase` vs `lockfile-only`).
- Security uses `min`, not `max`. The smallest change that leaves every vulnerable range is the least risky PR. Ignore rules don't apply, because ignoring major updates should not mean staying vulnerable. Peers still apply: a fix that doesn't resolve is a broken PR, and the next step would be a full unlock.
- Ruby idioms to show: `select`/`reject`/`max`/`min` on `Comparable` objects, `none?` with a block, `fetch(:key, [])` over `[:key] || []`, endless methods for one-liners, `private` predicates ending in `?`.

## Interview follow-ups

- *Why does the update checker have both `latest_version` and `latest_resolvable_version`?* The registry's newest version may not install alongside the rest of the lockfile. A PR that doesn't resolve is a broken PR, and most of the tracker's bug reports are some form of "the resolver disagreed with us".
- *What if the latest isn't resolvable?* Try a full unlock: bump the blockers too (`latest_version_resolvable_with_full_unlock?` and `updated_dependencies_after_full_unlock` in the base class). Or fall back to the highest resolvable version.
- *How is resolution really done?* Not in Ruby. `dependabot-core` shells out to the package manager through native helpers: `SharedHelpers.run_helper_subprocess` writes `{function, args}` as JSON to the helper's stdin and reads JSON back (`common/lib/dependabot/shared_helpers.rb:169`).
- *Why not one Version class for every ecosystem?* Ordering rules differ: PEP 440 pre-, post- and dev-releases, npm pre-release matching, Maven qualifiers. Use one interface with a version class per ecosystem, registered by name (`Dependabot::Utils.register_version_class`).
- *What does `typed: strict` cost you here?* Every method needs a sig and every ivar a `T.let`. `dependabot-core` mostly goes further, to `typed: strong`. Comparing with TypeScript: `T.nilable(X)` is `X | null`, and `T.must` is the `!` operator.

## Verification

- 2026-11-05, Ruby 3.4.10, RSpec 3.13, sorbet-runtime 0.6.
- The reference (`starter/reference.rb.txt` copied over `versioning.rb` in `/tmp/skill-streak-ruby/01-version-requirement/`) passes all 42 examples, 4 stages.
- On the stubs as shipped: stage 1 has 11 of 12 failing, and stages 2, 3 and 4 have 10 of 10 failing, all with `NotImplementedError`. The one stage-1 pass is the `TypeError`-from-sig spec, which passes on the stub by design.
