# dependabot-core Question Bank

_Playbook_

## What it covers

35 questions an interviewer who works on Dependabot is likely to ask (32 technical, 3 behavioural), plus five debugging scenarios, each with a model answer grounded in the code. Every `path:line` was checked on 2026-11-06 against a clone of `dependabot/dependabot-core` (master, `1ff52e7`). Anything not checked is marked (unverified).

## Key takeaways

- The whole product is one sentence: fetch files, parse dependencies, check for a better version, rewrite files, open a PR. Every class in the repo is one of those verbs or a helper for one.
- "Latest" and "latest resolvable" are different numbers; most bugs live in the gap.
- Ruby orchestrates, the real package manager resolves. Say "native helper" and "JSON over stdin" and you sound like you have read the code.
- Maintenance is 40% of the job: triage labels, `bin/dry-run.rb`, fixtures from real repos, `MAINTENANCE_STANDARDS.md` timelines, ecosystem families.
- When you don't know, say what file you would open. That is a better answer than a guess.

## Checklist

### Architecture

- [ ] **1.** Walk me through what happens when Dependabot updates a dependency.

  <details><summary>Answer</summary>

  1. A job (built from `dependabot.yml` and the repo state) reaches the `updater/` service.
  2. `FileFetcher#fetch_files` pulls the manifest and lockfile from the repo (`common/lib/dependabot/file_fetchers/base.rb:219`).
  3. `FileParser#parse` turns them into `Dependabot::Dependency` objects (`file_parsers/base.rb:66`).
  4. For each dependency the `UpdateChecker` asks the registry for the latest version and the latest version that still resolves (`update_checkers/base.rb:132,149`).
  5. `FileUpdater#updated_dependency_files` rewrites manifest and lockfile (`file_updaters/base.rb:52`), usually by running the real package manager through a native helper.
  6. `MetadataFinder` finds the source repo, changelog and release notes for the PR body (`metadata_finders/base.rb:39-161`).
  7. `PullRequestCreator` names the branch, builds the message and opens or refreshes the PR (`common/lib/dependabot/pull_request_creator.rb`).

  </details>

- [ ] **2.** Which classes does a new ecosystem have to implement, and which are optional?

  <details><summary>Answer</summary>

  `NEW_ECOSYSTEMS.md:108-125`: required are `FileFetcher`, `FileParser`, `UpdateChecker`, `FileUpdater`, each inheriting from its `Dependabot::*::Base`. Optional: `MetadataFinder`, `Requirement` (subclass of `Dependabot::Requirement`), `Version` (subclass of `Dependabot::Version`) and helper classes. Bundler ships all five classes plus `version.rb` and `requirement.rb`.

  </details>

- [ ] **3.** How does the updater find the right class for "bundler"?

  <details><summary>Answer</summary>

  Each class registers itself at the bottom of its file: `Dependabot::FileFetchers.register("bundler", Dependabot::Bundler::FileFetcher)` (`bundler/lib/dependabot/bundler/file_fetcher.rb:291`), same for `FileParsers` (`file_parser.rb:480`), `UpdateCheckers` (`update_checker.rb:496`), `FileUpdaters` (`file_updater.rb:192`), `MetadataFinders` (`metadata_finder.rb:260`), and `Dependabot::Utils.register_version_class("bundler", ...)` for versions. The updater looks classes up by package-manager name, so adding an ecosystem is adding a gem that registers, with no central `case` statement.

  </details>

- [ ] **4.** What is abstract in the base classes, and how is that enforced?

  <details><summary>Answer</summary>

  Two styles:

  - **Sorbet:** `abstract!` plus `sig { abstract.returns(...) }` in `file_fetchers/base.rb:48,219` and `file_updaters/base.rb:15`, so sorbet-runtime raises if a subclass forgets the method.
  - **Plain Ruby:** `raise NotImplementedError` bodies in `update_checkers/base.rb` (`latest_version` :132, `latest_resolvable_version` :149, `lowest_security_fix_version` :156, `latest_resolvable_version_with_no_unlock` :166, `updated_requirements` :190).

  `overridable` marks methods with a default a subclass may replace (`file_updaters/base.rb:52,64`).

  </details>

