# SkillStreak Labs tracker (Ruby)

A Ruby track for the Akvelon / Dependabot interview: fourteen items, not a mirror of the 98 in
[`../go/`](../go/) and [`../node/`](../node/). Numbering restarts per section. Two domains:
dependency updating (how `dependabot-core` thinks) and background-job failure modes from a
Rails platform (retries, locks, stale counters).

Mark a cell `x` when done; `~` partial. "Explained" = said the answer out loud in 5 minutes
without notes.

Practice from `PROBLEM.md` with a timer, then compare with `README.md` (answer notes).
Plain Ruby >= 3.3 + RSpec, no Rails. Setup once: `bundle install`. Run from this folder:

- `bundle exec rake test`: author specs in Review Room `pr/` and Incident Drills `app/`; green as shipped.
- `bundle exec rake mine`: your `pr/review_spec.rb` and `app/zz_repro_spec.rb`; fail until fixed.
- `bundle exec rake build`: Workbench stages; fail with `NotImplementedError` until built.
- One item: `bundle exec rspec 04-workbench/01-*/starter/stage1_spec.rb`, or a whole folder.

Interview order (most Dependabot-relevant first): Playbook 02 (read once), Workbench 03 (the
five-class plugin shape), Workbench 04 (resolution), Workbench 01 (versions and requirements),
Workbench 05 (Sorbet from scratch), Review Room 03 (native helpers), Review Room 04 (opening
the PR), Review Room 01 (real dependabot-core issues), Incident Drill 03 (PR churn), Workbench
02 (groups and cooldown), Playbook 01 the evening before, then the job-failure items as story
material.

## Review Room (4)

| # | Title | Read | Issues listed | Specs written | Explained |
|---|---|---|---|---|---|
| 01 | [Bitbucket client: PR author lookup and commit-style prefix](01-review-room/01-bitbucket-pr-client/PROBLEM.md) |  |  |  |  |
| 02 | [Retry failed bulk-write jobs](01-review-room/02-failed-job-retries/PROBLEM.md) |  |  |  |  |
| 03 | [Shell out to the npm helper](01-review-room/03-native-helper-subprocess/PROBLEM.md) |  |  |  |  |
| 04 | [Open the pull request](01-review-room/04-open-the-pull-request/PROBLEM.md) |  |  |  |  |

## Incident Drills (3)

| # | Title | Read | Repro spec | Fixed + green | Explained |
|---|---|---|---|---|---|
| 01 | [Credits Passed, Jobs Paused](02-incident-drills/01-credit-check-stale-count/PROBLEM.md) |  |  |  |  |
| 02 | [Done, But Nothing Was Written](02-incident-drills/02-lock-timeout-reported-success/PROBLEM.md) |  |  |  |  |
| 03 | [The PR That Reopens Every Night](02-incident-drills/03-pr-reopens-every-night/PROBLEM.md) |  |  |  |  |

## Workbench (5)

| # | Title | Read | Stage 1-2 | Stage 3-4 | Explained |
|---|---|---|---|---|---|
| 01 | [Versions, Requirements and the Latest Resolvable](04-workbench/01-version-requirement/PROBLEM.md) |  |  |  |  |
| 02 | [Grouping Updates into Pull Requests](04-workbench/02-update-grouper/PROBLEM.md) |  |  |  |  |
| 03 | [A Bundler Ecosystem in Five Classes](04-workbench/03-bundler-ecosystem-plugin/PROBLEM.md) |  |  |  |  |
| 04 | [A Toy Resolver](04-workbench/04-toy-resolver/PROBLEM.md) |  |  |  |  |
| 05 | [Type the Update Checker](04-workbench/05-type-the-checker/PROBLEM.md) |  |  |  |  |

## Playbooks (2)

| # | Title | Read | Checklist done |
|---|---|---|---|
| 01 | [Ruby Refresher for a Ruby Interview](06-playbooks/01-ruby-refresher/README.md) |  |  |
| 02 | [dependabot-core Question Bank](06-playbooks/02-dependabot-core-question-bank/README.md) |  |  |
