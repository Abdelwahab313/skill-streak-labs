# Shell out to the npm helper

_Review Room · dependency updates · 15 min · 6 issues_

## The PR
**npm: run the native helper through NativeHelpers.run**

> Ruby can't resolve npm dependency trees, so the npm update checker needs to call our Node helper
> (`helpers/run.js`). This adds `NativeHelpers.run(function:, args:, env:)`: it sends
> `{function, args}` as JSON on stdin and returns `result` from the JSON the helper prints. The helper needs the
> registry URL and auth token before it reads stdin, so they go on the command line, and the dependency name is
> passed as `--label` so the helper's own log lines say which dependency they're about. The caller's `env:` is
> merged into the current environment so `PATH` and friends still work. A non-zero exit raises
> `HelperSubprocessFailed`. The process runner is injected so specs don't start Node.

## System context
- **Updater**: one container per update job, cloning a customer repo and running the ecosystem's checker and updater. Repo contents (dependency names, registry URLs in `.npmrc`, `package.json` scripts) are untrusted.
- **Private registries**: jobs carry registry tokens for customers' private npm registries.
- **Container environment**: the job's own `GITHUB_TOKEN` and API credentials are set as environment variables of the updater process.
- **Helper behaviour**: prints `{"result": ...}` on success; on failure exits non-zero with `{"error": "...", "error_class": "E404"}`. npm prints `npm WARN ...` lines to stdout before the JSON. Out-of-memory crashes print only to stderr.
- **Spawner** (`pr/spawner.rb`, already on main): `Spawner.call(env, *argv, stdin_data:, timeout: nil, unsetenv_others: false)` returns `[stdout, stderr, status]`. A single command string runs through `/bin/sh`; several argv elements don't. `timeout: nil` waits forever; a timeout kills the child and raises `Spawner::Timeout`. Without `unsetenv_others: true`, `env` is added on top of the parent's environment.
- Some registry calls in the helper take a minute on a cold cache; a few have hung for hours.

## Files changed
- `pr/native_helpers.rb`: `NativeHelpers.run` and `HelperSubprocessFailed`.
- `pr/native_helpers_spec.rb`: happy path, stdin payload, env pass-through, non-zero exit, plus a smoke test of the real spawner.
- `pr/fake_spawner.rb`: test double recording `env`, `argv`, `shell`, `stdin` and `timeout` of each call. `env` is what the child would actually see.

## Your task
Timebox: 15 minutes. Leave review comments. For each, give:
- severity;
- the input (repo content, helper output, environment) that breaks it, and what happens;
- a spec that proves it, using `FakeSpawner`.

End with your verdict and the minimum change set before this ships.

## Rules of the round
- Every caller of `run` is ecosystem code inside the updater; callers can't sanitise input for you.
- You may ask about the helper or the container; System context is the answer.
- Run `bundle exec rspec 01-review-room/03-native-helper-subprocess` from `skill_streak_labs/ruby/`. Put your specs in `pr/review_spec.rb`; `bundle exec rake mine` runs them.
