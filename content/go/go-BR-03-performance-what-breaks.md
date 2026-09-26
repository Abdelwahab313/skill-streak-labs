---
lesson: go-BR-03-performance-what-breaks
title: "Performance: what breaks at scale"
skill: go
track: internals-performance
level: BR
status: verified
version-pin: "Go 1.23+"
question-count: 10
updated: 2026-09-26
---

## go-BR-03-performance-what-breaks-q01
```yaml
id: go-BR-03-performance-what-breaks-q01
skill: go
level: BR
lesson: go-BR-03-performance-what-breaks
format: what-breaks
difficulty: 5
tags: [sync-pool, buffer-reuse, memory-retention]
source: https://pkg.go.dev/sync#Pool
last-verified: 2026-09-26
status: verified
```

### Stem

To kill allocation churn, a proxy pools its response buffers:
`sync.Pool` of `*bytes.Buffer`, every handler does Get, uses, Reset,
Put. Allocations drop; the team ships it. Weeks later, resident memory
is 20× the working set. What broke?

### Scenario

99.9% of responses are ~4 KB. A rare admin export endpoint streams
~200 MB responses through the same pool.

### Options

- A) `Reset` leaks the old backing array by allocating a new one each
  call
- B) `sync.Pool` never frees anything, so pooling always trades
  permanent memory for allocations
- C) Pool contention serializes the handlers; memory is a red herring
- D) Buffers grow to fit their largest use and `Reset` keeps capacity:
  each export inflates some buffer to 200 MB, `Put` returns it, and
  the pool now hands multi-hundred-MB buffers to 4 KB requests —
  pinned until GC clears the pool. Dropping oversized buffers at Put
  (capacity threshold) or using a size-bucketed pool fixes it
### Answer

D

### Why

A pool recycles *whatever* was put in, and `bytes.Buffer` capacity is
a high-water mark — `Reset` zeroes the length, deliberately keeping
the array (that's its efficiency). So one giant consumer poisons the
pool for everyone: the classic guard is `if b.Cap() > threshold {
return }` before Put, letting outliers be garbage instead of
inventory. The standard library does exactly this: `fmt`'s printer
pool drops any buffer over 64 KiB before `Put`, with the comment
"Proper usage of a sync.Pool requires each entry to have approximately
the same memory cost" (fmt/print.go). Size-bucketed pools are the durable
version when large buffers are common.

### Why not

- A) Reset allocates nothing — the opposite: keeping the array is the
  designed behavior that bites here.
- B) Pool contents are reclaimed across GC cycles (with one-cycle
  survival via its victim cache); the problem is what's *in* it while
  it lives, not immortality.
- C) Pool Get/Put has per-P fast paths precisely to avoid
  serialization; contention isn't the observed symptom.
### Probe

You add the capacity cap at Put and memory recovers. What did the
export endpoint's latency just pay for that fix, and when would a
second, large-buffer pool be worth the complexity?

## go-BR-03-performance-what-breaks-q02
```yaml
id: go-BR-03-performance-what-breaks-q02
skill: go
level: BR
lesson: go-BR-03-performance-what-breaks
format: what-breaks
difficulty: 5
tags: [gc-mark-cost, pointer-density]
source: https://go.dev/doc/gc-guide
last-verified: 2026-09-26
status: verified
```

### Stem

An in-memory index holds 100 million entries as
`map[string]*Record`, where `Record` contains more strings. The
service meets its latency SLO at 10 M entries but GC CPU climbs
brutally on the way to 100 M — while allocation *rate* stays flat.
What breaks?

### Scenario

Entries are written once at startup and read forever; the GC guide's
cost model is the lens.

### Options

- A) The map's buckets fragment at that size, and lookups slow down —
  GC is a symptom of hash collisions
- B) The write-once pattern defeats the GC's ability to skip clean
  memory: the collector normally marks pages untouched since the last
  cycle as clean and avoids re-tracing them, but map internals
  rewrite bucket headers on every access for iteration randomness,
  so the whole index looks permanently dirty — a known limitation
  specific to maps, and moving the same data into slices would let
  the clean-page optimization engage and GC CPU fall back toward the
  10 M baseline
