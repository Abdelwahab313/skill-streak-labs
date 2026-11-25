# Open the pull request

_Review Room · dependency updates · 15 min · 6 issues_

## The PR
**updater: PullRequestCreator for single-dependency version updates**

> Replaces the shell script that opened update PRs. `PullRequestCreator#create` builds the branch name from ecosystem, directory and dependency, writes one commit on top of the base branch, opens the PR with the release notes from the registry in the body, and adds the `dependencies` label so customers can filter. Branch names follow the `dependabot/<ecosystem>/<dir>/<name>-<version>` convention everyone already knows. Titles are capped at 72 characters to keep the PR list readable. Tested against the in-memory GitHub fake; all green.

## System context
- The updater runs for tens of thousands of repositories a night, one job per repository and directory, against the GitHub REST API with a shared rate-limit budget. A raised exception fails the whole job and the repository gets no update that night.
- Ecosystems and their names: Bundler (`rails`), npm (`@types/node`), Maven (`org.apache.commons:commons-lang3`), Go modules (`github.com/org/repo/v2`), Docker (`library/ruby`), GitHub Actions (`actions/checkout`). Monorepos nest directories such as `/services/payments/api`.
- Git refs: no spaces, `:`, `?`, `*`, `[`, `\`, `^`, `~`, `..`, `@{`, no component starting with `.` or ending in `.lock`, no trailing `.` or `/`; GitHub also caps a ref at 255 bytes. The fake enforces these.
- A branch that already exists means last night's PR for that update is still open. Customers expect that PR to be updated, never a crash or a duplicate.
- Customers configure `commit-message` in `dependabot.yml`: `prefix`, `prefix-development`, `include: scope` (scope is `deps` or `deps-dev`).
- Labels: the API adds labels by exact name and 422s on an unknown one. Many repositories already have `Dependencies` or `deps`; some have none.
- Release notes come from the registry or the upstream repository: untrusted text. A bare `@user` in a PR body notifies that user; a bare `#123` links to issue 123 of the *customer's* repository.
- Code: [`pr/pull_request_creator.rb`](pr/pull_request_creator.rb). Fake already on main: [`pr/fake_github.rb`](pr/fake_github.rb). Author specs: [`pr/pull_request_creator_spec.rb`](pr/pull_request_creator_spec.rb).

## Files changed
- `pr/pull_request_creator.rb`: the new class.
- `pr/pull_request_creator_spec.rb`: four happy-path specs.

## Your task
Timebox: 15 minutes. Leave review comments. For each, give:
- severity;
- the concrete input (ecosystem, name, directory, config, repo state) that makes it misbehave, and what the customer sees;
- a spec that proves it.

End with your verdict and the minimum change set before this ships.

## Rules of the round
- The fake is the API: do not change `pr/fake_github.rb`.
- You may ask about customer repositories and config; System context is the answer.
- Run `bundle exec rspec 01-review-room/04-open-the-pull-request` from `skill_streak_labs/ruby/`; your specs go in `pr/review_spec.rb` (`bundle exec rake mine`).
