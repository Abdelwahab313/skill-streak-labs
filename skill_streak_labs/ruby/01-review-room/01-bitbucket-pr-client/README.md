# Bitbucket client: PR author lookup and commit-style prefix

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [pr/](pr/)

_Review Room · dependency updates · 15 min · 6 issues_

## Scenario
A Dependabot-style updater gains two Bitbucket features: assign the PR to the token's owner,
and copy the repo's commit style into the PR title. Each planted issue is modelled on a real
`dependabot/dependabot-core` issue, open or seen on 2026-11-05.

## Issues planted in `pr/`
1. **`current_user` rescues 401 only** (dependabot-core #15696). Workspace and repository
   access tokens have no user, so `/2.0/user` answers `403`. `get` raises `Forbidden`,
   `current_user` lets it out, and PR creation fails for every customer on an access token.
   The PR description promises "returns nil", but only for one of the two rejection codes.
2. **The whole history is paginated on every PR** (#15695). `commits(repo)` follows `next`
   until the end. A 200,000-commit monorepo is thousands of sequential API calls per PR,
   on a shared worker, to decide one word. Style is decided by recent commits: cap it
   (`limit: 100`, stop following `next` once you have enough).
3. **Wrong bot email** (the #6968 pattern: the prefixer checked a retired support address).
   The bot commits as `41898282+depbot[bot]@users.noreply.example.com`, the filter compares
   against `support@depbot.example.com`, so nothing is filtered. Once a few bot PRs are
   merged, the bot's own `build(deps):` commits outvote the humans and it copies itself.
   Take the address from the one place the committer identity is configured.
4. **`||=` memoises a falsy value.** `@conventional_prefix ||= detect…` stores `nil` for any
   repo that doesn't use conventional commits (most repos), so every call detects again.
   `human_commit_messages` isn't memoised at all and `capitalize?` fetches again. Three
   calls per PR (title, commit, branch) = 6 full history fetches; multiply by issue 2. Use
   `return @x if defined?(@x)` for values that can be `nil`/`false`, and memoise the fetch.
5. **Token in the exception message.** `RequestFailed` includes `(token …)`. Job errors go to
   an error tracker that support staff and customers can read: a credential leak on any
   5xx. Never interpolate secrets into messages; log a token fingerprint if you must.
6. **`rescue => e` swallows everything.** It catches `NoMethodError`, `KeyError`, `TypeError`:
   real bugs ship as "the title says Bump" and nobody hears about them. `e` is unused, and
   nothing is logged. Rescue the client's own error family (`Clients::Bitbucket::Error`,
   which also needs adding as a base class) and log it.

## How to test it here
Copy `pr/review_spec.rb.txt` to `pr/review_spec.rb` and run
`bundle exec rspec 01-review-room/01-bitbucket-pr-client/pr/review_spec.rb` from
`skill_streak_labs/ruby/`. Each example fails on the PR as submitted:

- `1. current_user is nil for a workspace access token (403)`: `/2.0/user` answers 403;
  expect `nil` (the PR raises `Forbidden`).
- `2. one prefix decision reads only recent history`: 15,000 conventional commits, 30 per
  page; expect ≤ 5 page requests (the PR makes 500).
- `3. the bot's own commits don't decide the repo's style`: 6 bot `build(deps):` commits from
  the real bot address + 4 plain human commits; expect `Bump ` (the PR says `build(deps): `).
- `4. calling the prefixer three times fetches history once`: plain repo, 3 calls; expect 1
  page request (the PR makes 6).
- `5. the access token never appears in an error message`: commits endpoint answers 502;
  `RequestFailed#message` must not contain the token.
- `6. a programming error is raised`: a client whose `commits` raises `NoMethodError`; expect
  it to propagate (the PR returns `Bump `).

## What a good fix looks like
- `class Error < StandardError` as the base for `Unauthorized`, `Forbidden`, `NotFound`,
  `RequestFailed`; `current_user` rescues `Unauthorized, Forbidden`.
- `commits(repo, limit: nil)` stops following `next` once `limit` commits are collected;
  the prefixer asks for `RECENT_COMMITS = 100`.
- The bot email comes from the one config that sets the committer identity, not a literal.
- `defined?`-based memoisation for the prefix, `@human_commit_messages ||=` for the array
  (an empty array is truthy, so `||=` is fine there).
- Error messages carry URL and status only.
- `rescue Clients::Bitbucket::Error => e`, log it, return the default.

## Review comment drafts
- **blocker**: `current_user` only treats 401 as "no user"; access tokens get 403 and every
  PR for those customers fails. Rescue `Forbidden` too, and add a spec for it.
- **blocker**: the token is interpolated into `RequestFailed`'s message, which ends up in
  the error tracker. Remove it.
- **major**: `commits` walks the full history on every PR; for a 200k-commit repo that's
  thousands of calls per update. Cap it at the last 100 commits.
- **major**: `BOT_EMAIL` is the retired support address; the bot's real commits aren't
  filtered, so it ends up copying its own style.
- **major**: `@conventional_prefix ||=` re-runs for every non-conventional repo, and the
  message fetch isn't memoised: 6 history walks per PR. Use `defined?` and memoise the fetch.
- **minor → major given issue 6's blast radius**: `rescue => e` hides programming errors.
  Rescue the client's error family and log it.

Verdict: request changes. Minimum before shipping: issues 1, 2 and 5; 3, 4 and 6 in the
same PR since each is a one-line change.

## Interview follow-ups
- Why is `||=` wrong here but fine for the array? `a ||= b` is `a || (a = b)`: it
  recomputes when the value is `nil` or `false`. `[]` is truthy.
- How would you find issue 2 in production? Per-job API call counts and duration by repo
  size; the top repos by commit count will dominate job time.
- How does dependabot-core structure this? Per-platform clients in
  `common/lib/dependabot/clients/` (`bitbucket.rb`, `bitbucket_with_retries.rb`, …) and a
  per-platform class under `common/lib/dependabot/pull_request_creator/`. Its
  `pr_name_prefixer.rb` makes the opposite choice to this PR: it looks for the **last
  Dependabot commit** first (`last_dependabot_commit_style`) and reuses that style so the
  bot stays consistent with itself, then falls back to recent human commits
  (`recent_commit_messages`: angular, eslint, gitmoji, prefixed). Scope is `deps` or
  `deps-dev` depending on whether any dependency is a production one. So in the real code
  the wrong bot address (#6968) breaks *finding* its own commits, not *excluding* them.
  Same bug, opposite symptom. Checked against a clone on 2026-11-05.
- Where else do tokens leak? Exception messages, `inspect` on objects that hold them, URL
  query strings in logs, VCR cassettes (dependabot-core filters auth headers in
  `spec_helper`).
- Should a prefix failure fail the job? No: degrade to the default, but only for expected
  API failures, and log it.

## Verification
- 2026-11-05, Ruby 3.4.10, RSpec 3.13: author specs `bitbucket_client_spec.rb` (5) +
  `pr_name_prefixer_spec.rb` (6) = 11 examples, 0 failures on `pr/`.
- `review_spec.rb.txt` copied to `pr/review_spec.rb`: 6 examples, 6 failures on the PR as
  submitted, each for its planted reason (403 raised; 500 page requests; `build(deps): `;
  6 page requests; token in message; nothing raised).
- With the fix above applied in a scratch copy: all 17 examples pass.
