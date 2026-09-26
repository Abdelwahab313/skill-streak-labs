---
lesson: go-BR-02-api-design-defense
title: "API design: defend your choice"
skill: go
track: language-core
level: BR
status: verified
version-pin: "Go 1.23+"
question-count: 10
updated: 2026-09-26
---

## go-BR-02-api-design-defense-q01
```yaml
id: go-BR-02-api-design-defense-q01
skill: go
level: BR
lesson: go-BR-02-api-design-defense
format: mcq
difficulty: 5
tags: [interface-parameters, coupling]
source: https://go.dev/doc/effective_go#interfaces
last-verified: 2026-09-26
status: verified
```

### Stem

Your `Ingest(f *os.File) error` is criticized in review; you change it
to `Ingest(r io.Reader) error`. Which argument best defends the change —
and names its real cost?

### Options

- A) Interfaces are faster than concrete types because they avoid a
  pointer copy
- B) `io.Reader` prevents callers from passing a closed file
- C) Accepting interfaces everywhere is house style, and consistency
  beats case-by-case analysis: a codebase where every exported
  function takes interface parameters is uniformly mockable,
  reviewers stop relitigating signatures, and new contributors learn
  one rule instead of a judgment call — the change is right because
  the rule is right, and the rule pays for itself across the whole
  repository
- D) The function only ever reads a byte stream, so demanding a file
  couples callers to the filesystem and makes tests need temp files;
  `io.Reader` admits buffers, network bodies, and pipes. The cost:
  file-specific abilities (seeking, `Stat`, reopening) are now
  unreachable, so if ingestion ever needs two passes, the signature —
  not the implementation — must change again
### Answer

D

### Why

Effective Go's treatment of interfaces is about demanding only the
behavior used: parameters narrow to what the body needs, which
maximizes the caller's freedom and drops the test-fixture cost from
"temp file on disk" to `strings.NewReader`. The defense is honest
because it prices the flexibility: an interface parameter is a
*commitment to needing only that behavior* — a two-pass future breaks
it, and either the API grows a `ReadSeeker` variant or an internal
type-assertion fast path (the `io.Copy`-checks-for-`ReaderFrom` trick)
quietly reintroduces the dependency.

### Why not

- A) Interface calls add dynamic dispatch and can *cause* allocations;
  performance argues mildly against, not for.
- B) A closed file satisfies `io.Reader` and fails identically at
  `Read` time; no type prevents that.
- C) "Style says so" is the answer that dies at the second probe layer;
  the rule has a rationale or it has nothing.
### Probe

A profile later shows `Ingest` hot, and the concrete callers all pass
`*bytes.Reader`. Do you specialize the signature back, add an internal
type assertion, or leave it — and what does each choice cost?

## go-BR-02-api-design-defense-q02
```yaml
id: go-BR-02-api-design-defense-q02
skill: go
level: BR
lesson: go-BR-02-api-design-defense
format: what-breaks
difficulty: 5
tags: [error-wrapping, api-contract]
source: https://go.dev/blog/go1.13-errors
last-verified: 2026-09-26
status: verified
```

### Stem

Your storage package wraps its driver's errors:
`fmt.Errorf("get %q: %w", key, err)` where `err` comes from
`somedb.Driver`. Two years later you swap `somedb` for a faster
driver. What breaks?

### Scenario

Several large consumers you don't control run
`errors.Is(err, somedb.ErrTimeout)` and `errors.As` against somedb
types to implement their retry policies.

### Options

- A) `errors.Is` panics when the target sentinel's package is gone
- B) The build breaks loudly at consumers, which is annoying but safe
- C) Every consumer's error handling silently stops matching: `%w` made
  the driver's sentinels and types part of your public API, so the
  driver swap is a breaking change you never announced — retry
  policies degrade to "never retry" without a compile error
- D) Nothing — wrapping is an implementation detail; `errors.Is`
  matches on message text
### Answer

C

### Why

The Go 1.13 errors post states the rule this creates: when you wrap
with `%w`, you expose the underlying error to callers — "if you don't
want to commit to supporting that error as part of your API in the
future, you shouldn't wrap." The failure mode is the worst kind:
behavioral, silent, and in *other people's* code. The design choice is
real on both sides — wrap (`%w`) when the cause is a stable, meaningful
part of your contract; translate (`%v`, or your own exported
`ErrTimeout` mapped from the driver's) when the dependency is an
implementation detail you may replace.

### Why not

- A) `errors.Is` never panics on unmatched targets; it returns false,
  which is the whole problem.
