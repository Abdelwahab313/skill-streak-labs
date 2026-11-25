# Versions, Requirements and the Latest Resolvable

_Workbench · dependency updates · 4 stages · 100 min_

Practice brief for the Ruby track. Answer notes live in [README.md](README.md). Don't open them until you finish.

## Overview

Build the core of a dependency-update bot's update checker in plain Ruby: parse versions, read the requirement syntaxes of two ecosystems, and pick the version to propose. The interviewer gives you one stage at a time.

- Implement `starter/versioning.rb`. Every public method already has its Sorbet `sig`; read them, keep them, and don't change the specs.
- `sorbet-runtime` checks every sig when the method is called: a wrong argument type raises `TypeError` before your code runs, and a wrong return type raises too.
- Plain Ruby. Don't use `Gem::Version` or `Gem::Requirement`; build the comparison yourself.
- Time box: stage 1 ~20 min, stage 2 ~20 min, stage 3 ~35 min, stage 4 ~25 min.

```ruby
module Versioning
  class Version;        end # stage 1
  class Requirement;    end # stage 2 (Bundler / RubyGems syntax)
  class NpmRequirement; end # stage 3 (npm syntax)
  class UpdateChecker;  end # stage 4
end
```

## Stage 1: Version

```ruby
Version.new(string)   # "1.2.10", "1.0", "1.0.0.rc1", "1.0.0-beta.2"
#segments             # [1, 2, 10]; [1, 0, 0, "rc", 1]; [1, 0, 0, "beta", 2]
#prerelease?          # any letter segment
#release              # the version without its pre-release part, as a Version
#major #minor #patch  # from the release part, missing parts are 0
#<=>                  # include Comparable
#to_s                 # the string you were given
```

Rules:
- A version starts with a digit. Parts are separated by `.` or `-`. A part like `rc1` splits into `"rc"` and `1`.
- Numeric segments compare as numbers: `1.2.10 > 1.2.9`.
- Missing segments count as zero: `1.0 == 1.0.0`.
- A letter segment sorts below any number, so `1.0.0.rc1 < 1.0.0`, and tags compare as strings: `beta < rc`.
- Comparing with a non-`Version` returns `nil` (and `==` is then `false`).
- Anything else (`""`, `"abc"`, `"1..2"`, `"1.2."`, `"v1.2"`, `"1.2.3+build"`, leading spaces) → `ArgumentError`.

Hidden tests: 12 tests.

<details><summary>Stage 2 (open after finishing stage 1)</summary>

## Stage 2: Requirement (Bundler syntax)

```ruby
Requirement.new(">= 1.0, < 2")
#satisfied_by?(version)  # true / false
#to_s                    # normalised: ">= 1.0, < 2"
```

Rules:
- Operators: `=`, `!=`, `>`, `>=`, `<`, `<=`, `~>`. No operator means `=`.
- Spaces after the operator are optional. Commas join constraints with AND.
- `~> 2.3` means `>= 2.3, < 3.0`. `~> 2.3.1` means `>= 2.3.1, < 2.4`. `~> 2` means `>= 2, < 3`.
- `~> 2.3` does not allow `3.0.0.rc1`: compare the upper bound against the candidate's release part.
- A requirement does not filter pre-releases on its own: `>= 1.0` allows `1.1.0.rc1`.
- Malformed (`""`, `"=> 1.0"`, `"~> abc"`, a trailing comma, `">> 1"`) → `ArgumentError`.

Hidden tests: 10 tests.

</details>

<details><summary>Stage 3 (open after finishing stage 2)</summary>

## Stage 3: npm ranges

```ruby
NpmRequirement.parse("^1.2.3 || >=2.5.0 <3")
#satisfied_by?(version)
```

Rules (a simplified npm `semver`):

| Range | Means |
|---|---|
| `^1.2.3` | `>=1.2.3 <2.0.0` |
| `^0.2.3` | `>=0.2.3 <0.3.0` |
| `^0.0.3` | `>=0.0.3 <0.0.4` |
| `^1.2`, `^0.x`, `^0.0` | `<2.0.0`, `<1.0.0`, `<0.1.0` (missing parts are 0 in the lower bound) |
| `~1.2.3`, `~1` | `>=1.2.3 <1.3.0`, `>=1.0.0 <2.0.0` |
| `1.x`, `1.2.*`, `1.2` | `>=1.0.0 <2.0.0`, `>=1.2.0 <1.3.0`, `>=1.2.0 <1.3.0` |
| `*`, `x`, empty | any version |
| `1.2.3` | exactly `1.2.3` |
| `1.2.3 - 2.3` | `>=1.2.3 <2.4.0` (partial upper bound covers the whole range) |
| `1.2.3 - 2.3.4` | `>=1.2.3 <=2.3.4` |
| `>=1.2`, `<2` | partial versions after `>`, `>=`, `<`, `<=` are padded with zeros |

- Space means AND (`>= 1.2.7` and `>=1.2.7` are the same token). `||` means OR.
- **Pre-releases:** a pre-release version matches a set only if it satisfies every comparator **and** some comparator in that set is itself a pre-release on the same `major.minor.patch`. So `>1.2.3-alpha.3` allows `1.2.3-alpha.7` but not `3.4.5-alpha.9`, and `^1.2.3` does not allow `2.0.0-rc.1`.
- Anything unreadable (`^abc`, `>>1`, more than three numeric parts such as `1.2.3.4.x`) → `ArgumentError`.

Hidden tests: 10 tests.

</details>

<details><summary>Stage 4 (open after finishing stage 3)</summary>

## Stage 4: UpdateChecker

```ruby
UpdateChecker.new(
  current: Version, requirement: Requirement, available: [Version],
  peer_requirements: [Requirement],                 # what other dependencies in the lockfile need
  ignored: [{ versions: [">= 2.1"] }, { update_types: [:major] }]
)
#latest_version
#latest_resolvable_version
#latest_resolvable_version_with_no_unlock
#lowest_security_fix_version(vulnerable: ["< 1.2.5"])
```

All four return a `Version` or `nil`.

- **Pre-releases** are skipped unless the current version is a pre-release.
- **Ignore rules:** a candidate is ignored if any rule matches it. A rule matches if the candidate satisfies any of its `versions` ranges (Bundler syntax), **or** its update type from `current` (`:major`, `:minor`, `:patch`) is in `update_types`.
- `latest_version`: the highest candidate that is not ignored.
- `latest_resolvable_version`: also satisfies every peer requirement. It may break the dependency's own `requirement` (the bot would widen the manifest).
- `latest_resolvable_version_with_no_unlock`: also satisfies the dependency's own `requirement` (a lockfile-only bump).
- `lowest_security_fix_version`: the **lowest** version newer than `current` that is in none of the `vulnerable` ranges and satisfies every peer. **Ignore rules do not apply**: a user ignoring major updates still gets the security fix.

Hidden tests: 10 tests.

</details>

## How to run

From `skill_streak_labs/ruby/`:

```sh
bundle exec rspec 04-workbench/01-version-requirement/starter
bundle exec rspec 04-workbench/01-version-requirement/starter/stage3_spec.rb
```

A reference solution is in `starter/reference.rb.txt`. It's a spoiler, so read it only after you finish.
