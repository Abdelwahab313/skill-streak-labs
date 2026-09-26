---
lesson: go-L3-08-modules-versioning
title: Module versioning
skill: go
track: tooling
level: L3
status: verified
version-pin: "Go 1.23+"
question-count: 12
updated: 2026-09-26
---

## go-L3-08-modules-versioning-q01
```yaml
id: go-L3-08-modules-versioning-q01
format: fill-blank
difficulty: 3
tags: [semantic-import-versioning, major-versions]
source: https://go.dev/ref/mod#major-version-suffixes
last-verified: 2026-09-26
status: verified
```

### Stem

You depend on `example.com/mod` at `v2.3.1`. Its `go.mod` declares
`module example.com/mod/v2`. Complete the import:

### Code

```go
import (
	"example.com/mod/____/feature"
)
```

### Answer

`v2`

Accepted variants: `v2` only.

### Why

Semantic import versioning: "starting with major version 2, module paths must
have a major version suffix like /v2 that matches the major version" — and
imports use the module path. This enforces the import compatibility rule: one
import path, one compatible API; incompatible majors are, by path, different
packages that can coexist in one build.

## go-L3-08-modules-versioning-q02
```yaml
id: go-L3-08-modules-versioning-q02
format: mcq
difficulty: 4
tags: [mvs, version-selection, build-list]
source: https://go.dev/ref/mod#minimal-version-selection
last-verified: 2026-09-26
status: verified
```

### Stem

Your module requires dep `X v1.2.0`; another dependency requires `X v1.5.0`;
X's latest release is `v1.9.0`. Which version does the build use?

### Options

- A) It errors and asks you to pin one version
- B) `v1.2.0` — the main module's requirement wins
- C) `v1.9.0` — the latest available release
- D) `v1.5.0` — the highest version any module in the graph *requires*
### Answer

D

### Why

Minimal version selection traverses the requirement graph "tracking the
highest required version of each module"; the result is the *minimum* set of
versions that satisfies every requirement. Nothing newer than what someone
asked for is ever chosen — that is what makes Go builds reproducible from
`go.mod` alone, with no lock file and no dependency solver.

### Why not

- A) Requirements on the same major are merged, not conflicting; only
  different majors are distinct modules.
- B) The main module's requirement is a *lower* bound like any other; semver
  compatibility within a major makes upgrading to v1.5.0 safe by contract.
- C) "Latest wins" is npm/pip-style resolution; MVS deliberately never
  chooses a version no one required, so a new upstream release cannot change
  your build.
## go-L3-08-modules-versioning-q03
```yaml
id: go-L3-08-modules-versioning-q03
format: mcq
difficulty: 3
tags: [go-sum, integrity, lock-files]
source: https://go.dev/ref/mod#go-sum-files
last-verified: 2026-09-26
status: verified
```

### Stem

What is `go.sum` for?

### Options

- A) It is Go's lock file: it pins the exact dependency versions used
  in the last successful build, the way package-lock.json or
  Cargo.lock do, and committing it is what guarantees teammates
  resolve identical versions
- B) It records cryptographic hashes of module content so later downloads are
  verified bit-for-bit — it does not choose versions
- C) It stores the MVS build list so it needn't be recomputed
- D) It caches the module download URLs for offline builds
### Answer

B

### Why

"The go.sum file contains cryptographic hashes of the module's direct and
indirect dependencies," and the go command checks every downloaded `.mod` or
`.zip` against them. Version *selection* is fully determined by
`go.mod` via MVS; `go.sum` defends against a proxy or repo serving different
bytes for the same version (supply-chain tampering). That is why deleting it
changes security posture, not build results.

### Why not

- A) The lock-file mental model imported from other ecosystems; Go's
  versions are already deterministic from `go.mod`.
- C) The build list is recomputed each time by design — it is cheap and
  deterministic.
- D) URLs are derived from module paths and GOPROXY; nothing is cached in
  go.sum.