- C) Mark cost scales with the live heap's reachable pointers: every
  cycle re-traces 100 M map entries, string headers and Record
  pointers even though nothing changed — a huge static object graph
  taxes *every* GC forever. Flattening the design (pointer-free
  records, indices instead of pointers, interned/offset-encoded
  strings so the GC sees large pointerless spans) shrinks the
  traceable graph by orders of magnitude
- D) 100 M entries exceed what a Go map supports, causing continuous
  rehashing
### Answer

C

### Why

The GC guide's cost model says marking work is proportional to the
live, pointer-bearing heap — and a stable structure is *not* exempt:
Go's collector is non-generational, so the whole graph is re-marked
each cycle. Pointer-dense designs multiply that: each `*Record` and
each string header is an edge to chase (with cache-hostile access
patterns). The standard large-heap moves — value storage
(`map[uint64]Record` or big slices), string interning into one
arena-like `[]byte` with offsets, pointer-free structs the GC can
skip entirely — trade code ergonomics for a graph the GC barely
sees. GOGC tuning also helps (fewer cycles over a huge live heap) but
attacks frequency, not per-cycle cost.

### Why not

- A) Go maps don't degrade into collision spirals at scale by size
  alone; and the observed cost is GC CPU, not lookup latency.
- B) There is no "clean memory" generational optimization to disable —
  the absence of one is exactly the cost being paid.
- D) No such limit exists; maps grow by doubling and settle.
### Probe

Interning strings into one big buffer fixed GC — and then a
requirement lands to *delete* 1% of entries per day. What did the
arena-style layout just make hard, and what's your compaction story?

## go-BR-03-performance-what-breaks-q03
```yaml
id: go-BR-03-performance-what-breaks-q03
skill: go
level: BR
lesson: go-BR-03-performance-what-breaks
format: what-breaks
difficulty: 5
tags: [gogc-tuning, memory-limits, oom]
source: https://go.dev/doc/gc-guide
last-verified: 2026-09-26
status: verified
```

### Stem

Profiles show 30% of CPU in GC, so a team sets `GOGC=800` fleet-wide.
GC CPU falls to 4% and throughput jumps. Two weeks later, pods start
OOM-killing — but only during a specific nightly report. What broke?

### Scenario

Pods have an 8 GiB limit; steady-state live heap is ~800 MiB. The
nightly report temporarily doubles the live heap. No GOMEMLIMIT is
set.

### Options

- A) GOGC=800 disables the backup 2-minute forced collections, so
  memory only ever grows
- B) GOGC=800 lets the heap grow to ~9× the live set before
  collecting; at 800 MiB live that peaked near the 8 GiB limit
  already, and the report's ~1.6 GiB live set pushes the target far
  past it — the kernel kills the pod before the pacer ever intends to
  run. Pairing high GOGC with a GOMEMLIMIT below the container cap
  keeps the CPU win while bounding the peak
- C) High GOGC fragments the heap, and fragmentation — not live data —
  consumed the 8 GiB
- D) The nightly report leaked; GOGC just changed when the leak was
  noticed
### Answer

B

### Why

GOGC is a multiplier on live heap: the guide's tradeoff is exactly
"memory for CPU", and the failure is that the multiplier is applied
to a *variable* live set inside a *fixed* container. Steady state
merely looked fine near the edge; the first live-set excursion did
the arithmetic in the kernel's favor. This is the configuration the
guide's GOMEMLIMIT + generous GOGC combination exists for: cheap
cycles when memory is plentiful, forced pacing as usage approaches
the (soft) ceiling — with headroom below the hard cap because the
limit is soft and the runtime caps GC at 50% CPU rather than
guaranteeing the line holds.

### Why not

- A) The 2-minute forced cycle is independent of GOGC — and useless
  here anyway: the growth happens in minutes-long bursts, not idle
  hours.
