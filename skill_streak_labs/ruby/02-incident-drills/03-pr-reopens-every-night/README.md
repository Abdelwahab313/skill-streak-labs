# The PR That Reopens Every Night

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [app/](app/)

_Incident Drill · dependency updates · 20 min_

## Symptom
Every night the updater closes the open `rails` PR and opens another with the same diff. PR numbers climb, watchers get notified twice a day, review comments are lost.

## Likely root causes
1. **Non-deterministic lockfile rendering.** `LockfileUpdater#update` turns the registry's specs feed into a Hash with `to_h`, and `Lockfile.render` iterates that Hash. The feed is fetched concurrently, so insertion order is whatever order the requests completed in. Same input, different bytes, different `content_sha`, so the "same content" half of the `:noop` check fails on most nights. The log gives it away: night three's `sha` equals night one's. Smell: rendering from a Hash whose order you don't control; no `sort`.
2. **Version compared as strings.** `PullRequestDecider#decide` does `existing.to == candidate_to`. `existing.to` came from the lockfile (`"7.1.0"`), `candidate_to` from the versions index (`"7.1"`). Two spellings of one version never compare equal as strings, so the "same target" half fails every night even when the bytes match. Smell: `==` between two version strings that come from different sources.
3. **(Ruled out) registry actually changed.** The specs feed returned the same versions each night; `from=7.0.8 to=7.1` is constant in the log.
4. **(Ruled out) PR record lost.** `pr.superseded closed=118` shows the job found the old PR; it decided it was stale.

Either cause alone reproduces the incident. Fixing only one leaves the spam running on most nights, which is why the repro has one spec per cause and one for the whole night.

## How to reproduce and test it here
`app/solution_spec.rb.txt` → copy to `app/zz_repro_spec.rb`:
- `writes byte-identical lockfiles for identical input` runs the job five times with different `rng` seeds and expects one unique rendering. Shipped code: 5.
- `treats 7.1 and 7.1.0 as the same target` calls the decider with `to: "7.1.0"` on the PR and `candidate_to: "7.1"`, same sha, and expects `:noop`. Shipped code: `:supersede`.
- `leaves last night's PR alone on the second night` runs night one, feeds its PR into night two with another seed, and expects `:noop` with the same PR number.

## Fix
- Render the `specs:` block in a defined order: `specs.sort_by { |name, _| name }` before mapping to lines. Real Bundler sorts specs by name too, so this also matches what `bundle lock` would write.
- Compare versions as versions: `Gem::Version.new(existing.to) == Gem::Version.new(candidate_to)`. `Gem::Version` treats `7.1` and `7.1.0` as equal. Better still, store the full version on the PR and never put the display version into a comparison.
- Keep the content hash, but compute it over a canonical rendering. A content hash is only useful when the content is deterministic.

```ruby
body = specs.sort_by { |name, _| name }.map { |name, version| "    #{name} (#{version})" }

same_target = Gem::Version.new(existing.to) == Gem::Version.new(candidate_to)
return :noop if same_target && existing.content_sha == content_sha
```

## Debugging approach to narrate in the interview
1. Read the log, not the code first. `pr.superseded ... to=7.1` next to `pr.created ... to=7.1.0`: two spellings of the target on one line pair. That is cause 2.
2. The `sha` repeats on night three. Random-looking but recurring output means a finite set of orderings, not a real content change. That is cause 1.
3. Confirm with a diff of the two lockfile blobs: same lines, different order.
4. Write the determinism spec with seeded `Random` so the failure is reproducible on the first run, not the twentieth.

## Interview follow-ups
- Why do nightly jobs need to be idempotent? The job's outcome on unchanged input must be "nothing to do". Anything else is churn: notifications, CI minutes, lost review state, rate-limit budget.
- Content-addressed dedup: hash the canonical change (sorted dependency list with from/to versions), not the rendered file. dependabot-core's refresh operations compare the set of updated dependencies and versions with the job's `existing_pull_requests` (`updater/lib/dependabot/updater/operations/refresh_version_update_pull_request.rb`, `existing_pull_request`), and recreate only when that set changed.
- Why does `refresh` exist as a separate operation in dependabot-core? Creating and refreshing have different inputs: a refresh knows which PR it is checking and must decide between update-in-place (rebase), close-as-superseded and leave-alone. Mixing that into the create path is how this incident happens.
- How to repair production: stop the job for affected repositories, pick the newest open PR per dependency, close the rest with a comment linking to it, and re-run with the fix so the kept PR gets `:noop`. Add a metric: superseded PRs per night with identical content hash should be zero; alert when it is not.
- How would you have caught this before release? A property spec: for any seed, `run` twice gives equal bytes. And a fixture spec that feeds the display version into the decider.

## Verification
- Planted bugs: `Lockfile.render` iterates an insertion-ordered Hash built from a shuffled feed (`Registry#fetch_specs` shuffles with the injected `rng`); `PullRequestDecider#decide` compares `existing.to == candidate_to` as strings while the registry's `latest_display_version` returns `"7.1"`.
- `bundle exec rspec 02-incident-drills/03-pr-reopens-every-night/app/app_spec.rb`: 4 examples, 0 failures (2026-11-06, Ruby 3.4.10, RSpec 3.13).
- `app/solution_spec.rb.txt` copied to `app/zz_repro_spec.rb`: 3 examples, 3 failures on the shipped code ("got 5 different renderings"; `expected: :noop got: :supersede` twice).
- Both fixes applied in a copy under `/tmp/skill-streak-ruby/`: 7 examples, 0 failures.
- repro verified failing: yes