## go-L3-08-modules-versioning-q04
```yaml
id: go-L3-08-modules-versioning-q04
format: what-breaks
difficulty: 4
tags: [replace-directive, main-module-scope]
source: https://go.dev/ref/mod#go-mod-file-replace
last-verified: 2026-09-26
status: verified
```

### Stem

A library team develops against a patched fork.

### Scenario

The library's `go.mod` ships with:

```
replace github.com/upstream/parser => github.com/ourorg/parser-fork v1.4.1
```

Their CI is green. A consumer then adds this library as a dependency. What
happens in the consumer's build?

### Options

- A) The consumer's build transparently uses the fork too
- B) The consumer's `go get` fails until they add the same replace to
  their own `go.mod`: the library's requirement on the replaced path
  cannot resolve from the consumer's context, so the go command
  reports the unresolved replacement and refuses to build until the
  directive is mirrored
- C) Go prompts the consumer to choose between upstream and fork
- D) The replace is ignored — replace directives apply only in the main
  module — so the consumer builds against the unpatched upstream parser, and
  anything relying on fork-only behavior breaks
### Answer

D

### Why

"replace directives only apply in the main module's go.mod file and are
ignored in other modules." The library's tests exercised the fork; its
consumers get upstream. If the fork fixes a correctness bug, the library is
silently broken exactly and only in other people's builds. Libraries that
need fork behavior must depend on the fork's path directly (or upstream the
fix).

### Why not

- A) Transitive replaces would let any dependency hijack module resolution
  for the whole build — prohibited by design.
- B) Nothing fails; the requirement on the upstream path resolves normally.
  Silence is what makes this dangerous.
- C) The go command never interactively arbitrates dependencies.
## go-L3-08-modules-versioning-q05
```yaml
id: go-L3-08-modules-versioning-q05
format: cloze-config
difficulty: 3
tags: [retract-directive, bad-releases]
source: https://go.dev/ref/mod#go-mod-file-retract
last-verified: 2026-09-26
status: verified
```

### Stem

`v1.5.0` of your module shipped with a leaked credential. The tag cannot be
deleted (builds depend on immutability). Complete the `go.mod` directive that
tells consumers not to use it:

### Config

```
module example.com/pipeline

go 1.23

____ v1.5.0 // contains leaked credentials, use v1.5.1
```

### Answer

`retract`

Accepted variants: `retract` only.

### Why

`retract` marks a published version as one that "should not be depended
upon": `go get` and `go mod tidy` skip it, and users on it see a warning via
`go list -m -u` — while the version stays available so existing builds don't
break. You publish the retraction in a *new* version (e.g. v1.5.1) whose
go.mod carries the directive; deleting tags would instead break checksums and
reproducibility.

## go-L3-08-modules-versioning-q06
```yaml
id: go-L3-08-modules-versioning-q06
format: mcq
difficulty: 4
tags: [pseudo-versions, untagged-commits]
source: https://go.dev/ref/mod#pseudo-versions
last-verified: 2026-09-26
status: verified
```

### Stem

A `go.mod` requires `v1.2.4-0.20191109021931-daa7c04131f5`. What does this
version identify?

### Options

- A) The v1.2.4 tag plus a local patch whose hash is appended
- B) The untagged commit `daa7c04131f5` made at the given UTC timestamp,
  ordered after the release `v1.2.3`
- C) A retracted version of v1.2.4
- D) An official pre-release of v1.2.4 published by the module author
### Answer

B

### Why

That is a pseudo-version: `vX.Y.(Z+1)-0.timestamp-commithash` denotes a
commit with no version tag whose nearest tagged ancestor is `vX.Y.Z`
(here v1.2.3). The `-0.` pre-release marker sorts it *before* any real
v1.2.4, and the timestamp keeps successive commits ordered. It is how
`go get example.com/mod@master` pins an exact commit while staying a valid
semver.

### Why not

- A) Nothing is patched; the hash *is* the identity of the plain upstream
  commit.
