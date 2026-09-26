---
lesson: go-BR-01-concurrency-tradeoffs
title: Concurrency design tradeoffs
skill: go
track: concurrency
level: BR
status: verified
version-pin: "Go 1.23+"
question-count: 10
updated: 2026-09-26
---

## go-BR-01-concurrency-tradeoffs-q01
```yaml
id: go-BR-01-concurrency-tradeoffs-q01
skill: go
level: BR
lesson: go-BR-01-concurrency-tradeoffs
format: what-breaks
difficulty: 5
tags: [unbounded-concurrency, backpressure]
source: https://go.dev/blog/pipelines
last-verified: 2026-09-26
status: verified
```

### Stem

A webhook processor spawns one goroutine per incoming event, each doing
a ~200 ms downstream API call. Normal load is 300 events/s; a partner's
replay job delivers 50,000 events in ten seconds. What breaks first?

### Scenario

No semaphore, no queue — `go handle(ev)` straight from the receive
loop. The downstream API is rate-limited at 1,000 requests/s.

### Options

- A) The Go scheduler thrashes: 50,000 goroutines exceed what the
  runtime can context-switch
- B) The downstream rate limiter rejects the flood, tens of thousands of
  in-flight goroutines pile up holding request payloads, memory climbs,
  and retries amplify the burst — the system has no backpressure point
  at which to say "not yet"
- C) Channel exhaustion: the runtime caps concurrent blocked receives
- D) Nothing — goroutines are cheap, so the burst drains at whatever
  rate the API allows
### Answer

B

### Why

Goroutines are cheap; the resources each one *holds* are not. With no
admission control, burst absorption happens implicitly in goroutine
stacks and payload buffers, and the downstream limiter turns excess
concurrency into failures and retry storms rather than queueing delay.
A bounded worker pool or semaphore (`chan struct{}` of size N, or
`errgroup.SetLimit`) moves the wait *before* resources are committed —
the caller blocks, or sheds, visibly. Sizing N against the downstream
budget (1,000 req/s × 0.2 s ≈ 200 in flight, per Little's law) makes
the limit principled instead of folklore.

### Why not

- A) 50,000 goroutines are routine for the scheduler (millions are
  feasible); scheduling is not the bottleneck, held memory and the
  downstream budget are.
- C) No such runtime cap exists; blocked goroutines cost only their
  own footprint.
- D) It drains *while* holding everything in memory and burning the
  API's rate budget on rejections — "eventually" is the failure, not
  the mitigation.
### Probe

Your semaphore fixes the spike — now the partner asks for strict
per-partner fairness during replays. Does a single global limit
provide it, and if not, what does?

## go-BR-01-concurrency-tradeoffs-q02
```yaml
id: go-BR-01-concurrency-tradeoffs-q02
skill: go
level: BR
lesson: go-BR-01-concurrency-tradeoffs
format: mcq
difficulty: 5
tags: [channels-vs-mutex, design-defense]
source: https://go.dev/doc/effective_go#sharing
last-verified: 2026-09-26
status: verified
```

### Stem

You guarded an in-process hit-counter map with a `sync.Mutex`. A
reviewer objects: "share memory by communicating — this should be a
goroutine owning the map, fed by a channel." Which argument best
defends the mutex *for this case*?

### Options

- A) The map could instead be lock-free: keep each counter as its own
  `atomic.Int64` so increments are single instructions with no lock
  word to fight over — a design that removes synchronization from the
  hot path entirely beats both the mutex and the reviewer's
  channel-owner rewrite at every core count, and it is where this
  code should end up
- B) The critical section is a nanoseconds-scale in-place update with
  no ownership transfer; a channel adds a serializing goroutine,
  per-operation scheduling, and an asynchronous API for what is a
  synchronous invariant — the slogan targets ownership handoff, not
  every shared word
- C) Channels are for pipelines only; using them for state is
  incorrect Go
- D) Mutexes are always faster than channels, so the choice is closed
### Answer

B

### Why