- C) Span-based size classes keep Go fragmentation modest and roughly
  proportional; a 10× overshoot is pacing, not fragmentation.
- D) The report's memory is live-and-then-released working set;
  "leak" would show as monotonic growth across nights, which isn't
  the shape described.
### Probe

You set GOMEMLIMIT=7GiB and OOMs stop — but nightly-report latency
now spikes hard during its window. Explain the new spike, and argue
whether the right ceiling is 7 GiB, lower, or per-workload.

## go-BR-03-performance-what-breaks-q04
```yaml
id: go-BR-03-performance-what-breaks-q04
skill: go
level: BR
lesson: go-BR-03-performance-what-breaks
format: what-breaks
difficulty: 4
tags: [logging-cost, eager-formatting]
source: https://pkg.go.dev/log/slog
last-verified: 2026-09-26
status: verified
```

### Stem

A high-QPS service logs at Debug level in code, with the logger set to
Info in production: `logger.Debug(fmt.Sprintf("state: %+v", req))`
sprinkled through the hot path. "Disabled logs are free," the author
says. At 100 k req/s, what breaks?

### Scenario

`%+v` on `req` walks a struct with nested slices via reflection.

### Options

- A) Debug-level calls take a global logging mutex even when disabled
- B) slog queues the discarded records in memory until flush,
  which leaks
- C) The Sprintf runs *before* Debug is called — every request pays
  full reflection-based formatting and its allocations, then slog
  discards the string. The level check saved the I/O, not the work.
  slog's design fixes this when used as intended: pass attributes
  (`logger.Debug("state", "req", req)`) so formatting cost is deferred
  until after the level/Enabled check decides the record is live
- D) Nothing breaks: the compiler sees that the Debug call is a no-op
  at the configured level and eliminates the argument expressions as
  dead code — Go's escape analysis and inliner routinely prove
  `fmt.Sprintf` results unused and drop the whole call chain, so the
  disabled path compiles down to a single level comparison at every
  call site, which is exactly the "disabled logs are free" behavior
  the author is relying on
### Answer

C

### Why

Argument evaluation is unconditional in Go — the expensive expression
is done by the time the callee can decide anything. The slog package
is explicit about this design point: handlers check `Enabled` early
"to save effort", attributes defer conversion (`Any`, lazy
`LogValuer`), and the eager-Sprintf-into-a-disabled-level idiom is
the anti-pattern its API shape exists to eliminate. At 100 k req/s,
per-request reflection plus garbage is a real CPU/GC tax invisible in
any log output — the worst kind of hot-path cost, paid for data
nobody sees. The `Enabled()` guard (or `LogValuer` for the truly
expensive cases) is the escape hatch when an attribute is itself
costly to build.

### Why not

- A) slog holds no global lock on the disabled path; the cost is in
  the caller's argument list, which is the point.
- B) Disabled records are dropped before handler processing; nothing
  queues.
- D) The compiler cannot elide calls with observable effects, and
  `fmt.Sprintf` on live data is not provably effect-free at compile
  time; no such optimization exists to rely on.
### Probe

A teammate counters: "then we lose rich debug logs exactly when an
incident makes us flip to Debug." Design the middle: how do you keep
near-zero disabled cost *and* full fidelity when enabled?

## go-BR-03-performance-what-breaks-q05
```yaml
id: go-BR-03-performance-what-breaks-q05
skill: go
level: BR
lesson: go-BR-03-performance-what-breaks
format: mcq
difficulty: 5
tags: [data-layout, pointer-slices, locality]
source: https://go.dev/doc/gc-guide
last-verified: 2026-09-26
status: verified
```

### Stem

A batch analytics engine iterates 50 M records per query. You chose
`[]Record` (values, 96 bytes each) over `[]*Record`, and it benchmarks
3× faster with lower GC time. Which argument correctly defends the
choice — and names the constraint that would flip it?

### Options