- C) Retraction is a go.mod directive, invisible in the version string.
- D) Author-published pre-releases look like `v1.2.4-beta.1` — no timestamp
  or hash; the `-0.` form is generated by the go command.
## go-L3-08-modules-versioning-q07
```yaml
id: go-L3-08-modules-versioning-q07
format: command-recall
difficulty: 3
tags: [go-install, tools, version-pinning]
source: https://go.dev/ref/mod#go-install
last-verified: 2026-09-26
status: verified
```

### Stem

Install version v0.24.0 of the `stringer` tool
(`golang.org/x/tools/cmd/stringer`) into your `$GOBIN` *without touching the
current module's go.mod*.

### Answer

`go install golang.org/x/tools/cmd/stringer@v0.24.0`

Accepted variants: any exact version or `@latest` in place of `@v0.24.0`.

### Why

Since Go 1.16, `go install pkg@version` builds the tool in module-aware mode
ignoring the current directory's go.mod entirely — the tool's own go.mod
decides its dependencies. `go get` inside a module would instead record the
tool as a dependency of *your* module, polluting go.mod with build-tool
requirements (the pre-1.16 `tools.go` era problem).

## go-L3-08-modules-versioning-q08
```yaml
id: go-L3-08-modules-versioning-q08
format: cloze-config
difficulty: 4
tags: [toolchain-directive, go-directive]
source: https://go.dev/ref/mod#go-mod-file-toolchain
last-verified: 2026-09-26
status: verified
```

### Stem

The module must compile with Go 1.23 language semantics, but the team wants
builds to run on at least go1.23.4 (a security point release). Complete the
directive:

### Config

```
module example.com/svc

go 1.23

____ go1.23.4
```

### Answer

`toolchain`

Accepted variants: `toolchain` only.

### Why

The `toolchain` directive (Go 1.21+) suggests a minimum Go toolchain for
working *on* this module: when it is the main module and the installed
default is older, the go command downloads and re-executes the named
toolchain. It must not be lower than the `go` directive, and it has no effect
when the module is consumed as a dependency — the `go` line, by contrast,
sets the language semantics wherever the module is built.

## go-L3-08-modules-versioning-q09
```yaml
id: go-L3-08-modules-versioning-q09
format: debug-snippet
difficulty: 4
tags: [major-version-suffix, go-get-errors]
source: https://go.dev/ref/mod#major-version-suffixes
last-verified: 2026-09-26
status: verified
```

### Stem

Upgrading a dependency to its new major version fails. What is wrong?

### Code

```console
$ go get example.com/mod@v2.0.0
go: example.com/mod@v2.0.0: invalid version: go.mod has post-v2 module path "example.com/mod/v2" at revision v2.0.0
```

### Options

- A) The module author forgot to tag v2.0.0; the tag must be re-pushed
- B) GOPROXY is serving a stale index; `GONOSUMCHECK=1` fixes it
- C) v2 of the module has a different module path; the command must be
  `go get example.com/mod/v2@v2.0.0`, and imports must change to the /v2 path
- D) `go get` cannot cross major versions; the go.mod must be edited
  by hand — the requirement line rewritten to v2.0.0 and `go mod
  tidy` run afterwards, since the resolver only moves within the
  major version it already has
### Answer

C

### Why

Major version 2+ is, by path, a different module: `example.com/mod/v2`.
Asking for `example.com/mod@v2.0.0` requests a v2 version under the v1 path,
which the module's own go.mod contradicts — hence the error. The upgrade is
mechanical but explicit: fetch the /v2 path and rewrite imports, which is
exactly the friction that makes major (breaking) upgrades a visible, opt-in
event.

### Why not

- A) The error proves the version exists and was inspected — its go.mod was
  read.
- B) Nothing here involves checksum verification or proxy staleness, and
  that variable is not the checksum switch anyway.