- [ ] **5.** What are `Dependency`, `DependencyFile` and `Credential`?

  <details><summary>Answer</summary>

  Plain classes with sigs in `common/lib/dependabot/`:

  - `dependency.rb:9`: name, version, previous_version, requirements array of {file, requirement, groups, source}, package_manager, metadata.
  - `dependency_file.rb:9`: name, directory, content, with nested `ContentEncoding`, `Operation` create/update/delete and `Mode` at :44-55; `support_file` and `vendored_file` flags.
  - `credential.rb:8`: type such as git_source or rubygems_server, host, username/password/token; `replaces-base` for private registries.

  They are the only things that cross class boundaries, which is why every class is testable with fixtures.

  </details>

- [ ] **6.** What is the `updater/` directory and can you contribute to it?

  <details><summary>Answer</summary>

  The service that runs jobs inside GitHub: `updater/README.md` says it talks to an API only reachable from GitHub's infrastructure and does not take contributions. Entry points `updater/bin/run`, `update_files.rb`, `update_graph.rb`; commands and job model under `updater/lib/dependabot/` (`job.rb`, `api_client.rb`, `dependency_snapshot.rb`, `dependency_change_builder.rb`).

  The operations are the interesting part: `updater/lib/dependabot/updater/operations/` has `update_all_versions.rb`, `group_update_all_versions.rb`, `create_security_update_pull_request.rb`, `create_group_update_pull_request.rb` and three `refresh_*` files. On the team you would work on it; in the open repo you read it.

  </details>

### Versions, requirements and resolution

- [ ] **7.** `latest_version` vs `latest_resolvable_version` vs `latest_resolvable_version_with_no_unlock`?

  <details><summary>Answer</summary>

  - `latest_version`: newest on the registry that passes ignore rules, whether or not it installs.
  - `latest_resolvable_version`: newest that resolves with the rest of the lockfile when this dependency's own requirement may be rewritten.
  - `latest_resolvable_version_with_no_unlock`: newest that fits the current requirement, so only the lockfile changes.

  `latest_version_resolvable_with_full_unlock?` (`update_checkers/base.rb:253`) and `updated_dependencies_after_full_unlock` (:292) cover the case where other dependencies must move too. The updater tries the cheapest unlock first.

  </details>

- [ ] **8.** What is a requirements update strategy?

  <details><summary>Answer</summary>

  `common/lib/dependabot/requirements_update_strategy.rb:5-10`, a `T::Enum`:

  - `bump_versions`: move the requirement to the new version.
  - `bump_versions_if_necessary`: only when the current requirement excludes it.
  - `lockfile_only`: never touch the manifest.
  - `widen_ranges`: extend `~> 1.2` to also allow the new major.

  Set by `versioning-strategy` in `dependabot.yml`; ecosystems translate it in their `updated_requirements`. `bin/dry-run.rb --requirements-update-strategy` lets you test each.

  </details>

- [ ] **9.** How does Dependabot compare versions across ecosystems with different rules?

  <details><summary>Answer</summary>

  One interface, one class per ecosystem. `Dependabot::Version < Gem::Version` (`common/lib/dependabot/version.rb:7`) and `Dependabot::Requirement < Gem::Requirement` (`requirement.rb:7`). Bundler's subclasses are empty; npm, Python and others override parsing for `^`, `~=`, PEP 440 pre-releases, build metadata. `Utils.register_version_class` and `register_requirement_class` make the lookup by package manager.

  </details>

- [ ] **10.** How do ignore conditions work?

  <details><summary>Answer</summary>

  From `dependabot.yml` `ignore:` (by dependency name, by version ranges, by update type such as `version-update:semver-major`). The checker turns the version strings into requirement objects with `ignore_requirements` (`update_checkers/base.rb:227`, via `requirement_class.requirements_array`) and filters candidate versions against them. Ignoring everything yields "no update", not an error. Also, closing a Dependabot PR with a comment like `@dependabot ignore this major version` adds an ignore condition server-side.

  </details>

- [ ] **11.** Pre-release versions: when does Dependabot propose them?

  <details><summary>Answer</summary>

  Only when the dependency is already on a pre-release (or the requirement explicitly allows one). Otherwise `Gem::Version#prerelease?` candidates are filtered out. Per-ecosystem nuance: npm only matches a pre-release inside the same major.minor.patch comparator. This is the first thing to check when a user reports "Dependabot skipped 2.0.0.beta".

  </details>