- A) The GC cannot free individual elements of `[]Record`, which is
  why it's faster but always leaks: a value slice is one allocation,
  so the collector skips per-element bookkeeping during the mark
  phase — but every element that becomes logically dead stays pinned
  by the slice header until the entire 50 M-element backing array is
  released at once, so long-lived analytical queries trade their 3×
  speedup for steady, unreclaimable memory growth
- B) `[]*Record` would exceed the maximum slice length at 50 M
  elements
- C) Values are always faster in Go because pointers require atomic
  loads
- D) Values give sequential memory: iteration is prefetch-friendly and
  cache-dense, and a pointer-free slice is one object the GC needn't
  trace element-by-element, versus 50 M separately-traced heap objects
  reached in random order. It flips when records must be *shared and
  mutated through multiple owners* (or are large and frequently
  reordered) — then per-element identity earns the indirection
### Answer

D

### Why

Two independent effects stack: hardware (contiguous 96-byte strides
stream through cache; pointer-chasing to 50 M scattered allocations
defeats prefetching) and the collector (the GC guide's cost model —
marking scales with reachable pointers; a pointerless `[]Record` is a
single large span the mark phase can effectively skip, while
`[]*Record` is 50 M edges plus 50 M objects). The flip condition is
about *semantics*, not speed: stable identity under mutation from
multiple references, cheap reordering of large elements, or optional
("nullable") entries are what pointers buy. Sorting large values
copies 96 bytes per swap — at some element size, an index/pointer
layer wins even for read-mostly data.

### Why not

- A) Element memory in a value slice lives and dies with the slice —
  there's no per-element leak semantics at all.
- B) Slice length limits are governed by address space and element
  size; 50 M pointers is ~400 MB, well within range.
- C) Pointer loads aren't atomic-instruction loads in Go's memory
  model for ordinary code; the claim is fabricated mechanics.
### Probe

The engine adds an optional 2 KB blob to 1% of records. Keeping
`[]Record` means 96 bytes → 2 KB × 50 M. What layout keeps both the
locality win and sparse blobs, and what did it cost you?

## go-BR-03-performance-what-breaks-q06
```yaml
id: go-BR-03-performance-what-breaks-q06
skill: go
level: BR
lesson: go-BR-03-performance-what-breaks
format: what-breaks
difficulty: 5
tags: [goroutine-memory, connection-scale]
source: https://go.dev/doc/faq#goroutines
last-verified: 2026-09-26
status: verified
```

### Stem

A push-notification gateway holds one goroutine per connected device
— read loop, write loop, so *two* per connection — and comfortably
serves 50,000 devices. The business signs a deal for 5 million. What
breaks first, and is the model salvageable?

### Scenario

Per the FAQ's design, goroutines start with a few KB of stack, grown
and shrunk as needed. Handlers are shallow; most connections are idle
for minutes at a time.

### Options

- A) Nothing — goroutines are free, so 10 M is as fine as 100 k
- B) Arithmetic, not architecture, breaks first: 10 M goroutines × a
  few KB minimum is tens of GB of stacks alone before buffers — but
  that's a *capacity plan* problem, not a scheduler one (idle parked
  goroutines cost ~zero CPU). Salvage options: shrink per-connection
  state (one goroutine instead of two, smaller buffers), shard across
  pods, or restructure the idle mass onto an event-driven core so
  memory scales with *active* connections
- C) The scheduler collapses first: beyond roughly a million
  goroutines, the per-P run queues and the global queue's lock become
  the bottleneck — even parked goroutines get periodically rescanned
  by the sysmon thread, so scheduling overhead grows superlinearly
  with total count regardless of how many are runnable, and CPU
  saturates on scheduler bookkeeping at 1-2 M goroutines long before
  memory is the constraint; only an event-driven rewrite escapes this
- D) Channel count becomes the limit; the runtime supports at most a
  few million channels
### Answer

B

### Why

