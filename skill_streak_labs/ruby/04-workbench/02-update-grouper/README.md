# Grouping Updates into Pull Requests

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [starter/](starter/) · reference: [starter/reference.rb.txt](starter/reference.rb.txt)

_Workbench · dependency updates · 4 stages · 90 min_

## Why this item exists

Grouping, cooldown, the PR limit and superseding are what `dependabot.yml` users configure: `groups`, `cooldown`, `open-pull-requests-limit`. In `dependabot-core` they live in the updater. Its operations include `update_all_versions`, `group_update_all_versions`, `create_security_update_pull_request`, `create_group_update_pull_request` and three `refresh_*` operations (`updater/operations/`, checked 2026-11-05). The updater is internal to GitHub and doesn't take outside contributions (`updater/README.md`), so this lab is where you practise the logic.

## Stage 1: Update type

- `raise ArgumentError unless to > from` first, then compare `release.segments` with `fetch(i, 0)` at index 0, then index 1, and anything else is `:patch`.
- `Gem::Version#release` drops the pre-release, so `2.0.0.rc1` from `1.2.3` is `:major`.

## Stage 2: Groups

- `version.group_by { |u| @groups.find { |g| matches?(g, u) }&.fetch(:name) }`. The `nil` key holds the ungrouped updates. `find` gives "first match in config order wins" for free.
- Build the output from `@groups.filter_map`, not from the hash. That keeps config order and drops empty groups in one pass.
- `matches?` is four conditions joined with `&&`, each with a default: `fetch(:patterns, ["*"])` and `fetch(:exclude_patterns, [])`, with `nil` meaning "any" for `update_types` and `dependency_type`.
- `File.fnmatch?` does `*` globbing without a regex. Without `File::FNM_PATHNAME`, `*` also matches `/`, so `@types/*` works on npm scoped names.

## Stage 3: Cooldown

- Filter, reject, then `max`: newer and not a pre-release, `reject(cooling_down?)` unless `security`, then `map(&:version).max`.
- `days = @cooldown[:"semver_#{type}_days"] || @cooldown[:default_days] || 0`. Cooling down means `released_at > now - days * DAY`. Strict `>` makes a release exactly N days old allowed.
- Injecting `now:` as a lambda keeps the specs free of sleeps and freezing. Say why in the interview: deterministic tests, and time is a dependency like any other.
- Security bypasses cooldown. That's the real `dependabot-core` issue #15407 (open on 2026-11-05): a longer `BUNDLE_COOLDOWN` blocked security updates. A cooldown protects against fresh, possibly compromised releases. A known vulnerability is the bigger, concrete risk.

## Stage 4: Security, open PRs, limit

- `updates.partition(&:security)` first. Security plans go out ungrouped and uncapped.
- An open single-dependency PR gets `:noop` when `targets[name] >= to`, otherwise `:supersede`. An open group PR gets `:refresh`. Always carry `replaces:`, so the caller knows which PR to close or rebase.
- Limit: `capacity = limit - open_prs.count { !security }`, then walk the plans in output order and drop `:create` plans once capacity goes negative. Supersede, refresh and noop don't touch capacity: closing one PR and opening one is a net zero.
- Ruby idioms: `partition`, `group_by`, `filter_map`, `sort_by(&:name)`, `Data` value objects compared with `eq`, endless methods for small helpers, a `case`-like `if ... then ... elsif` expression assigned to `action`.

## Interview follow-ups

- *Why first-match-wins and not "all groups that match"?* One dependency in two PRs means two branches rewriting the same lockfile lines, and the second PR conflicts as soon as the first merges.
- *Why are security updates outside groups and the limit?* A user's noise controls shouldn't delay a fix for a known vulnerability. Real Dependabot can group security updates if the group asks for them (`applies-to: security-updates`). That's opt-in.
- *How does a group PR stay fresh?* Refresh in place: rebase or recreate the branch with the new set. The updater has `refresh_*` operations for exactly this.
- *Where would this break at scale?* Many repos share one registry, so cache registry metadata. A monorepo with many directories needs per-directory config. And what if a refresh happens while a user is editing the PR? Don't force-push over commits that aren't the bot's.
- *What would you test first in the real codebase?* The config parsing edge cases (globs, defaults), and that a security update always gets through regardless of groups, cooldown and limit.

## Verification

- 2026-11-05, Ruby 3.4.10, RSpec 3.13.
- The reference (`starter/reference.rb.txt` copied over `grouper.rb` in `/tmp/skill-streak-ruby/02-update-grouper/`) passes all 27 examples across 4 stages.
- On the stubs as shipped, all 27 fail with `NotImplementedError`: stage 1 6/6, stage 2 7/7, stage 3 7/7, stage 4 7/7.
