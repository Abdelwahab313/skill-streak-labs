# Open the pull request

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [pr/](pr/)

_Review Room · dependency updates · 15 min · 6 issues_

## Scenario
A new `PullRequestCreator` builds the branch, commit, PR and label for one dependency update. Happy path works; everything that is not `rails` on `main` with a `dependencies` label breaks or misbehaves.

## Issues planted in `pr/`
1. **Branch name is raw interpolation** (`branch_name`). `org.apache.commons:commons-lang3` puts a `:` in the ref → `422 Reference name is not valid`, job fails, no PR for any Maven repository. A Go module path under a deep monorepo directory passes 255 bytes → same 422. dependabot-core's `BranchNamer::Base#sanitize_ref` strips forbidden characters, and `sanitize_branch_name` then, when a `max_length` is configured, replaces the tail with a SHA1 digest so the name stays unique and stable (`common/lib/dependabot/pull_request_creator/branch_namer/base.rb`).
2. **Existing branch is not checked** (`create`). Night two, the ref exists → `create_ref` raises `422 Reference already exists`. The job crashes instead of force-updating the ref and returning the open PR. The fake exposes `find_ref`, `update_ref(force:)` and `open_pull_for` for exactly this. Real code separates creation (`PullRequestCreator`) from refresh (`PullRequestUpdater`).
3. **`commit_message` config is ignored** (`commit_message_for`). Hardcoded `Bump ...` while the constructor accepts `commit_message:` and does nothing with it. Customers with commitlint on `chore(deps):` get red CI on every PR. Expected: `prefix` (or `prefix_development` for dev dependencies) and, when `include_scope`, `(deps)` / `(deps-dev)`.
4. **Label assumed to exist, exact-case** (`add_labels(pull.number, [DEFAULT_LABEL])`). A repository with no `dependencies` label → `422 Label does not exist`, after the PR was already opened, so the job fails with a half-finished PR. A repository with `Dependencies` → same 422 and, if you "fix" it by creating `dependencies`, a second label differing only in case. dependabot-core's `Labeler#create_default_labels_if_required` creates once and reuses case-insensitively.
5. **Release notes pasted unsanitised** (`body_for`). `@octocat` in upstream notes notifies that person from every customer repository; `#123` links to the customer's own issue 123. dependabot-core turns each mention into a link to the profile whose text is a code span with a zero-width space after the `@`, so neither the page nor email replies notify (`message_builder/link_and_mention_sanitizer.rb`), and rewrites `#123` to an absolute link into the source repository (`message_builder/issue_linker.rb`).
6. **Title cut mid-word, version lost; body never states versions** (`title_for`, `body_for`). A long npm name makes `title[0, 72]` end in `...package-name-for-testing-purpose`, dropping ` from 1.0.0 to 2.0.0`, and the body says only `Bumps <name>.` The reviewer has to open the diff to learn what changed. Truncate the name on a word boundary, keep ` to <version>`, and always state `from X to Y` in the body.

## How to test it here
Write `pr/review_spec.rb` against the fake and run `bundle exec rspec 01-review-room/04-open-the-pull-request` from `skill_streak_labs/ruby/`. Each spec below fails on the PR as submitted (`pr/review_spec.rb.txt` holds them).
- `sanitises a Maven coordinate`: name with `:` → ref created, no `:` in the branch.
- `keeps a very long branch under 255 bytes and stable`: Go module under a 15-level directory → `bytesize <= 255`, and two creators produce the same name.
- `updates the open PR instead of raising on the duplicate ref`: pre-seeded ref and open PR #41 → result number 41, one open PR, ref sha changed.
- `applies prefix and scope`: `{prefix: "chore", include_scope: true}` → `chore(deps): Bump ...` in commit and title; dev dependency with `prefix_development: "test"` → `test(deps-dev): `.
- `creates the dependencies label when the repo has none`; `reuses an existing label that differs only in case` (no `create_label` call, PR labelled `Dependencies`).
- `neutralises @mentions and bare #refs`: body has no bare `@octocat` or `#123`, but still contains the words.
- `truncates on a word boundary and keeps the version`: title `<= 72`, ends with `to 2.0.0`, body includes `from 1.0.0 to 2.0.0`.