The FAQ's pitch — stacks of "just a few kilobytes", and "It is practical
to create hundreds of thousands of goroutines in the same address
space" — is also the cost model to extrapolate honestly: parked
goroutines consume memory, not CPU, so 10 M of them is a RAM bill
(and longer GC stack-scan work) rather than scheduler death. Whether
that's "broken" is a sizing argument: tens of GB across a sharded
fleet may be perfectly rational given the model's simplicity, which
is a legitimate senior answer. The dishonest positions are the
extremes — "goroutines are free" ignores multiplication by 10 M;
"must rewrite to epoll" ignores that netpoller-backed idle
connections already don't burn threads, and that sharding is the
cheaper first lever.

### Why not

- A) "Cheap" times ten million is a real number; the FAQ says
  practical *hundreds of thousands* per process, not infinite.
- C) Parked goroutines aren't in run queues; scheduler cost tracks
  *runnable* goroutines, which idle devices don't produce.
- D) Channels are ordinary heap objects with no count ceiling beyond
  memory.
### Probe

You keep goroutine-per-connection but cut to one goroutine per
device. Walk the concrete mechanics: how do you multiplex reads and
writes safely on one goroutine, and what new head-of-line risk did
you accept?

## go-BR-03-performance-what-breaks-q07
```yaml
id: go-BR-03-performance-what-breaks-q07
skill: go
level: BR
lesson: go-BR-03-performance-what-breaks
format: order-steps
difficulty: 5
tags: [latency-incident, gc-triage]
source: https://go.dev/doc/gc-guide
last-verified: 2026-09-26
status: verified
```

### Stem

Production p99 latency doubled after a feature launch; CPU utilization
barely moved. You suspect memory/GC. Order the triage.

### Steps

- A) Compare heap profiles (live and alloc) against the pre-launch
  baseline to find the new allocation site or the new retention
- B) Confirm the GC hypothesis from runtime metrics: cycle frequency,
  pause and assist time, heap goal vs live heap (runtime/metrics or
  GODEBUG=gctrace=1)
- C) Ship the code fix for the identified site — or, if the trade is
  acceptable and the fix is slow, buy headroom now with
  GOGC/GOMEMLIMIT and schedule the fix
- D) Verify against the *same* p99 metric and GC metrics that the
  regression closed, and keep the new numbers as the next baseline
- E) Attribute the latency mechanism: assist-heavy marking on request
  goroutines vs pause-adjacent scheduling vs plain heap growth toward
  a limit

### Answer

B, A, E, C, D

### Why

Hypothesis before archaeology: GC metrics either confirm the story in
minutes (cycles far more frequent, assist time up) or save you from
profiling the wrong subsystem — the guide's observability section
exists for this gate. Profile diffs then localize *what* changed
(churn vs retention need different fixes), and the attribution step
picks the lever: assist pressure argues for cutting allocation rate
or raising headroom; retention argues for fixing the reference. The
knob-vs-fix ordering in C is the honest operational trade — a GOGC
bump is reversible mitigation, not a substitute — and D closes the
loop on the metric that paged you, not a proxy.

### Probe

gctrace shows cycles every 40 ms with high assist time, but the heap
profile diff is *clean* — no new sites. What class of change (not
visible as a new allocation site) produces exactly this signature,
and how do you catch it?

## go-BR-03-performance-what-breaks-q08
```yaml
id: go-BR-03-performance-what-breaks-q08
skill: go
level: BR
lesson: go-BR-03-performance-what-breaks
format: what-breaks
difficulty: 4
tags: [encoding-json, reflection-cost, serialization]
source: https://pkg.go.dev/encoding/json
last-verified: 2026-09-26
status: verified
```

### Stem

A telemetry ingester decodes ~1 GB/min of JSON into deeply nested
`map[string]any` values, extracts four fields, and discards the rest.
CPU profiles show the majority of time under `encoding/json` decode
paths and `runtime.mallocgc`. What breaks, and what's the defensible
fix path?

### Scenario

The schema is stable; the four fields sit at known paths. Latency SLO
is tight; the team proposes "just add more pods".

### Options