Effective Go's own framing is about *ownership*: channels shine when
data moves between stages and the sender genuinely relinquishes it.
A counter map has no transfer — every operation is *briefly enter,
mutate, leave*, which is the textbook mutex shape (the Go wiki's
mutex-or-channel guidance says exactly this: caches and state fit
locks). The channel version buys an extra goroutine to manage, reply
channels for reads, and shutdown semantics — complexity spent on no
gained correctness. Change the constraint — say, updates must be
processed in arrival order with side effects, or consumers are remote —
and the owning-goroutine design starts winning.

### Why not

- A) Per-key atomics can't maintain cross-key invariants or resize the
  map; it answers a different problem.
- C) An owner goroutine over a channel is a legitimate serialization
  pattern — it's just overkill here.
- D) Under heavy multi-core contention a sharded design beats both; the
  blanket claim is false and defends nothing.
### Probe

Reads turn out to outnumber writes 500:1. Does that move you off the
plain Mutex — and to what, before you'd reach for the channel design?

## go-BR-01-concurrency-tradeoffs-q03
```yaml
id: go-BR-01-concurrency-tradeoffs-q03
skill: go
level: BR
lesson: go-BR-01-concurrency-tradeoffs
format: what-breaks
difficulty: 5
tags: [buffered-channels, queue-sizing, backpressure]
source: https://go.dev/blog/pipelines
last-verified: 2026-09-26
status: verified
```

### Stem

To stop producers from ever blocking, a team sizes their job channel at
`make(chan Job, 100_000)`. Consumers process ~1,000 jobs/s. A deploy
doubles inbound rate to 2,000/s for twenty minutes. What breaks?

### Scenario

Jobs average 2 KB; SLO is "processed within 5 seconds of arrival".

### Options

- A) The buffer silently absorbs the overload until it holds ~100 s of
  backlog: every job now waits far past the 5 s SLO before anyone
  notices, memory grows by the queue's worth of jobs, and when the
  buffer finally fills the producers block anyway — the buffer deferred
  the reckoning and destroyed the latency signal
- B) Nothing — the buffer does its job and the backlog clears when load
  drops
- C) The channel allocates 100,000 slots up front, exhausting memory at
  startup
- D) Send/receive on a huge buffer gets slower as the buffer fills:
  the runtime is managing a 100,000-slot ring, so every enqueue and
  dequeue pays bookkeeping that grows with occupancy, and once the
  queue is deep the consumers are throttled by channel overhead
  itself — throughput collapses under the buffer's own weight long
  before the SLO is the visible problem
### Answer

A

### Why

A buffer changes *when* backpressure arrives, not *whether* — at 2× the
service rate, queue depth grows by 1,000 jobs/s until the cap. Little's
law turns that depth straight into latency: 100,000 queued ÷ 1,000/s =
100 s of wait, twenty times the SLO, while dashboards show "everything
flowing". Deep buffers are for *bursts shorter than drain capacity*;
for sustained overload the correct tools are visible: small buffers
that surface blocking quickly, load shedding (`select` + `default` to
reject), or scaling consumers. The failure a big buffer prevents —
brief producer blocking — is usually the cheap one.

### Why not

- B) It clears only after serving minutes-stale jobs — an SLO breach
  for the entire backlog, which for webhook/timeout-bound work means
  processing garbage.
- C) `make` does allocate the 100,000-element buffer up front (element
  size × capacity), but that cost is fixed and visible at startup, not
  the overload failure — the backlog and its latency are.
- D) Channel operations are O(1) regardless of buffer occupancy.
### Probe

Your producer is bursty — 10× spikes lasting two seconds, mean well
under capacity. Now defend a *nonzero* buffer: how do you size it, and
what metric tells you it's right?

## go-BR-01-concurrency-tradeoffs-q04
```yaml
id: go-BR-01-concurrency-tradeoffs-q04
skill: go
level: BR
lesson: go-BR-01-concurrency-tradeoffs
format: mcq
difficulty: 5
tags: [worker-pools, sizing, constraint-flips]
source: https://pkg.go.dev/runtime#GOMAXPROCS
last-verified: 2026-09-26
status: verified
```

