# The PR That Reopens Every Night

_Incident Drill · dependency updates · 20 min_

## Incident report

- **Ticket:** INC-203, opened by support after three customers complained in one week.
- **Impact:** every repository with an open `rails` update gets its pull request closed and a new one opened each night. PR numbers climb by one a day, every watcher is notified twice a day, review comments on the old PR are lost, and CI runs the same diff again.
- **Frequency:** every repository where an update PR stays open more than a night. Consecutive PRs make the same change to the same gem versions.

## Evidence

Nightly job logs for one repository, three consecutive nights:

```
2026-11-03T02:10:04Z update.check dependency=rails from=7.0.8 to=7.1
2026-11-03T02:10:05Z pr.created number=118 from=7.0.8 to=7.1.0 sha=9c1e4f0a7b22
2026-11-04T02:10:11Z update.check dependency=rails from=7.0.8 to=7.1
2026-11-04T02:10:12Z pr.superseded closed=118 to=7.1
2026-11-04T02:10:12Z pr.created number=119 from=7.0.8 to=7.1.0 sha=4d88a01c3e57
2026-11-05T02:10:09Z update.check dependency=rails from=7.0.8 to=7.1
2026-11-05T02:10:09Z pr.superseded closed=119 to=7.1
2026-11-05T02:10:10Z pr.created number=120 from=7.0.8 to=7.1.0 sha=9c1e4f0a7b22
```

Note the `sha` on night three equals night one. The customer's `git diff pr-118..pr-119` changes no version: it only moves lines around inside the `specs:` block of `Gemfile.lock`.

## System context

- One job per repository per night: read the lockfile, ask the registry for the current version of every gem in it, rewrite the lockfile with the target bumped, and compare with the PR already open for that dependency.
- The registry exposes two endpoints: a specs feed (full `x.y.z` versions, fetched concurrently) and a versions index (a display version, `7.1` for `7.1.0`).
- A PR record stores the target version written into the lockfile and a short SHA-256 of the lockfile text.
- Decision table: no PR → `:create`; same target and same content → `:noop`; otherwise `:supersede` (close the old one, open a new one).
- Code: [`app/nightly.rb`](app/nightly.rb). Existing specs: [`app/app_spec.rb`](app/app_spec.rb) (all green).

## Your task (20 min)

1. Explain why a PR is superseded by an identical one. There are two independent causes; find both.
2. Write failing specs first, one per cause, plus one end-to-end night-two spec.
3. Fix both so an unchanged repository produces `:noop` on night two.
4. Say how you would stop the spam for the customers already affected, and how you would have caught this before release.

## How to run

From `skill_streak_labs/ruby/`:

```
bundle exec rspec 02-incident-drills/03-pr-reopens-every-night
```

Your repro goes in `app/zz_repro_spec.rb` (`bundle exec rake mine`).