## What a good fix looks like
- `sanitize_ref` with an allow-list (`[A-Za-z0-9/\-_.]`), collapse repeats, strip a trailing `.`/`/`/`-`; over 255 bytes, cut and append a short digest of the full name.
- `create`: `find_ref` first; exists → `update_ref(force: true)` and return the open PR from `open_pull_for`; otherwise `create_ref`. Idempotent on night two.
- `prefix_for(update)`: `prefix_development || prefix` for dev dependencies, scope `deps`/`deps-dev` when `include_scope`; apply to both commit message and title.
- `ensure_label`: find case-insensitively, create only when missing, add the *existing* name.
- `sanitize_links_and_mentions`: `@user` → `[@user](https://github.com/user)`, `#123` → `[#123](<source_url>/issues/123)` (or a zero-width-space-broken `#​123` when no source URL).
- `title_for`: keep ` to <version>` as a fixed tail, shorten the head on whitespace, add `...`; body always `Bumps <name> from <from> to <to>.`

The fixed class used for verification is 100 lines; the diff is small because the shape of the PR is right, the edges are not.

## Review comment drafts
- **blocker**: branch name is unsanitised and uncapped; any name with `:` (Maven, Docker tags) or a long Go path 422s and the repository gets no update. Sanitize and digest-truncate like the branch namer.
- **blocker**: no `find_ref` before `create_ref`; night two crashes on `Reference already exists`. Update the ref and return the open PR.
- **major**: `commit_message:` is accepted and ignored; commitlint repositories go red. Honour prefix, prefix-development and scope.
- **major**: `add_labels` assumes an exact-case `dependencies` label exists; the job fails after opening the PR. Ensure-create, reuse case-insensitively.
- **major**: release notes are untrusted text pasted into the body; `@user` pings strangers from every customer repository, `#123` links the customer's issue. Sanitize mentions and refs.
- **minor**: title truncation drops the target version and the body never states versions. Keep the version in the title and `from X to Y` in the body.

Verdict: block. Minimum before shipping: ref sanitising with a length cap, existing-ref handling, label ensure, mention/ref sanitising. Prefix config and title shape can follow in the same PR.

## Interview follow-ups
- Why does a crash matter more here than a wrong PR? One exception costs the repository its whole nightly run. Degrade (skip the label, log) rather than raise, for anything that is not the PR itself.
- Why digest-truncate instead of plain truncation? Two long names that share a prefix would collide on one branch; the digest keeps the name unique and deterministic across nights.
- Where does "existing branch" logic belong? In a separate refresh operation that knows which PR it is updating (`refresh_version_update_pull_request` in dependabot-core), not inside create.
- Why links for mentions? GitHub notifies on bare `@user` in bodies, not on Markdown links to the profile. Same trick stops `#123` from auto-linking the wrong repository.
- Rate limits: `find_ref` + `update_ref` is two calls; across tens of thousands of repositories, call count per job is a budget. Mention conditional requests and reusing the ref lookup you already paid for.

## Verification
- Planted issues sit in `branch_name`, `create`, `commit_message_for`, the `add_labels` call, `body_for` and `title_for` of `pr/pull_request_creator.rb`.
- `bundle exec rspec 01-review-room/04-open-the-pull-request/pr/pull_request_creator_spec.rb`: 4 examples, 0 failures (2026-11-06, Ruby 3.4.10, RSpec 3.13).
- `pr/review_spec.rb.txt` copied to `pr/review_spec.rb`: 9 examples, 9 failures on the PR as submitted.
- Fixed class applied in a copy under `/tmp/skill-streak-ruby/`: author + review specs 13 examples, 0 failures.