### Stem

You sized a worker pool at `runtime.GOMAXPROCS(0)` workers for an
image-resizing service, and it saturates the CPUs beautifully. Which
change in constraints would most clearly *flip* that sizing decision?

### Options

- A) The images get larger, increasing per-job CPU time — each worker
  now pins its core for far longer per item, so a pool sized to the
  core count can no longer keep up and must grow well beyond
  GOMAXPROCS to hold throughput steady under the heavier per-item
  cost
- B) The workload shifts from pure CPU-bound resizing to calls against
  a remote storage API with 100 ms latency — workers now spend most of
  their time blocked, and matching CPU count leaves throughput on the
  table by orders of magnitude
- C) The service moves to a machine with more cores
- D) The team switches from JPEG to PNG encoding
### Answer

B

### Why

Pool-size-equals-core-count is correct exactly when workers keep a core
busy the whole time they hold a job. The moment jobs block on I/O, the
right bound becomes the *concurrency the dependency can absorb*
(Little's law: target throughput × latency), which for 100 ms calls is
hundreds or thousands — decoupled from GOMAXPROCS entirely, since
blocked goroutines don't occupy a P. The sizing rule didn't get tuned
wrong; its premise (CPU-bound) got invalidated. A, C and D all change
job *cost* or core count but preserve the premise, so the same rule keeps
working.

### Why not

- A) Bigger jobs mean fewer jobs/s at the same optimal worker count;
  the sizing logic is untouched.
- C) `GOMAXPROCS(0)` tracks the new core count by itself — the rule
  survives the hardware.
- D) A codec change moves the constant factor, not the CPU-bound
  nature.
### Probe

The workload becomes 50% CPU decode + 50% remote upload per job. One
pool or two — and what breaks with the single-pool compromise size?

## go-BR-01-concurrency-tradeoffs-q05
```yaml
id: go-BR-01-concurrency-tradeoffs-q05
skill: go
level: BR
lesson: go-BR-01-concurrency-tradeoffs
format: what-breaks
difficulty: 5
tags: [context-cancellation, goroutine-leaks]
source: https://go.dev/blog/context
last-verified: 2026-09-26
status: verified
```

### Stem

A search handler fans out to three backends and returns as soon as the
fastest responds, using `results := make(chan Result)` (unbuffered) and
three `go query(...)` sends. The handler reads one result and returns.
What breaks, and when?

### Scenario

The handler ignores `r.Context()`; goroutines send unconditionally on
`results`. Traffic is 200 requests/s, steady.

### Options

- A) The two losing goroutines per request block forever on the
  unbuffered send — a leak of ~400 goroutines/s that surfaces as
  creeping memory growth and, eventually, resource exhaustion hours
  later, long after the deploy that caused it
- B) The two losers panic when the handler's stack is reclaimed
- C) Sends on `results` fail with an error once the reader is gone
- D) The runtime's deadlock detector fires and crashes the process at
  the first abandoned send
### Answer

A

### Why

A goroutine parked on a channel send is live forever if no receiver
comes — the runtime can't collect it, and each one pins its stack, its
response buffer, and often a connection. The fix is structural, not
cosmetic: a buffered channel of capacity 3 lets losers complete their
send and exit (cheapest), or each query selects on
`ctx.Done()` versus the send, with the handler cancelling when done —
which also stops wasted backend work, not just the leak. The context
blog frames this as the package's purpose: when a request is cancelled or
times out, "all the goroutines working on that request should exit
quickly".

### Why not

- B) Goroutines are independent of their spawner's stack; nothing
  panics.
- C) Channel sends have no error path; they wait, which is the problem.
- D) The detector only fires when *all* goroutines are asleep; a
  serving process never trips it.
### Probe

You picked the buffered-channel fix because it's three lines. The
backends now bill per query — which part of the problem did your fix
leave unsolved, and does that flip you to the context design?