- [ ] **12.** How does Dependabot handle a dependency it cannot resolve?

  <details><summary>Answer</summary>

  The native helper (for Bundler: a Ruby script running the real Bundler resolver) fails; the ecosystem maps the error to a typed `Dependabot::DependencyFileNotResolvable` (`common/lib/dependabot/errors.rb:724`), which the updater reports to the user with the resolver's message instead of opening a broken PR.

  Related: `DependencyFileNotEvaluatable` (:722, manifest cannot be loaded), `DependencyFileNotParseable` (:698), `GitDependenciesNotReachable` (:911), `PrivateSourceAuthenticationFailure` (:773). Helper failures are `HelperSubprocessFailed < DependabotError` (`shared_helpers.rb:92`).

  </details>

### Security, groups, cooldown

- [ ] **13.** Version updates vs security updates?

  <details><summary>Answer</summary>

  Version updates run on the `schedule` in `dependabot.yml` and propose the latest allowed version. Security updates are triggered by a GitHub Advisory (GHSA, often mapped to a CVE) affecting a locked version, run even without a `dependabot.yml` if enabled, and target the **lowest** fixed version (`lowest_security_fix_version` and `lowest_resolvable_security_fix_version`, `update_checkers/base.rb:156,161`) to minimise change. Operations: `create_security_update_pull_request.rb` and `refresh_security_update_pull_request.rb`.

  </details>

- [ ] **14.** What is `Dependabot::SecurityAdvisory` and how does it decide "vulnerable"?

  <details><summary>Answer</summary>

  `common/lib/dependabot/security_advisory.rb:35-60`: built with `dependency_name`, `package_manager`, `vulnerable_versions` and `safe_versions` as requirement strings, converted into `Dependabot::Requirement` objects for that ecosystem. `vulnerable?(version)` (:52) returns false if any safe range matches, else true if any vulnerable range matches. `fixed_by?(dependency)` (:78) and `affects_version?` (:103) drive whether a PR is needed. Advisory data comes from the GitHub Advisory Database via the job.

  </details>

- [ ] **15.** How do grouped updates work?

  <details><summary>Answer</summary>

  `groups:` in `dependabot.yml` with `patterns`, `exclude-patterns`, `dependency-type` and `update-types`; the first matching group in config order wins and ungrouped dependencies get individual PRs. The updater runs `group_update_all_versions.rb` and `create_group_update_pull_request.rb`, resolving all members together so the lockfile stays consistent, and names the branch with a group strategy (`pull_request_creator/branch_namer/dependency_group_strategy.rb:59`). Refresh of an existing group PR is its own operation (`refresh_group_update_pull_request.rb`). Workbench 02 builds the grouping logic.

  </details>

- [ ] **16.** What is cooldown?

  <details><summary>Answer</summary>

  A supply-chain defence: wait N days after a release before proposing it, so a malicious or broken release gets caught by the community first.

  - Config in `dependabot.yml` `cooldown:` with `default-days`, `semver-major-days`, `semver-minor-days`, `semver-patch-days`, `include`, `exclude`.
  - Modelled in `common/lib/dependabot/package/release_cooldown_options.rb` (`cooldown_days_for(current_semver, new_semver)` :63, `included?` :51, `excluded?` :83).
  - Each ecosystem needs release dates for candidates; git-sourced dependencies use `common/lib/dependabot/git_cooldown_date_resolver.rb`.
  - `NEW_ECOSYSTEMS.md:263-299` documents what a new ecosystem must implement.

  Test with `bin/dry-run.rb --cooldown '{...}'`.

  </details>

- [ ] **17.** Should cooldown apply to security updates?

  <details><summary>Answer</summary>

  No: a fix for a known vulnerability should not wait. Open issue #15407 reports that a long `BUNDLE_COOLDOWN` (Bundler's own cooldown setting, read by the Bundler helper) blocked security updates. Good answer: security updates bypass Dependabot's cooldown by design, and the Bundler-native setting needs the same exemption in the helper; add a spec that a vulnerable dependency gets its fix with a 90-day cooldown configured.

  </details>

### Native helpers and tooling