- A) Decoding into `map[string]any` materializes *every* field as
  boxed `any` values, maps, and strings — maximal reflection and
  allocation for data that's 95% discarded. Cheaper by construction:
  decode into a typed struct containing only the needed fields
  (unknown fields are skipped without building anything), or
  stream/scan to the four paths; scaling out multiplies the waste
  linearly with the bill
- B) The GC can't keep up with maps specifically; structs would GC
  faster but decode identically
- C) encoding/json has a known quadratic behavior on deeply nested
  input: every nesting level re-scans the remaining buffer to find
  its matching braces before descending, so cost grows with depth
  times payload size — the profile's decode-dominated shape is that
  pathology, no destination type can avoid it, and only switching to
  a streaming third-party parser (or flattening the telemetry schema
  upstream) brings the cost back to linear
- D) Nothing is wrong — JSON decode cost is irreducible, so more pods
  is the only lever
### Answer

A

### Why

The package decodes only what the destination demands: into a struct,
JSON keys with no matching field are parsed past and *dropped* — no
allocation per unused field — while `map[string]any` is an
instruction to build Go values for everything. For a stable schema
and four fields, the typed destination removes the bulk of both the
reflection work and the garbage; a `Decoder`-based token/stream
approach goes further for huge payloads. "Add pods" fails the
defense test: it buys latency headroom at linear cost while the
per-byte work — the actual regression driver — stays untouched.

### Why not

- B) Structs don't just GC better — they change what gets *built at
  all*, which is where the win is.
- C) No quadratic pathology applies here; the cost is honest
  linear work multiplied by a wasteful destination shape.
- D) The cost is highly reducible; the option confuses "we wrote it
  this way" with "the format demands it".
### Probe

A new requirement: unknown fields must be preserved and forwarded
verbatim downstream. Which part of your struct-based win survives,
and what's the cheapest design that satisfies pass-through?

## go-BR-03-performance-what-breaks-q09
```yaml
id: go-BR-03-performance-what-breaks-q09
skill: go
level: BR
lesson: go-BR-03-performance-what-breaks
format: what-breaks
difficulty: 4
tags: [defer-in-loop, resource-exhaustion]
source: https://go.dev/ref/spec#Defer_statements
last-verified: 2026-09-26
status: verified
```

### Stem

A nightly compaction job processes every segment file in a directory:

```go
func compactAll(dir string) error {
	for _, name := range names {
		f, err := os.Open(filepath.Join(dir, name))
		if err != nil {
			return err
		}
		defer f.Close()
		compact(f)
	}
	return nil
}
```

It worked for months. The dataset grows to 300,000 segments. What
breaks?

### Scenario

The process file-descriptor limit is 65,536.

### Options

- A) 300 k defers overflow the goroutine stack before any file limit
  is hit: each `defer` pushes a record holding the closure and its
  receiver onto the deferring goroutine's stack, the stack grows
  toward its 1 GB default ceiling as the loop runs, and at roughly a
  quarter-million pending records the runtime fails the growth and
  panics with a stack overflow — the job dies mid-directory with
  files still open, and the fd limit never gets a chance to matter
- B) Deferred calls run at *function* return, not loop-iteration end —
  every file stays open until `compactAll` finishes, so around segment
  65k, `os.Open` starts failing with "too many open files" (and the
  deferred-closes list itself holds memory for 300 k records). Closing
  inside the iteration — explicit `f.Close()` after use, or the loop
  body extracted into a function so its defer fires per file — is the
  fix
- C) The defers execute in FIFO order, closing the wrong files first
- D) Nothing breaks; the OS closes files as soon as they're no longer
  read
### Answer

B

### Why

The spec is precise: deferred functions execute when the surrounding
*function* returns — the loop is invisible to defer's semantics. The
senior-grade part is recognizing the failure's shape: latent for
months, triggered purely by data growth, and misdiagnosed easily
because each iteration "has a defer right there". The
body-as-function refactor is usually the best fix because it keeps
defer's panic-safety per item; a bare mid-loop `Close` is fine until
someone adds an early `continue` above it.

### Why not