## go-BR-01-concurrency-tradeoffs-q06
```yaml
id: go-BR-01-concurrency-tradeoffs-q06
skill: go
level: BR
lesson: go-BR-01-concurrency-tradeoffs
format: order-steps
difficulty: 5
tags: [graceful-shutdown, draining]
source: https://pkg.go.dev/net/http#Server.Shutdown
last-verified: 2026-09-26
status: verified
```

### Stem

Order these steps for gracefully shutting down a service that has an
HTTP listener, a pool of background workers consuming a job channel,
and in-flight jobs that must not be lost.

### Steps

- A) Close the job channel so workers finish the backlog and their
  range loops terminate
- B) Stop admitting new work: begin `http.Server.Shutdown`, which stops
  accepting and lets in-flight handlers complete
- C) Force-exit anyway if a drain deadline passes, logging what was
  abandoned
- D) Wait for the worker WaitGroup so every accepted job completes
- E) Receive the shutdown signal and stop advertising the instance
  (readiness off, load balancer drains)

### Answer

E, B, A, D, C

### Why

The invariant is *never lose accepted work, never accept work you'll
lose*: first stop *new* arrivals (traffic off, then listener draining),
and only then close the producer side of the job channel — close
before Shutdown completes risks handlers sending on a closed channel,
a panic. Workers drain the buffer because a closed channel still
yields queued values; the WaitGroup converts "probably done" into
"done". The deadline exists because graceful shutdown without a
timeout is an outage generator: a stuck job turns deploys into hangs —
bounded patience, then honest abandonment with a log trail.

### Probe

Your jobs write to a database and take up to 90 s, but the
orchestrator sends SIGKILL 30 s after SIGTERM. Which step of this
sequence do you re-design, and what does the job system need to make
that safe?

## go-BR-01-concurrency-tradeoffs-q07
```yaml
id: go-BR-01-concurrency-tradeoffs-q07
skill: go
level: BR
lesson: go-BR-01-concurrency-tradeoffs
format: what-breaks
difficulty: 4
tags: [timers, select-loops, allocation-churn]
source: https://pkg.go.dev/time#After
last-verified: 2026-09-26
status: verified
```

### Stem

A consumer loop guards every message wait with a timeout:

```go
for {
	select {
	case m := <-msgs:
		handle(m)
	case <-time.After(30 * time.Second):
		return ErrIdle
	}
}
```

At 50,000 messages/s, what does this cost?

### Scenario

Module targets Go 1.23+. Messages normally arrive microseconds apart.

### Options

- A) Nothing measurable — `time.After` is backed by a shared global
  timer that select cases merely subscribe to
- B) Timers accumulate for the full 30 s each before anything reclaims
  them: at 50,000 messages/s that is roughly 1.5 million pending
  timers resident at steady state, each pinning its channel and its
  timer-heap entry until expiry, so memory balloons by hundreds of
  megabytes while the swollen timer heap slows the whole runtime —
  and this holds in all Go versions, because unstopped timers have
  always lived until they fire
- C) The select becomes unfair, starving the timeout arm entirely under
  load
- D) A fresh timer allocated and scheduled per message — hundreds of
  thousands of allocations and timer-heap operations per second of
  pure overhead (Go 1.23 made the abandoned timers collectable before
  expiry, fixing the old 30-second retention leak, but the churn
  remains); a single reused `time.Timer` with `Reset`, or
  `time.NewTimer` outside the loop, removes it
### Answer

D

### Why

Each `time.After` call creates a new runtime timer; in a hot loop that
is per-message allocator and timer-heap work that a profiler shows as
pure overhead. The version nuance is real: before Go 1.23 those timers
also *lived until expiry* — the documented leak warning — while 1.23's
timer rework made unreferenced, unstopped timers garbage-collectable,
downgrading the bug from leak to churn. The reused-timer version is
mildly fiddlier (Reset semantics) — a complexity-versus-allocation
tradeoff that's easy to defend at 50 k/s and not worth it at 5/s.

### Why not

