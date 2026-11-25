# Grouping Updates into Pull Requests

_Workbench · dependency updates · 4 stages · 90 min_

Practice brief for the Ruby track. Answer notes live in [README.md](README.md). Don't open them until you finish.

## Overview

A dependency-update bot has found the updates. Now it has to decide which pull requests to open, the way a `dependabot.yml` asks it to: which updates share a PR, which versions are too fresh to propose, and what to do with the PRs that are already open. The interviewer gives you one stage at a time.

- Implement `starter/grouper.rb`. `starter/testkit.rb` (the value types) and the specs are provided; don't change them.
- Versions are `Gem::Version`. Time is injected: `Planner.new(now: -> { Time })`. Don't call `Time.now` in your logic.
- Plain Ruby. Plans are `Data` objects, so compare them by value.
- Time box: stage 1 ~10 min, stage 2 ~30 min, stage 3 ~25 min, stage 4 ~25 min.

```ruby
Dependency      = Data.define(:name, :type, :current)          # type :production / :development
Candidate       = Data.define(:version, :released_at)
Update          = Data.define(:dependency, :to, :security)     # #name delegates to the dependency
PullRequestPlan = Data.define(:group, :updates, :action, :replaces)
OpenPr          = Data.define(:dependency_names, :targets, :group, :security)

Planner.new(groups: [], cooldown: nil, open_pull_requests_limit: nil, now: -> { Time.now })
```

## Stage 1: Update type

```ruby
Grouper::UpdateType.for(from, to) # => :major, :minor or :patch
```

- Compare the release parts (`Gem::Version#release`), with missing segments read as zero.
- A change in the 4th segment or beyond is `:patch`. `0.9.9 → 1.0.0` is `:major`.
- `to` must be newer than `from`, or `ArgumentError`.

Hidden tests: 6 tests.

<details><summary>Stage 2 (open after finishing stage 1)</summary>

## Stage 2: Groups

```ruby
planner.plan(updates) # => [PullRequestPlan]
```

A group is a hash:

```ruby
{ name: "lint", patterns: ["rubocop*"], exclude_patterns: ["rubocop-rails"],
  update_types: [:minor, :patch], dependency_type: :development }
```

- An update matches a group when its name matches any `patterns` (`*` glob; default `["*"]`), matches none of the `exclude_patterns`, its update type is in `update_types` (if given), and its dependency type equals `dependency_type` (if given).
- **The first matching group in config order wins.** An update is never in two PRs.
- Updates that match no group get one plan each, with `group: nil`.
- Output: one plan per non-empty group, in config order, with updates sorted by name; then the ungrouped plans, sorted by name. Every plan here has `action: :create`.
- `open_pull_requests_limit: nil` means no cap (Dependabot's real default is 5).

Hidden tests: 7 tests.

</details>

<details><summary>Stage 3 (open after finishing stage 2)</summary>

## Stage 3: Cooldown

```ruby
planner.select_target(dependency, candidates, security: false) # => Gem::Version or nil
```

A new release might be compromised or broken in its first days, so the user can ask the bot to wait:

```ruby
cooldown: { default_days: 3, semver_major_days: 30, semver_minor_days: 7, semver_patch_days: 0,
            include: ["rails*"], exclude: ["rails-html-sanitizer"] }
```

- Candidates must be newer than the current version. Pre-releases are skipped.
- A candidate is cooling down if it was released less than N days before `now`, where N is the `semver_<type>_days` for its update type, else `default_days`, else 0. A release exactly N days old is allowed.
- The cooldown applies to a dependency only if `include` is empty or missing or matches its name, and `exclude` doesn't match it.
- Skip the versions that are cooling down and return the highest one left, or `nil`.
- **`security: true` skips the cooldown entirely.** A user once found that a long cooldown was holding back their security updates.

Hidden tests: 7 tests.

</details>

<details><summary>Stage 4 (open after finishing stage 3)</summary>

## Stage 4: Security, open PRs and the limit

```ruby
planner.plan(updates, open_prs: [OpenPr]) # => [PullRequestPlan]
```

- **Security updates are never grouped.** Each one gets its own plan, and those plans come first, sorted by name. Then the group plans, then the ungrouped version plans, as in stage 2.
- **Open single-dependency PRs** (`group: nil`, containing the dependency): if the open PR's target for that dependency is at least the new target, the action is `:noop`; otherwise `:supersede` (close it, open the new one). Set `replaces:` to the open PR either way.
- **Open group PRs** with the same group name: `:refresh` in place, `replaces:` that PR.
- **Limit:** `open_pull_requests_limit` caps *new* version-update PRs. Capacity is the limit minus the open PRs that are not security PRs. Only `:create` plans for version updates take capacity, in output order; the ones past the cap are left out. Security plans are never capped. `:supersede`, `:refresh` and `:noop` reuse an existing slot.

Hidden tests: 7 tests.

</details>

## How to run

From `skill_streak_labs/ruby/`:

```sh
bundle exec rspec 04-workbench/02-update-grouper/starter
bundle exec rspec 04-workbench/02-update-grouper/starter/stage4_spec.rb
```

A reference solution is in `starter/reference.rb.txt`. It's a spoiler, so read it only after you finish.