- B) Their code still compiles against the still-existing somedb
  package; the errors simply never match again. No compiler is coming
  to help.
- D) `errors.Is` walks the wrap chain comparing values, not strings —
  and with the old driver gone from the chain, matching just fails.
### Probe

You choose translation: your own `ErrTimeout` sentinel, driver errors
mapped at the boundary. A consumer now asks for the *underlying*
driver detail in logs. How do you expose diagnostics without
re-committing to the driver in your API?

## go-BR-02-api-design-defense-q03
```yaml
id: go-BR-02-api-design-defense-q03
skill: go
level: BR
lesson: go-BR-02-api-design-defense
format: mcq
difficulty: 4
tags: [context-parameter, lifecycle]
source: https://pkg.go.dev/context
last-verified: 2026-09-26
status: verified
```

### Stem

A teammate proposes storing the request context in your client struct
(`c.ctx`) so method signatures stay short: `c.Fetch(id)` instead of
`c.Fetch(ctx, id)`. Which defense of the explicit parameter holds up?

### Options

- A) It's fine either way: the docs' first-parameter rule is a style
  convention from before generics reshaped API design, and a struct
  field is the same data reached by a different path — as long as the
  team documents that `c.ctx` holds the current request's context and
  remembers to reassign it at the top of each call, cancellation and
  deadlines flow exactly as they would through an explicit parameter
- B) A context's lifetime is per-call-chain, not per-object: a struct
  outlives requests, so the stored context is either stale (cancelled
  long ago) or wrongly shared across unrelated requests — the context
  docs say to pass it explicitly as the first parameter and never store
  it in a struct, precisely so cancellation and deadlines follow the
  call, not the object
- C) Storing a context makes the struct non-comparable
- D) Struct fields are slower to access than parameters
### Answer

B

### Why

The context package documentation states both halves of the rule: pass
Context explicitly as the first parameter, and do not store Contexts
inside struct types. The reasoning is lifecycle mismatch — a client
created at startup would carry a context that cancels nothing (or
worse, one request's deadline silently governing another's). The
explicit parameter is the mechanism by which *the caller controls how
long this work may run* composes down a call stack; hiding it breaks that
chain invisibly. (`http.Request` carrying its own context is the
well-known exception, and it proves the rule: there the object's lifetime
*is* the call's.)

### Why not

- A) Deadlines applying to the wrong request is a correctness bug, not
  a formatting preference.
- C) Comparability depends on the field's type; `context.Context` is an
  interface and doesn't inherently break it — and it's beside the
  point.
- D) Irrelevant nanoseconds; nobody's API design turns on field-access
  cost.
### Probe

Your client caches connections and must stop background keep-alives
when the *client* is shut down. That lifetime is object-scoped — what
do you use for it, and how does it coexist with per-call contexts?

## go-BR-02-api-design-defense-q04
```yaml
id: go-BR-02-api-design-defense-q04
skill: go
level: BR
lesson: go-BR-02-api-design-defense
format: what-breaks
difficulty: 5
tags: [constructor-evolution, options-pattern]
source: https://go.dev/blog/module-compatibility
last-verified: 2026-09-26
status: verified
```

### Stem

v1.0 ships `NewClient(addr string, timeout time.Duration) *Client`.
Over the next year the client needs TLS config, a retry policy, a
logger, and connection limits. What breaks as this API grows, and
which design would have absorbed the growth?

### Scenario

The module promises semver compatibility within v1; hundreds of
external callers exist.

### Options

- A) Every new capability forces a choice between breaking the
  signature (forbidden in v1) and multiplying constructors
  (`NewClientWithTLS`, `NewClientWithTLSAndRetry`, …); an options
  struct or variadic functional options would have let each addition
  be a new field or function — compatible, discoverable, and
  zero-cost for existing callers
- B) Nothing breaks: Go permits adding parameters to exported
  functions in minor releases
- C) Callers break at *runtime* as new parameters default to zero
  values