- D) `go get` handles majors fine when given the correct suffixed path.
## go-L3-08-modules-versioning-q10
```yaml
id: go-L3-08-modules-versioning-q10
format: mcq
difficulty: 3
tags: [goproxy, module-proxy, direct]
source: https://go.dev/ref/mod#module-proxy
last-verified: 2026-09-26
status: verified
```

### Stem

With Go's default configuration, where does `go get` fetch public modules
from?

### Options

- A) `https://proxy.golang.org` first, falling back to direct VCS checkout —
  the default is `GOPROXY=https://proxy.golang.org,direct`
- B) From `pkg.go.dev`, which mirrors module zips
- C) From a peer-to-peer module network seeded by the Go team
- D) Directly from each module's VCS repository: `go get` clones the
  repo over git (or hg/svn), checks out the requested tag, and builds
  from that working copy — the same fetch model it used before
  modules existed
### Answer

A

### Why

The default GOPROXY chain tries the Google-run module mirror, then the
keyword `direct` (VCS) for modules the proxy cannot serve. The proxy gives
immutable, cached zips (fast CI, survives deleted repos) and pairs with the
checksum database. Private code is excluded via GOPRIVATE, which bypasses
both proxy and checksum DB for matching paths.

### Why not

- B) pkg.go.dev is documentation; it reads *from* the module system, not the
  other way around.
- C) No such mechanism exists.
- D) Direct-VCS-always was GOPATH-era behavior; it is now only the fallback
  (or the result of `GOPROXY=direct`).
## go-L3-08-modules-versioning-q11
```yaml
id: go-L3-08-modules-versioning-q11
format: command-recall
difficulty: 3
tags: [go-mod-tidy, dependency-hygiene]
source: https://go.dev/ref/mod#go-mod-tidy
last-verified: 2026-09-26
status: verified
```

### Stem

Which command adds any requirements needed by the module's source files and
drops requirements nothing imports anymore (also fixing up go.sum)?

### Answer

`go mod tidy`

Accepted variants: `go mod tidy -v` (verbose), `go mod tidy -go=1.23`
(also setting the go directive).

### Why

`go mod tidy` reconciles `go.mod`/`go.sum` with the actual import graph:
missing requirements are added at their latest compatible versions, unused
ones removed, and checksums for the full build list recorded. Running it in
CI and diffing is the standard guard against drifting module files.

## go-L3-08-modules-versioning-q12
```yaml
id: go-L3-08-modules-versioning-q12
format: mcq
difficulty: 4
tags: [go-directive, language-semantics, compatibility]
source: https://go.dev/ref/mod#go-mod-file-go
last-verified: 2026-09-26
status: verified
```

### Stem

Two modules in one build declare `go 1.21` and `go 1.22` respectively. How
does the loop-variable scoping change (per-iteration variables, introduced in
1.22) apply?

### Options

- A) Whole-build: the lowest `go` directive wins, so both keep old semantics
- B) Whole-build: the toolchain version decides, so both modules get
  the new semantics — the compiler applies one consistent language
  definition everywhere, and a 1.22 toolchain therefore gives every
  loop in the build per-iteration variables
- C) Per module: files in the `go 1.22` module get new semantics, files in
  the `go 1.21` module keep the old sharing behavior — the `go` directive
  gates language changes
- D) The build fails: modules with different `go` directives cannot be mixed
### Answer

C

### Why

The `go` directive "sets the minimum version of Go required" and, since Go
1.21 is treated strictly, also selects which language semantics apply to that
module's files. Breaking-but-beneficial language changes (loopvar in 1.22)
ride this mechanism: old code keeps its old meaning until
its *own* module opts in, which is how Go ships semantic changes without a
flag day. (Runtime behavior changes such as `panic(nil)` in 1.21 use GODEBUG
defaults instead, which follow the main module's `go` line for the whole
program.)

### Why not

- A) Lowest-wins would let one stale dependency hold the whole build's
  semantics hostage.
- B) Toolchain-decides would silently change the meaning of unmodified
  dependency code — the exact thing the design avoids.
- D) Mixed `go` directives are the normal state of any real dependency
  graph.