- A) The deferred-call records grow heap-side pressure, but the fd
  limit at 65k trips far before memory does at these counts.
- C) Order is LIFO, but with 300 k opens outstanding, ordering is
  irrelevant — nothing closes until the end regardless.
- D) File descriptors are held until Close or process exit; the OS
  reclaims nothing while the process runs.
### Probe

Your fix wraps the body in `func() { ... defer f.Close() ... }()`.
Reviewer: "closures in a hot loop — didn't you just add an allocation
per file?" Is the objection right, and does it matter at 300 k × once
per night?

## go-BR-03-performance-what-breaks-q10
```yaml
id: go-BR-03-performance-what-breaks-q10
skill: go
level: BR
lesson: go-BR-03-performance-what-breaks
format: what-breaks
difficulty: 5
tags: [gomaxprocs, cgroups, cfs-throttling]
source: https://pkg.go.dev/runtime#GOMAXPROCS
last-verified: 2026-09-26
status: verified
```

### Stem

A Go 1.23 service moves from VMs onto Kubernetes: 64-core nodes, pods
capped at `cpu: 2`. Same binary, same load per instance — but p99
latency degrades badly, with periodic ~100 ms stalls. What breaks?

### Scenario

No GOMAXPROCS configuration anywhere; the container runtime enforces
the CPU quota via CFS (100 ms enforcement periods).

### Options

- A) On Go 1.23, GOMAXPROCS defaults to the *node's* visible CPUs —
  64 — regardless of the cgroup quota. Up to 64 threads' worth of
  parallel work (GC included) burns the 2-CPU quota early in each
  100 ms CFS period, and the kernel throttles the whole pod for the
  remainder: tail latency arrives in quota-period-sized stalls.
  Setting GOMAXPROCS≈2 (env var, or automaxprocs) aligns runtime
  parallelism with the quota — Go 1.25's runtime does this
  cgroup-awareness by default, but a 1.23 binary must do it itself
- B) Kubernetes throttles syscalls, and Go's netpoller is
  incompatible with CFS
- C) Nothing Go-specific — any process under a CFS quota stalls
  identically once it exhausts its allocation, regardless of thread
  count or runtime: the kernel enforces the 2-CPU budget per 100 ms
  enforcement period and suspends the whole cgroup when it is spent,
  so a single-threaded C server, a JVM, and this Go binary all see
  the same quota-period stalls at the same offered load; the fix is
  raising the limit or lowering the load, no runtime knob changes the
  arithmetic the kernel enforces, and the p99 shift is simply the
  cost of moving from dedicated VMs to shared, quota-managed nodes
- D) The scheduler panics when cores exceed the quota, restarting
  pods
### Answer

A

### Why

Through Go 1.24, the runtime's GOMAXPROCS default asks the machine
(`runtime.NumCPU`), not the cgroup — the mismatch is invisible in
CPU *totals* (quota is enforced) but brutal in *distribution*: burst
64-wide, exhaust 200 ms of quota (2 CPUs × 100 ms) in a few
milliseconds of wall time, then sit throttled while requests queue.
GC cycles make it spiky — background marking fans out across all Ps.
The Go 1.25 runtime made GOMAXPROCS cgroup-aware (respecting the
quota, and updating as it changes), which is also the cleanest
statement of what the right value always was. On 1.23: set it
explicitly and re-verify the GC-CPU numbers, since fewer Ps also
changes GC pacing behavior.

### Why not

- B) CFS throttles CPU time, not syscalls; the netpoller is
  unaffected as such.
- C) Thread-per-core runtimes that size to the quota (or single-
  threaded processes) spread usage inside the period — the stall
  pattern is specifically a wide-parallelism-vs-narrow-quota
  artifact.
- D) Over-parallelism throttles; it never crashes.
### Probe

You set GOMAXPROCS=2 and the stalls vanish — but batch endpoints got
slower and someone proposes `cpu: 2` requests with no limit instead.
Argue the request-without-limit configuration: what does it fix,
and what fleet-level risk does it reintroduce?