- A) No shared timer exists; every call is a distinct allocation.
- B) That was the pre-1.23 behavior — with the stated pin, expiry-time
  retention no longer holds, and repeating it dates your knowledge.
- C) Select fairness is per-evaluation pseudo-random and unaffected by
  frequency; the timeout arm is simply never ready.
### Probe

Your teammate replaces it with one `time.Timer` and `Reset` but calls
`Reset` without draining after a non-fired stop. What failure did they
just re-introduce, and under which message-timing pattern does it show?

## go-BR-01-concurrency-tradeoffs-q08
```yaml
id: go-BR-01-concurrency-tradeoffs-q08
skill: go
level: BR
lesson: go-BR-01-concurrency-tradeoffs
format: what-breaks
difficulty: 5
tags: [errgroup, partial-failure, cancellation-scope]
source: https://pkg.go.dev/golang.org/x/sync/errgroup
last-verified: 2026-09-26
status: verified
```

### Stem

A nightly exporter uploads 500 independent files with
`errgroup.WithContext`, one `g.Go` per file, each upload honoring the
group context. File #17 hits a transient 503. What does the group
semantics do to the run?

### Scenario

Uploads are idempotent and independent; the business goal is "as many
files exported as possible, report failures".

### Options

- A) errgroup retries the failed upload with backoff before reporting
- B) The other uploads finish untouched; the group merely records the
  first non-nil error, so `Wait` returns file #17's 503 after all 500
  attempts complete — the run ends as a partial success with one
  reported failure and roughly 499 files exported as the business
  wanted
- C) The first error cancels the group context, so the other ~480
  in-flight and pending uploads abort — one transient failure converts
  into a mostly-empty export, because first-error-cancels is the wrong
  semantic for independent work
- D) The group deadlocks: the cancelled context stops `Wait` from
  returning
### Answer

C

### Why

`errgroup.WithContext` is *fail-fast* semantics: the context is
cancelled the first time any `g.Go` function returns non-nil, and
cooperative workers abandon their work. That is exactly right when the
results are conjunctive (all-or-nothing fan-out where partial results
are useless) and exactly wrong here, where each file has independent
value. For gather-all-errors work you want `errgroup.Group` *without*
WithContext (plus `SetLimit` for boundedness) and your own error
collection, or per-task retry inside the closure. The bug is choosing
the library's most famous constructor instead of matching failure
semantics to the work's structure.

### Why not

- A) errgroup has no retry machinery; it only propagates and cancels.
- B) True only for a plain `errgroup.Group` — the un-cancelled
  variant; `WithContext` exists to *not* behave this way.
- D) `Wait` returns after all functions return; cancellation
  accelerates that rather than blocking it.
### Probe

Now invert the requirement: the 500 calls assemble one page and the
page is useless if any fails, p99 budget 300 ms. Defend fail-fast —
and name the failure mode you accept by cancelling losers aggressively.

## go-BR-01-concurrency-tradeoffs-q09
```yaml
id: go-BR-01-concurrency-tradeoffs-q09
skill: go
level: BR
lesson: go-BR-01-concurrency-tradeoffs
format: what-breaks
difficulty: 5
tags: [lock-contention, sharding, scalability]
source: https://pkg.go.dev/sync#RWMutex
last-verified: 2026-09-26
status: verified
```

### Stem

A session store — one `map[string]*Session` behind one `sync.RWMutex` —
performs fine at 4 cores. The service scales to a 64-core box and
per-op latency *rises*. Writes are ~20% of traffic. What breaks?

### Scenario

Profiles show time in `sync.(*RWMutex).Lock/RLock` slow paths and
runtime futex calls, not in map operations.

### Options

- A) The map itself degrades: Go maps get slower as more cores read
  them
- B) GC pauses grow with core count: more cores drive more allocation
  throughput, the collector's mark assists and stop-the-world windows
  run hotter, and the futex time in the profile is goroutines parked
  during GC being misattributed to the mutex slow paths — the session
  store itself is fine, and tuning GOGC would recover the lost
  latency without touching the locking design at all