- D) The struct grows too large to return by pointer efficiently
### Answer

A

### Why

Changing a function signature is a compile-time breaking change, so a
positional constructor's parameter list is frozen the day v1 ships —
the module-compatibility post recommends exactly the two escape
hatches: a config struct (add fields freely; zero values mean
defaults) or variadic `Option` functions (`NewClient(addr,
WithTLS(cfg), WithRetry(p))` — existing calls untouched). The real
tradeoff between those two: option funcs read better at call sites
and permit validation per option, while a struct is simpler, easier
to serialize from config files, and doesn't grow package API surface
with every knob.

### Why not

- B) Adding a parameter changes the function type; every existing call
  fails to compile — the definition of a breaking change.
- C) Go has no default arguments, so there is no runtime version of
  this failure — it's fully compile-time.
- D) Struct size affects nothing here; pointers are pointer-sized.
### Probe

You pick functional options. A user now needs to build options
dynamically from a YAML file and asks for every option to be
introspectable. What does the options pattern make awkward here, and
would the config struct have been the better call for this consumer?

## go-BR-02-api-design-defense-q05
```yaml
id: go-BR-02-api-design-defense-q05
skill: go
level: BR
lesson: go-BR-02-api-design-defense
format: what-breaks
difficulty: 5
tags: [channel-apis, ownership]
source: https://go.dev/doc/effective_go#channels
last-verified: 2026-09-26
status: verified
```

### Stem

A watch library exposes its stream as
`func (w *Watcher) Events() <-chan Event` with an internal unbuffered
send loop. What breaks in consumers' hands?

### Scenario

One consumer does heavy per-event processing inline; another consumer
forgets to drain during its shutdown path. The library also needs to
deliver errors and end-of-stream.

### Options

- A) The channel makes consumer pace the library's problem: a slow
  reader stalls the internal send loop (or forces the library to
  choose buffering/dropping unilaterally), an abandoned reader leaks
  the sender goroutine forever, and errors need a second channel or an
  in-band variant type — the API surrendered flow control, lifecycle,
  and error signaling all at once. A callback or iterator design keeps
  those decisions inside the library
- B) Nothing — channels are Go's native streaming API and handle all
  of this
- C) Consumers can accidentally *send* on the channel, corrupting
  state
- D) The channel forces one-consumer semantics, and that is the only
  real limitation: each event is delivered to exactly one receiver,
  so a second subscriber silently steals half the stream instead of
  seeing a copy — a library that wants broadcast must build
  per-subscriber channels and a fan-out goroutine on top, but a
  consumer that wants the plain single-reader case gets exactly the
  right API from `Events()` with no further contract questions left
  to answer
### Answer

A

### Why

A raw channel in an API exports three commitments at once: who
provides backpressure (the reader, now), who ends the stream (unclear —
only senders may safely close), and how failures travel (channels
carry one type). Every corner becomes a contract question the type
signature can't answer: "must I drain after Stop?" The alternatives
internalize the choices — a `func(Event) error` callback gives inline
backpressure and error return; a pull-style iterator (Go 1.23
range-over-func `iter.Seq`, or `Next() (Event, error)` like
`bufio.Scanner`) makes pacing and termination explicit at every call.
Channels remain the right *internal* plumbing; exposing one is an
ownership transfer that needs to be the design's point (as in
`time.Ticker.C`, whose docs must still specify its buffering and drop
behavior) rather than a convenience.

### Why not

- B) Native plumbing, yes — but `Events()` answers none of the three
  contract questions, and each consumer answers them differently.
- C) The receive-only type `<-chan Event` already prevents consumer
  sends at compile time.
- D) Multiple consumers *can* share a channel (each event to exactly
  one); fan-out semantics is a fourth unanswered question, not the
  only one.
### Probe

You switch to a callback API and a consumer's callback blocks for 30
seconds. What's your policy — and where does the iterator design
place that same problem instead?

## go-BR-02-api-design-defense-q06
```yaml
id: go-BR-02-api-design-defense-q06
skill: go
level: BR
lesson: go-BR-02-api-design-defense
format: what-breaks
difficulty: 5
tags: [generics-vs-interfaces, api-complexity]
source: https://go.dev/blog/when-generics
last-verified: 2026-09-26
status: verified
```

