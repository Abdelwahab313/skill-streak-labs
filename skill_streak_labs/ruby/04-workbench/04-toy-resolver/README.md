# A Toy Resolver

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [starter/](starter/) · reference: [starter/reference.rb.txt](starter/reference.rb.txt)

_Workbench · dependency resolution · 4 stages · 110 min_

## Why this item exists

`dependabot-core` never resolves Bundler dependencies itself: `bundler/helpers/v2` and `v4` run the real Bundler (`SharedHelpers.run_helper_subprocess`, checked 2026-11-05). But every update checker is phrased in resolver terms: `latest_version` (ignore everything else), `latest_resolvable_version_with_no_unlock` (move this one, pin the rest), `latest_resolvable_version` (move this one, let its requirement change), `latest_version_resolvable_with_full_unlock?` and `updated_dependencies_after_full_unlock` (move whatever else must move). Stage 4 is those four questions on a graph small enough to hold in your head. It is also the most likely live-coding shape for this team: graph, DFS, backtracking, a deterministic error message.

## Stage 1: Graph

- Build `name => sorted dependency names` once in `initialize`, from the chosen version's entry in the index. The `KeyError` for a missing dependency falls out of the same loop.
- Topological order with Kahn's algorithm, but the "ready" set is sorted: `remaining.select { |_, deps| deps.empty? }.keys.min`. Deterministic output is what makes the specs exact and what makes a lockfile diff readable.
- Cycle detection is a DFS with three states (`nil`, `:visiting`, `:done`) and a stack; on a back edge the cycle is `stack[stack.index(name)..] + [name]`. A `lambda` can recurse through a local variable and `return` from inside it returns from the lambda only.

## Stage 2: Resolve

- State is two hashes: `chosen` (`name => version`) and `demands` (`name => [Demand(requirer, requirement)]`). The next package to decide is `(demands.keys - chosen.keys).min`.
- Candidates: `@versions[name]` pre-sorted highest first, filtered by every demand, pre-releases dropped unless `demands.any? { _1.requirement.prerelease? }`.
- For each candidate, copy the demands (`transform_values(&:dup)`), add the candidate's own dependencies as new demands, and check that no already-chosen package violates a new demand. If one does, skip the candidate. Recurse; a `nil` return means backtrack to the next candidate.
- The backtracking test (`rails >= 6.1`, `sidekiq = 6.0.0`) walks rails 7.2.0, 7.1.0, 7.0.0 before 6.1.0 works. On a real registry this blows up combinatorially, which is why Bundler uses PubGrub (conflict-driven clause learning) rather than plain DFS.
- Ruby 3 gotcha you will hit in the specs: `resolve("rails" => "~> 7.0")` passes a *keyword* hash and fails with `wrong number of arguments (given 0, expected 1)`, because a braceless hash in the last position is keywords, even with string keys. `resolve({ "rails" => "~> 7.0" })` is the positional form.

## Stage 3: Explain

- Record the *first* dead end in an instance variable (`@first_conflict ||= ...`) and raise it only when the whole search returns `nil`. Later dead ends are usually echoes of the first choice.
- Two places produce a conflict: no candidate at selection time (`unsatisfiable`: unknown package, one demand nothing matches, else the first pair that is jointly unsatisfiable), and a new demand that an already-chosen version violates (`incompatible_pair`: the newest demand against the first older one it can't coexist with). The second case is where `rails 7.1.0 requires activesupport = 7.1.0` meets `sidekiq 6.0.0 requires activesupport < 7`.
- "Jointly unsatisfiable" is checked against the index, not against the chosen version: if some version could satisfy both, it is a backtrack, not a conflict. That distinction is the whole difference between a resolver that lies and one that explains.
- `Data.define(:requirer, :requirement) do ... end` gives a value object with a `describe` method; `Gem::Requirement#to_s` prints `= 7.1.0` and `>= 0` the way users wrote them.

## Stage 4: Conservative update

- A pin is just one more demand, `Gemfile.lock requires name = version`, added the first time the package is demanded. Then the stage 2 engine already does the right thing, including the explanation for a lock that contradicts the Gemfile.
- `unlock: ["rails"]` alone gives rails 7.0.0: the pinned activesupport and railties block 7.2.0 and 7.1.0, so the search backtracks to the locked version. That is `latest_resolvable_version_with_no_unlock` returning the current version, which Dependabot reads as "needs a full unlock".
- `minimal_unlock`: compute the goal with everything free (`resolve(roots)`), then `(0..n).each { |size| others.combination(size).each { ... } }` and return the first subset whose resolution puts `target` at the goal. `Array#combination` yields in index order, so sorting `others` by name first makes the answer deterministic. 2^6 resolutions on this index is nothing; Bundler's `--conservative` and Dependabot's full-unlock path solve the same problem with heuristics instead of enumeration.
- `diff` is `(locked.keys | resolved.keys).sort.filter_map { ... }.to_h`. Dropped and added packages are both just `nil` on one side.

## Interview follow-ups

- *Why does Dependabot shell out to Bundler instead of resolving itself?* Fidelity. Platform-specific gems, git sources, `ruby` and `bundler` version constraints, `BUNDLE_*` config and resolver bugs all live in Bundler; reimplementing them means disagreeing with what `bundle install` will do on the user's machine. The helper runs the same Bundler major as the lockfile's `BUNDLED WITH` (`bundler/helpers/v2` and `v4`).
- *Why DFS highest-first?* Users want the newest versions, and most graphs resolve on the first try. PubGrub keeps that preference but learns from conflicts so it never re-explores a doomed branch.
- *How would you make the explanation better?* Carry the full derivation (why rails 7.2.0 was chosen in the first place: `Gemfile requires rails ~> 7.1`) and collapse version ranges (`rails >= 7.1.0, < 7.3 requires activesupport >= 7.1.0`), which is what PubGrub's incompatibility trail enables.
- *What's the complexity?* Exponential in the worst case; version selection with constraints is NP-complete. In practice the index is small per package, and lockfile pins cut the branching almost to nothing, which is why conservative updates are fast and full unlocks are the slow path.
- *What does "no unlock" buy a user?* A PR that changes one line in the lockfile is reviewable and bisectable. Dependabot tries that first and only widens the change set when it has to.

## Verification

- 2026-11-06, Ruby 3.4.10, RSpec 3.13.
- The reference (`starter/reference.rb.txt` copied over `resolver.rb` in `/tmp/skill-streak-ruby/wb04/`) passes all 28 examples: stage 1 6/6, stage 2 8/8, stage 3 6/6, stage 4 8/8.
- On the stubs as shipped, all 28 fail with `NotImplementedError`; stage 3's specs go through stage 2's `resolve`.