- C) RWMutex is broken above a fixed core count and falls back to a
  spinlock
- D) The single lock serializes 64 cores' worth of traffic through one
  cache line: writers block everything, readers pile up behind writer
  arrivals, and the lock word itself ping-pongs between cores —
  contention grows with core count while the protected work stays
  nanoseconds-cheap; sharding the map by key hash (N locks) restores
  parallelism
### Answer

D

### Why

A mutex-protected nanoseconds-scale critical section stops scaling the
moment arrival rate across all cores approaches the section's service
rate — adding cores adds waiters, and cache-coherence traffic on the
lock word adds latency even to the uncontended path. With 20% writes,
`RWMutex` buys little: writers flush the reader path constantly (and
the RWMutex writer-arrival behavior blocks *new* readers). Sharding
(e.g. 64 shards, hash the session ID) divides both the wait and the
cache-line pressure; per-shard RWMutex then actually helps the
read-heavy shards. `sync.Map` is the other candidate but its sweet
spot — append-mostly, disjoint key sets — doesn't match a churny
session store as well as sharding does.

### Why not

- A) Concurrent map *reads* scale fine; the map was never the profile's
  hot spot.
- B) GC work is visible as GC frames in profiles, not as futex waits
  under mutex slow paths.
- C) RWMutex semantics don't change with core count; the *cost* of
  contention does.
### Probe

You shard into 64 locks and p99 recovers — then a product feature
needs "count all active sessions" every second. What did sharding
just make expensive, and how do you serve that query without
re-serializing?

## go-BR-01-concurrency-tradeoffs-q10
```yaml
id: go-BR-01-concurrency-tradeoffs-q10
skill: go
level: BR
lesson: go-BR-01-concurrency-tradeoffs
format: what-breaks
difficulty: 5
tags: [pipelines, throughput, stage-balance]
source: https://go.dev/blog/pipelines
last-verified: 2026-09-26
status: verified
```

### Stem

A four-stage pipeline (read → parse → enrich → write) connects stages
with unbuffered channels, one goroutine per stage. Enrich takes 8 ms
per item; the others take ~1 ms. The team adds 1,000-slot buffers
between all stages to "improve throughput". What actually happens?

### Scenario

Input is a continuous stream, effectively unlimited. Measurements
follow a long soak, not the first minute.

### Options

- A) Throughput roughly quadruples: each stage now works independently
  at its own natural speed instead of lock-stepping through
  unbuffered handoffs, fast stages stop waiting for slow ones, and
  all four stages overlap fully — the decoupling win that buffered
  channels exist to provide, visible immediately and sustained in the
  steady state
- B) Memory grows without bound as the buffers absorb the stream
- C) Steady-state throughput stays pinned at enrich's ~125 items/s —
  buffers fill once and then every stage still moves at the
  bottleneck's pace; the fix that works is parallelizing the
  bottleneck stage (N enrich workers fanned in), buffers only smooth
  short bursts and decouple jitter
- D) The pipeline deadlocks once the first buffer fills
### Answer

C

### Why

In a chain, sustained throughput is min over stages — a queue in front
of the slowest stage fills, after which arrivals are gated by
departures, buffered or not. What buffers *do* buy: absorbing burst
variance, and letting fast stages batch work instead of
lock-stepping — real but bounded wins that a soak test sees through.
The structural fix is stage-level parallelism where the time goes
(the pipelines blog's fan-out/fan-in: several enrich workers reading
one channel, results merged), sized until enrich stops being the
minimum or its downstream dependency saturates.

### Why not

- A) That's what the first seconds look like, while buffers fill —
  the classic misleading benchmark window.
- B) Fixed-capacity buffers cap at 3 × 1,000 items; unbounded growth
  needs an unbounded queue.
- D) Full buffers block senders; blocking is backpressure, not
  deadlock (no cycle exists).
### Probe

You fan enrich out to 8 workers and throughput jumps — but the writer
now receives items out of input order, and the sink requires ordered
writes. What are your two options, and what does each cost?