### Stem

A refactor converts `Process(r io.Reader) error` into
`Process[R io.Reader](r R) error` "for performance and modernity".
The body only ever calls `r.Read`. What breaks or degrades?

### Scenario

The package is a public library; callers include code that stores
mixed reader implementations in one slice and processes them in a
loop.

### Options

- A) It fails to compile: interfaces cannot be used as constraints
- B) Nothing degrades: a generic version is strictly more general than
  the interface one, since any `io.Reader` still satisfies the
  constraint while concrete callers now get a monomorphized
  instantiation with direct calls instead of dynamic dispatch — the
  compiler stencils a specialized `Process` per reader type, so every
  existing caller keeps compiling and the hot paths get measurably
  faster for free
- C) Runtime panics when different concrete types flow through
  sequentially
- D) The mixed-readers caller stops working (`[]io.Reader` can't
  instantiate a single `R`), the API is harder to read and document,
  the compiler may stencil little or nothing since dispatch through
  the constraint can stay dynamic — and the blog's own rule says it:
  when a function's body only calls the parameter's methods, take an
  interface, not a type parameter
### Answer

D

### Why

"When To Use Generics" draws precisely this line: type parameters earn
their complexity when you need multiple types to interact through the
*same* type (containers, `[]T` returns) or when implementing generic
data structures — not when the body just invokes behavior, which is
what interfaces already do with less machinery. The claimed
performance win is speculative: Go's GC-shape stenciling shares one
instantiation across pointer-shaped types with dynamic method calls
inside, so the generic form can compile to essentially the interface
form plus ceremony. Meanwhile the caller-facing costs are concrete:
heterogeneous collections need the interface form anyway, error
messages worsen, and the signature commits the API to generics
forever (removing a type parameter is breaking).

### Why not

- A) Ordinary interfaces are valid constraints; the conversion
  compiles fine, which is what makes it seductive.
- B) Generality has a direction: `[]io.Reader` flows into an
  interface parameter but not into `[R io.Reader]` as a single
  instantiation.
- C) Type checking is entirely compile-time; there's no such panic.
### Probe

Now the same package wants `Map[T, U](s []T, f func(T) U) []U`.
Defend using generics *here* while having rejected them for
`Process` — what's the principled line between the two?

## go-BR-02-api-design-defense-q07
```yaml
id: go-BR-02-api-design-defense-q07
skill: go
level: BR
lesson: go-BR-02-api-design-defense
format: what-breaks
difficulty: 4
tags: [semantic-import-versioning, breaking-changes]
source: https://go.dev/blog/v2-go-modules
last-verified: 2026-09-26
status: verified
```

### Stem

A widely used module needs a genuinely breaking change: an interface
method's signature must change. The maintainer tags `v2.0.0` on the
same module path (`github.com/acme/kit`) without touching `go.mod`.
What breaks?

### Scenario

Downstream modules depend on `github.com/acme/kit v1.x` via normal
module requirements.

### Options

- A) All v1 users are force-upgraded on their next `go get -u` and
  break immediately: the tooling sees a higher semver tag on the
  module path it already tracks, resolves to v2.0.0 as the newest
  release, and every downstream build fails on the changed interface
  method — the ecosystem absorbs the break at whatever pace people
  happen to run updates, which is exactly what semver tagging was
  supposed to prevent
- B) The ecosystem can't actually adopt it: for modules, major version
  2+ must live at a distinct module path (`…/kit/v2` in go.mod and in
  every import); without the suffix, tooling treats v2.0.0 as
  incompatible-but-same-path (v1 consumers are protected from
  auto-upgrading, but nobody can require both, and `+incompatible`
  semantics make the tag a dead end for a maintained library)
- C) Nothing — semver alone communicates the break and Go tooling
  respects it
- D) The tag is rejected by the module proxy as malformed
### Answer

B

### Why