- [ ] **18.** Why does Ruby shell out, and how?

  <details><summary>Answer</summary>

  Resolution is the package manager's job; re-implementing npm or pip resolution in Ruby would drift.

  ```ruby
  SharedHelpers.run_helper_subprocess(command:, function:, args:, env:, stderr_to_stdout:,
                                      allow_unsafe_shell_command:, error_class:, timeout:)
  ```

  (`common/lib/dependabot/shared_helpers.rb:169`) writes `{function, args}` as JSON to the helper's stdin and parses JSON from stdout; a non-zero exit with a JSON error payload becomes `HelperSubprocessFailed` carrying `error_class`. Helpers live per ecosystem: `bundler/helpers/{v2,v4}` (Ruby), `npm_and_yarn/helpers` (TypeScript), `python/helpers` (`run.py`). `DEBUG_FUNCTION=<name>` prints the command so you can rerun it by hand. Review Room 03 reviews a wrapper like this.

  </details>

- [ ] **19.** Why two Bundler helpers, v2 and v4?

  <details><summary>Answer</summary>

  `bundler/lib/dependabot/bundler/helpers.rb:12-17`: Bundler skipped 3 and jumped from 2.7 to 4.0 to align with RubyGems, so there is a `v2` and a `v4` tree, each with its own `Gemfile`, `run.rb`, `lib/` and `monkey_patches/`.

  `Helpers.bundler_version(lockfile)` (:29) reads `BUNDLED WITH` from the lockfile and picks V4 for major >= 4, V2 for >= 2, V1 otherwise (V1 is not shipped as a helper any more); `NativeHelpers.versioned_helper_path` (`native_helpers.rb:79`) resolves the directory. Adding support for a new Bundler major means a new helper tree, a Dockerfile change, and specs under `helpers/vN/spec` (PR #16778 enabled Sorbet on the v4 helper specs).

  </details>

- [ ] **20.** How do you run the project locally?

  <details><summary>Answer</summary>

  `bin/docker-dev-shell bundler` (`<ecosystem> [--rebuild] [ARGS]`, `bin/docker-dev-shell:47`) drops you into the ecosystem's Docker image with the right language toolchain. Inside: `bundle exec rspec spec`, or from outside:

  ```sh
  bin/test bundler spec/dependabot/bundler/file_updater_spec.rb
  ```

  `bin/lint`, `bin/rubocop`, `bin/tapioca` (Sorbet RBI generation) exist too.

  </details>

- [ ] **21.** How do you reproduce a user's bug report?

  <details><summary>Answer</summary>

  `bin/dry-run.rb [OPTIONS] PACKAGE_MANAGER GITHUB_REPO` (`bin/dry-run.rb:13`) runs a full update against a real repo without opening a PR; the header says the team uses it daily (:9-10). Needs `LOCAL_GITHUB_ACCESS_TOKEN` (:15-16). Useful options (verified at :245-358):

  - `--dep rails,rake` limit to dependencies; `--dir` and `--branch`.
  - `--cache files,dependencies` to skip refetching; `--write` to dump updated files.
  - `--security-updates-only`, `--requirements-update-strategy`, `--cooldown JSON`, `--updater-options`.
  - `--pull-request` to print title and body; `--profile` (Stackprof dump).
  - `--provider`/`--ghes-hostname` for non-github.com; `--enable-beta-ecosystems`.

  Then turn the minimal manifest into a fixture under `spec/fixtures/projects/` and write the failing spec.

  </details>

- [ ] **22.** Sorbet in this codebase: levels and what you must know.

  <details><summary>Answer</summary>

  Most library files are `# typed: strong` (90 of 111 in `common/lib`, 21 `strict`); specs are mostly `typed: false` (55) or `true` (31). `strict` requires sigs on every method and `T.let` on instance variables; `strong` additionally forbids `T.untyped`.

  Patterns everywhere: `extend T::Sig`, `sig { params(x: T.nilable(String)).returns(T::Boolean) }`, `T.must`, `T.let(@x, T.nilable(Foo))`, `abstract!`/`overridable`, `T::Enum`, `T::Array[...]`. `srb tc` runs in CI; `bin/tapioca` regenerates gem RBIs.

  Honest line: TypeScript daily for years, same ideas, haven't shipped Sorbet in production.

  </details>

- [ ] **23.** How are specs written: fixtures, WebMock, VCR?

  <details><summary>Answer</summary>

  No network in specs. Registry HTTP is stubbed with WebMock or replayed with VCR: `common/spec/spec_helper.rb:90-91` sets the cassette dir to `spec/fixtures/vcr_cassettes`, filters tokens before writing (:110), defaults to record mode `:none` and re-records with `VCR=all` (:117-122). Manifests come from `bundler/spec/fixtures/projects/<case>/`, registry JSON from `rubygems_responses/`. Specs are per class: `file_fetcher_spec`, `file_parser_spec`, `update_checker_spec`, `file_updater_spec`, `metadata_finder_spec`, each with `let(:dependency_files)` overridden per context.

  </details>

### Pull requests

- [ ] **24.** How is the branch named, and what goes wrong?

  <details><summary>Answer</summary>

  `common/lib/dependabot/pull_request_creator/branch_namer.rb:101` picks a strategy:

  - `solo_strategy.rb`: one dependency, `dependabot/bundler/rails-7.1.3`; directory and requirement sanitised at :77, :147; :235 checks for too-long names.
  - `dependency_group_strategy.rb`: group name plus a hash.
  - `multi_ecosystem_strategy.rb`.

  `base.rb:105` `sanitize_branch_name` and :144 `sanitize_ref` strip characters git refuses. Failures: `BranchNameFormattingError` and `RefNamespaceConflictError` (`errors.rb:532-534`) when a branch exists as a prefix of another (git cannot have `a` and `a/b`). Users can set `pull-request-branch-name.separator`.

  </details>

- [ ] **25.** What is in the PR body, and where does it come from?

  <details><summary>Answer</summary>

  `pull_request_creator/message_builder.rb` assembles title and body:

  - `pr_name_prefixer.rb` decides the commit-style prefix by reading recent commits (and deliberately copies the bot's own earlier commits).
  - The `MetadataFinder` supplies `source_url` (:39), `changelog_url`/`changelog_text` (:53, :67), `releases_text` (:122), `commits_url` (:135), `upgrade_guide_url` (:81) and `maintainer_changes` (:161), each in a collapsible section, plus the compatibility score badge and the `@dependabot` command list.
  - `commit_message_options.rb` applies the user's `commit-message` prefix.
  - `labeler.rb` adds `dependencies` and ecosystem labels, creating them if missing.

  </details>

- [ ] **26.** Refresh vs recreate: when does Dependabot touch an existing PR?

  <details><summary>Answer</summary>

  On each run the job carries the list of open Dependabot PRs. If the target version is unchanged, nothing happens; if a newer version exists, the old PR is superseded (closed with a comment) and a new one opened; if the base branch moved, the PR is rebased (`refresh_version_update_pull_request.rb`, `refresh_security_update_pull_request.rb`, `refresh_group_update_pull_request.rb`).

  Churn bugs (closed and reopened daily with identical content) come from non-deterministic file output or version-string mismatches, which is Incident Drill 03. `open-pull-requests-limit` caps version-update PRs (default 5); security PRs are not counted.

  </details>

- [ ] **27.** Which SCM providers are supported and how is the difference hidden?

  <details><summary>Answer</summary>

  One client class per provider under `pull_request_creator/`: `github.rb`, `gitlab.rb`, `azure.rb`, `bitbucket.rb`, `codecommit.rb`, chosen from the `Dependabot::Source` provider; `commit_signer.rb` signs commits where supported. Bugs cluster in the smaller providers (Bitbucket issues #15696 and #15695 in Review Room 01) because the test surface is thinner there.

  </details>

### Errors and maintenance

- [ ] **28.** Name eight typed errors and what the user sees.

  <details><summary>Answer</summary>

  All under `DependabotError < StandardError` (`common/lib/dependabot/errors.rb:449`):

  | Error | Line | Meaning |
  |---|---|---|
  | `DependencyFileNotFound` | 670 | manifest missing at the configured directory |
  | `DependencyFileNotParseable` | 698 | manifest syntax broken |
  | `DependencyFileNotEvaluatable` | 722 | manifest cannot be loaded |
  | `DependencyFileNotResolvable` | 724 | resolver conflict |
  | `DependencyFileContentNotChanged` | 728 | updater produced identical files |
  | `PrivateSourceAuthenticationFailure` | 773 | registry rejected credentials |
  | `PrivateSourceBadResponse` | 789 | unexpected registry response |
  | `PrivateSourceTimedOut` | 803 | registry too slow |
  | `PrivateSourceCertificateFailure` | 816 | TLS problem |
  | `ToolVersionNotSupported` | 611 | package manager version unsupported |
  | `MisconfiguredTooling` | 583 | tooling config broken |
  | `BranchNotFound` / `RepoNotFound` | 553 / 566 | target missing |
  | `OutOfDisk` / `OutOfMemory` | 524-526 | job resources exhausted |

  The updater maps each to a user-facing message in the Dependabot UI, so throwing the right class is part of the fix, not polish.

  </details>

- [ ] **29.** What does `MAINTENANCE_STANDARDS.md` commit the team to?

  <details><summary>Answer</summary>

  `MAINTENANCE_STANDARDS.md:7-33`:

  - Support a new major version of a package manager or language within 1 quarter.
  - New features such as a new lockfile format within 2-4 quarters, or 1 quarter if the change is breaking.
  - Once upstream deprecates a version, no guaranteed bugfixes, with removal delayed at least 3 months and announced in the GitHub Changelog.
  - New package managers treated like new ecosystems and accepted cautiously because of ongoing cost.

  "Cease guaranteeing support" is explicitly distinct from "remove support".

  </details>

- [ ] **30.** What is an ecosystem family and why does it matter when you fix a bug?

  <details><summary>Answer</summary>

  `ECOSYSTEM_FAMILIES.md:10-22`:

  - JavaScript/TypeScript: `npm_and_yarn`, `bun`, `deno`.
  - Python: `python`, `uv`, `conda`.
  - JVM: `maven`, `gradle`, `sbt`.
  - Containers: `docker`, `docker_compose`.

  A bug in version comparison or registry handling reported in one sibling may exist in the others, so the doc asks you to check siblings and fix each with its own tests, without assuming shared code. Bundler, cargo, go_modules and others have no sibling, but anything in `common/` affects all.

  </details>

- [ ] **31.** How are issues triaged?

  <details><summary>Answer</summary>

  New issues get `needs-triage`; the rotation applies:

  - a type: `T: bug`, `T: feature-request`, `T: feature-improvement`, `T: tech-debt`, `T: new-ecosystem`;
  - a language/ecosystem label: `L: ruby:bundler`, `L: javascript:npm`, `L: javascript:yarn`, `L: javascript:pnpm`;
  - `E: enterprise` for GHES, and `help-wanted` / `good first issue` for community pickup; `Workaround` marks issues with a documented bypass.

  Triage means: reproduce with `dry-run.rb`, ask for a minimal repo if you cannot, link duplicates, and decide whether it is a `common/` or an ecosystem bug. (unverified: whether the rotation is weekly; the recruiter said "weekly rotation".)

  </details>

- [ ] **32.** Steps to add a new ecosystem.

  <details><summary>Answer</summary>

  `NEW_ECOSYSTEMS.md`:

  1. Open an issue first (:16).
  2. Fork and set up (:39).
  3. Generate the structure with the scaffolding script (:43-91, interactive/skip/force modes).
  4. Implement the required classes (:108).
  5. Register the ecosystem (:144).
  6. Comprehensive unit tests (:156).
  7. Update infrastructure: Dockerfile, dependency management, docs (:178-246).
  8. Native helpers if needed (:253).
  9. Implement cooldown support (:263-299).

  Expect to be asked about maintenance cost: `MAINTENANCE_STANDARDS.md:29` says new package managers need "careful consideration".

  </details>

### Debugging scenarios

- [ ] **A.** "Dependabot says `rails` has no update, but 7.2 is out."

  <details><summary>Answer</summary>

  1. `bin/dry-run.rb bundler org/repo --dep rails` with the user's branch and directory.
  2. Check what the checker returns: `latest_version` vs `latest_resolvable_version`. If latest is 7.2 but resolvable is 7.1.x, a peer pins it: read the resolver output (`DEBUG_FUNCTION` on the helper).
  3. Check ignore conditions and `versioning-strategy` in `dependabot.yml`, and whether 7.2 is a pre-release.
  4. Check `open-pull-requests-limit` and existing PRs.
  5. Reproduce with a minimal Gemfile fixture, write the failing `update_checker_spec` context, fix, and check the Python/npm siblings if the logic lives in `common/`.

  </details>

- [ ] **B.** "The PR Dependabot opened does not install: lockfile is inconsistent."

  <details><summary>Answer</summary>

  1. Run the PR branch's `bundle install` locally to see the resolver complaint.
  2. `bin/dry-run.rb --write` to get the files Dependabot produced and diff against a local `bundle lock --update rails`.
  3. Suspect the `FileUpdater`: a transitive dependency not unlocked, a platform-specific gem, or `BUNDLED WITH` handled by the wrong helper version (`Helpers.bundler_version`).
  4. Fixture from the user's lockfile, failing `file_updater_spec`, fix in the helper or the updater, re-record any VCR cassette with `VCR=all`.

  </details>

- [ ] **C.** "A private registry fails with 401 in Dependabot but works locally."

  <details><summary>Answer</summary>

  1. Which credential type is configured (`registries:` in `dependabot.yml`, secrets in the repo settings), and does the `Credential` reach the helper via env, not argv?
  2. `dry-run.rb` with the same credential, and the helper's stderr.
  3. Check `replaces-base` and URL normalisation (trailing slash, `https`), and that the error is mapped to `PrivateSourceAuthenticationFailure` rather than a generic crash.
  4. Spec with a WebMock 401 stub asserting the typed error and that the token never appears in the message.

  </details>

- [ ] **D.** "The same grouped PR is closed and recreated every night."

  <details><summary>Answer</summary>

  1. Diff two consecutive PR branches. If the content differs only in ordering, the updater is non-deterministic (hash ordering, unsorted specs). If versions differ in formatting ("1.0" vs "1.0.0"), the comparison with the existing PR is string-based.
  2. Reproduce with `dry-run.rb --pull-request` twice and compare.
  3. Sort outputs, compare with `Gem::Version`, add an idempotence spec (run updater twice, identical output).

  This is Incident Drill 03.

  </details>

- [ ] **E.** "Jobs for one repo time out."

  <details><summary>Answer</summary>

  1. `dry-run.rb --profile` and read the Stackprof dump.
  2. Common causes: fetching a huge commit history (Review Room 01, issue #15695), a native helper with no timeout, a registry that is slow for each of hundreds of dependencies with no caching, or `git clone` of a large repo where a shallow or tags-only clone would do (PRs #16800 and #16780 did exactly that).
  3. Cap or paginate, add `timeout:` to `run_helper_subprocess`, cache per job, and add a spec that asserts the number of HTTP calls.

  </details>

### Behavioural

- [ ] **33.** The role is roughly 60% features and 40% maintenance. How do you feel about the maintenance part?

  <details><summary>Answer</summary>

  Say that you carried production on-call and triage for a platform, that you wrote runbooks and postmortems, and that the triage work in an open-source repo is what keeps the feature work honest: every bug is a fixture and a spec that protects the next feature. Mention one concrete habit: reproduce before theorising, keep the fix small and typed, check sibling ecosystems. Avoid "I prefer greenfield".

  </details>

- [ ] **34.** Tell me about a dependency upgrade or breakage you dealt with.

  <details><summary>Answer</summary>

  Use a real story with one number (fill it from your own history before the interview; the fact sheet has none yet). Structure:

  1. What broke after the bump.
  2. How you found the root cause (changelog, bisect, resolver message).
  3. How you proved the fix (spec, staging run).
  4. What you changed in the process (lockfile discipline, grouped updates, cooldown, CI gate).

  Finish with what you would want Dependabot to have told you in the PR body: that is the product insight they want to hear.

  </details>

- [ ] **35.** How do you use AI tools in your workflow, and how do you review AI-written code?

  <details><summary>Answer</summary>

  Daily Claude Code with several local agents, every AI-generated PR reviewed before merge, CodeRabbit for a first pass, your own attention on domain fit and architecture. For this codebase: AI is good at writing the fixture and the first spec from a bug report, poor at knowing whether a version rule applies to one ecosystem or its whole family, so the reviewer's job is the second part. If asked about Copilot, say what is true.

  </details>