Semantic import versioning enforces the import compatibility rule — "If
an old package and a new package have the same import path, the new
package must be backwards compatible with the old package" — and the v2
blog post lays out
the required mechanics — module path gains `/v2`, imports change, v1
and v2 become *different packages* that can coexist in one build
(solving the diamond-dependency problem a plain semver bump cannot).
The path-less v2 tag strands the release: modules-aware consumers
won't be moved to it automatically, requiring it needs the
`+incompatible` escape hatch (only available for pre-modules repos
without a go.mod at the tag), and the maintainer ends up re-tagging.
The deeper design point: the /v2 ceremony is deliberate friction —
pricing a breaking change at *every consumer edits every import*
pushes API design toward compatible evolution first.

### Why not

- A) The opposite: since v2-without-suffix is not a valid upgrade
  target within the v1 path's compatibility contract, v1 users stay
  put — safety, but also unreachability.
- C) Go's tooling enforces compatibility *by path*, not by trusting
  tags; that's the whole divergence from plain semver.
- D) Proxies accept the tag; validity isn't the issue, adoptability
  is.
### Probe

Given the /v2 migration cost across hundreds of consumers, argue for
shipping the change *without* a major version — what compatible
mechanism (new method, new interface, or new package) gets you the
new signature, and what permanent wart does each leave?

## go-BR-02-api-design-defense-q08
```yaml
id: go-BR-02-api-design-defense-q08
skill: go
level: BR
lesson: go-BR-02-api-design-defense
format: order-steps
difficulty: 4
tags: [deprecation, compatible-evolution]
source: https://go.dev/blog/module-compatibility
last-verified: 2026-09-26
status: verified
```

### Stem

`kit.Parse(data []byte) (*Doc, error)` must be superseded by a
context-aware, options-taking successor — within v1, breaking no one.
Order the steps.

### Steps

- A) Mark the old function's doc comment with a `Deprecated:` paragraph
  pointing at the successor (tooling and pkg.go.dev surface it;
  linters flag new uses)
- B) Add `ParseContext(ctx context.Context, data []byte,
  opts ...Option) (*Doc, error)` alongside the old function
- C) Reimplement `Parse` as a thin wrapper delegating to the successor
  so behavior can never drift between them
- D) Migrate your own repo, examples, and README to the successor so
  the deprecated form stops propagating by copy-paste
- E) Remove `Parse` — but only in a future v2, if one ever happens for
  stronger reasons than this cleanup

### Answer

B, C, A, D, E

### Why

Additive-then-delegate-then-deprecate is the compatible-evolution
recipe; the module-compatibility post's `database/sql` example adds
`QueryContext` and reimplements `Query` to call it "to avoid copying
code". The successor must exist and be
proven before anything points at it; delegation next, because two
independent implementations of the same parse are a divergence bug
factory; only then the `Deprecated:` marker, which is documentation
plus lint pressure, never enforcement. Removal is priced honestly:
deleting an exported identifier is a breaking change, so an orphaned
`Parse` wrapper costing three lines forever is usually the right
trade against a /v2 migration for the whole ecosystem.

### Probe

Eighteen months later, telemetry says 40% of callers still use
`Parse`, mostly via one popular framework. What do you do about that
40% — and what does the answer say about whether deprecation without
removal actually works?

## go-BR-02-api-design-defense-q09
```yaml
id: go-BR-02-api-design-defense-q09
skill: go
level: BR
lesson: go-BR-02-api-design-defense
format: what-breaks
difficulty: 4
tags: [sentinel-errors, string-matching]
source: https://go.dev/blog/go1.13-errors
last-verified: 2026-09-26
status: verified
```

### Stem

A library reports lookup misses with
`fmt.Errorf("config key %q not found", key)` — no exported sentinel.
It's now load-bearing infrastructure. What has this design already
caused downstream, and what does any error-message improvement do?

### Scenario

Grep across consumers shows widespread
`strings.Contains(err.Error(), "not found")` used to distinguish
"missing key, use default" from real failures.

### Options

- A) Nothing is wrong: parsing error strings is the documented Go
  idiom
- B) The design is safe as long as the message never changes, which
  costs nothing
- C) Consumers were left with the error *text* as the only machine
  interface, so they built retry/default logic on string matching;
  the message is now a de-facto frozen API where rewording it breaks
  behavior across the ecosystem silently — exporting `ErrNotFound`
  (returned wrapped, matched via `errors.Is`) was the missing design,
  and retrofitting it means supporting both channels for a long
  deprecation window
- D) It's fine because `errors.Is` falls back to comparing error
  messages when no exported sentinel exists anywhere in the chain:
  the standard library added that path precisely for legacy packages
  like this one, so consumers who upgrade their `strings.Contains`
  checks to `errors.Is(err, ...)` with a target built from the same
  text keep working, and the library remains free to improve its
  wording later as long as the significant words survive the rewrite
### Answer

C

### Why

The Go 1.13 errors post frames Is/As as the machine-readable contract
precisely so that message text stays *for humans*. When a package
offers no sentinel or typed error for a semantically meaningful
condition, it hasn't avoided commitment — it has moved the commitment
into its prose, where no tool can see the dependency and no compiler
can flag the break. The honest position for a library is to decide,
per condition, *is this part of my contract?* — if yes, export the
sentinel and document that it's returned wrapped; if no, accept that
callers genuinely cannot branch on it and will file issues asking.

### Why not

- A) String matching is the documented *anti*-pattern the errors
  post's machinery exists to replace.
- B) "Never improve the message" is already a cost — and localization,
  added context (`%q` of the wrong field), or a typo fix will
  eventually violate it by accident.
- D) `errors.Is` compares values (or uses a custom `Is` method) —
  there is no string-comparison fallback of any kind.
### Probe

You export `ErrNotFound` and return it wrapped with the key name.
A consumer now asks which *key* was missing, programmatically. Where
does that datum belong — and why is parsing your improved message
still the wrong answer for them?

## go-BR-02-api-design-defense-q10
```yaml
id: go-BR-02-api-design-defense-q10
skill: go
level: BR
lesson: go-BR-02-api-design-defense
format: what-breaks
difficulty: 4
tags: [zero-values, constructors]
source: https://go.dev/doc/effective_go#allocation_new
last-verified: 2026-09-26
status: verified
```

### Stem

A library ships `type Registry struct { entries map[string]Entry }`
with methods that write to `entries`, plus a `NewRegistry()` that
initializes the map. What breaks for users, and what would a
zero-value-useful design have done?

### Scenario

Users naturally write `var r Registry` (or embed `Registry` in their
own structs) and call `r.Add(...)`.

### Options

- A) The compiler rejects `var r Registry` because a constructor
  exists
- B) Nothing breaks: Go zeroes every field to a usable state, and a
  zero map behaves like an empty one — lookups miss, `len` reports 0,
  and the first `Add` stores into the empty map exactly as it would
  after `make`, because map storage is allocated lazily by the
  runtime on the first write; `NewRegistry` is purely a readability
  convenience, not a correctness requirement
- C) Every zero-value path panics (`assignment to entry in nil map`) at
  first write — struct embedding and `var` declarations make the
  constructor optional-looking while it's secretly mandatory; lazy
  initialization inside `Add` (`if r.entries == nil`), as the stdlib
  does for types like `http.ServeMux` and `sync` primitives, would
  make the zero value simply work
- D) Reads panic too, so the bug at least surfaces immediately on any
  use
### Answer

C

### Why

Effective Go's allocation discussion holds up zero-value usability as a
design virtue — citing the `bytes.Buffer` docs ("the zero value for
Buffer is an empty buffer ready to use") and `sync.Mutex` —
because Go *manufactures* zero values everywhere: `var`, struct
fields, embedding. A type whose invariants require a constructor has
a contract the language won't enforce, and embedding is the cruelest
path: the user never even writes the type's name, and the panic
arrives at first write, possibly in production. The design options,
in preference order: make the zero value work (lazy init — costs one
nil check per write); if invariants genuinely need construction
(validation, resources), make misuse *loud and early*, and consider
unexporting the type behind an interface so the constructor is the
only door.

### Why not

- A) No such language mechanism exists; constructors are convention,
  which is the entire problem.
- B) `var m map[string]Entry` is nil: readable (lookups return zero
  values) but not writable — the asymmetry that makes this bug
  specifically a *write*-path landmine.
- D) Reads on nil maps succeed, so read-mostly usage can run for weeks
  before the first write panics — late, not early.
### Probe

Lazy init makes the zero value work — until two goroutines `Add`
concurrently to a fresh zero `Registry` and race on creating the map.
`NewRegistry` never had this problem. Does concurrency flip your
choice, or is there a design that keeps both properties?
