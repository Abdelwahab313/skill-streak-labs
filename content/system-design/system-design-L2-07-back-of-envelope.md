---
lesson: system-design-L2-07-back-of-envelope
title: Back-of-envelope estimation
skill: system-design
track: fundamentals
level: L2
status: verified
version-pin: none
question-count: 12
updated: 2026-09-26
---

## system-design-L2-07-back-of-envelope-q01

```yaml
id: system-design-L2-07-back-of-envelope-q01
format: mcq
difficulty: 2
tags: [qps, traffic-estimation]
source: https://www.cs.cornell.edu/projects/ladis2009/talks/dean-keynote-ladis2009.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

A service receives 100 million requests per day. Roughly what is its
*average* requests-per-second, using the standard estimation shortcut?

### Options

- A) ~100,000 QPS
- B) ~120 QPS
- C) ~12,000 QPS
- D) ~1,200 QPS (day ≈ 86,400 s, round to 10^5)

### Answer

D

### Why

The shortcut: a day is 86,400 seconds ≈ 10^5, so daily volume ÷ 10^5
gives average QPS — 10^8 / 10^5 = ~1,000, and using the truer 86,400
gives ~1,160. Estimation trades a ~15% error for arithmetic you can do
while talking; being within 2x is the goal, being off by 10x (the other
options) is the failure mode the shortcut prevents.

### Why not

- A) Confuses "requests per day / 1000" with per-second math.
- B) Off by 10x low — divided by 10^6.
- C) Off by 10x high — divided by 10^4, a common slip when "rounding"
  86,400 the wrong direction.

## system-design-L2-07-back-of-envelope-q02

```yaml
id: system-design-L2-07-back-of-envelope-q02
format: mcq
difficulty: 3
tags: [peak-traffic, provisioning]
source: https://sre.google/sre-book/addressing-cascading-failures/
last-verified: 2026-09-26
status: verified
```

### Stem

Average QPS came out to 1,200. Why is that number alone insufficient to
size the fleet, and what is the standard correction?

### Options

- A) Traffic is uneven — provision for peak load, estimated as the daily
  average times an explicitly stated peak factor
- B) The correction is to add 10% for safety
- C) QPS is irrelevant to capacity; only storage matters
- D) Averages overstate real load, because idle overnight hours inflate the
  mean — so the standard correction is to provision at half the daily
  average

### Answer

A

### Why

Daily averages flatten the diurnal curve: traffic concentrates into
waking hours and event spikes, so sizing to the average means being under
water every evening. Capacity planning works from peak load — the Google
SRE book's example sizes clusters from a peak of 19,000 QPS, not from an
average. The interview-grade answer states average QPS, multiplies by an
assumed peak factor, and *says the assumption out loud* so it can be
challenged.

### Why not

- B) 10% headroom on the average doesn't survive a 2x evening peak.
- C) Compute, bandwidth and storage are each sized separately — QPS
  drives the first two directly.
- D) Averages understate peaks; halving doubles the error.

## system-design-L2-07-back-of-envelope-q03

```yaml
id: system-design-L2-07-back-of-envelope-q03
format: mcq
difficulty: 3
tags: [latency-numbers, memory-vs-disk]
source: https://www.cs.cornell.edu/projects/ladis2009/talks/dean-keynote-ladis2009.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

Using the canonical "latency numbers" table (Dean/Norvig), roughly how
much slower is a random read from a spinning disk (seek ~10 ms) than a
read from main memory (~100 ns)?

### Options

- A) ~1,000x
- B) ~10x
- C) ~100,000x
- D) ~100x

### Answer

C

### Why

10 ms is 10^7 ns; against 10^2 ns for a memory reference that is a
10^5 — one hundred thousand fold — gap. This single ratio drives half of
system design: why caches exist, why databases avoid random I/O in
favor of sequential log writes, and why "just read it from disk per
request" designs fall over. (Flash storage shrinks the gap by orders of
magnitude, which is why the storage medium must be named in any estimate.)
Jeff Dean's "Numbers Everyone Should Know" lists main memory reference
100 ns and disk seek 10,000,000 ns.

### Why not

- A) ~1,000x understates the spinning-disk gap by two orders of
  magnitude — closer to what flash storage gives, so the wrong medium.
- B) 10x is the scale of L1-cache vs main-memory differences, not
  memory vs disk.
- D) 100x would make disks nearly usable as RAM; the real gap is three
  orders worse.

## system-design-L2-07-back-of-envelope-q04

```yaml
id: system-design-L2-07-back-of-envelope-q04
format: mcq
difficulty: 3
tags: [latency-numbers, network, cross-region]
source: https://www.cs.cornell.edu/projects/ladis2009/talks/dean-keynote-ladis2009.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

Per the canonical latency table, a round trip within a datacenter costs
~0.5 ms, while a California↔Netherlands round trip costs ~150 ms. What
design consequence follows directly?

### Options

- A) Datacenter-internal calls are free and can be unlimited
- B) A request path can afford many intra-datacenter hops, but even one
  synchronous cross-continent call dominates the latency budget —
  cross-region calls must be rare, batched, or asynchronous
- C) Cross-region calls should simply be retried more aggressively to
  compensate — issuing two or three attempts in parallel hides the 150 ms
  crossing behind the fastest response, so the latency budget is
  unaffected
- D) The numbers imply all services should run in one process

### Answer

B

### Why

The 300x gap means one ocean crossing costs the same as ~300 in-DC round
trips: a p99 budget of 200 ms absorbs dozens of local microservice hops
but not two sequential cross-region calls. This is why multi-region
architectures replicate data to keep reads local, and why chatty
protocols die the moment they span regions. The speed of light sets the
floor — no optimization removes it.

### Why not

- A) 0.5 ms hops still sum; 100 sequential ones is 50 ms. Cheap is not
  free.
- C) Retries add more round trips — amplifying, not compensating.
- D) In-process beats RPC, but the table argues for locality of
  *regions*, not abolishing service boundaries.

## system-design-L2-07-back-of-envelope-q05

```yaml
id: system-design-L2-07-back-of-envelope-q05
format: mcq
difficulty: 2
tags: [storage-estimation, capacity-planning]
source: https://www.cs.cornell.edu/projects/ladis2009/talks/dean-keynote-ladis2009.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

A photo service ingests 1 million photos/day at ~2 MB each. Roughly how
much raw storage does one year of ingest require (before replication)?

### Options

- A) ~7.3 PB
- B) ~730 TB
- C) ~730 GB
- D) ~73 TB

### Answer

B

### Why

2 MB × 10^6/day = 2 TB/day; × 365 ≈ 730 TB/year. The arithmetic is
deliberately trivial — the skill is keeping units straight through the
chain and then remembering the multipliers that follow: ×3 for
replication puts it over 2 PB, and thumbnails, versions, and growth
rate change the answer more than any precision in the inputs.

### Why not

- A) Slipped a decimal the other way (20 MB per photo).
- C) Three orders low — 2 GB/day territory, a units error (MB vs KB).
- D) Slipped a decimal — 200 KB per photo would give this.

## system-design-L2-07-back-of-envelope-q06

```yaml
id: system-design-L2-07-back-of-envelope-q06
format: what-breaks
difficulty: 3
tags: [bandwidth, capacity, units]
source: https://www.cs.cornell.edu/projects/ladis2009/talks/dean-keynote-ladis2009.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

An engineer sizes a video-serving fleet: "10,000 concurrent streams at
5 Mbps each — one server with a 10 Gbps NIC handles it, since 10,000 ×
5 = 50,000... kilobits, which is 50 Mbps." What breaks?

### Scenario

The design doc allocates one server. Launch expects 10,000 concurrent
5 Mbps streams.

### Options

- A) The estimate is right but ignores CPU — transcoding and TLS for
  10,000 streams, not the network, is what actually limits one server
- B) The server handles it because streams compress in aggregate
- C) Nothing — NIC bandwidth is not consumed by streaming
- D) The units — 10,000 × 5 Mbps is 50 *Gbps*, five NICs' worth; the
  estimate is 1,000x low and the server saturates at ~20% of launch
  traffic

### Answer

D

### Why

Mega × 10^4 stays mega only if you drop the multiplier's magnitude:
10^4 × 5×10^6 bps = 5×10^10 bps = 50 Gbps. Unit slips of exactly this
kind — Mb vs MB, K vs M, bits vs bytes (a further 8x trap) — are the
dominant failure mode of capacity estimates, which is why the
discipline is to write powers of ten explicitly and sanity-check the
result against a known reference (a 10 Gbps NIC ≈ 2,000 such streams).

### Why not

- A) At 50 Gbps demanded of a 10 Gbps port, the NIC saturates long
  before CPU matters.
- B) Independent compressed streams don't compress against each other;
  aggregate bandwidth is the sum.
- C) Streaming is almost purely NIC egress; bandwidth is exactly what
  it consumes.

## system-design-L2-07-back-of-envelope-q07

```yaml
id: system-design-L2-07-back-of-envelope-q07
format: what-breaks
difficulty: 3
tags: [read-write-ratio, cache-sizing]
source: https://www.cs.cornell.edu/projects/ladis2009/talks/dean-keynote-ladis2009.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

A team estimates database load for a social app using total QPS
(50,000) and provisions a write-optimized cluster. The read:write ratio
is actually 100:1. What breaks in the plan?

### Scenario

Capacity was sized as if the 50,000 QPS were uniform work. In reality
~49,500 are reads of a small hot set; ~500 are writes.

### Options

- A) The ratio only matters for billing, not architecture
- B) Nothing — 50,000 QPS is 50,000 QPS regardless of type
- C) The plan solves the wrong problem — reads dominate and mostly hit a
  small hot set, so a cache tier absorbs them cheaply, while the
  write-optimized cluster overpays for 500 writes/s and still serves
  reads poorly
- D) The writes overload the cluster — writes are always the bottleneck in
  any storage system, since each one must be replicated and fsynced, so
  the 500 writes/s will saturate the cluster long before the 49,500 reads
  ever matter

### Answer

C

### Why

Read/write ratio is the first fork in any storage estimate because the
two scale by different machinery: skewed, cacheable reads belong in a
cache (memory reference ~100 ns vs disk/network fetch 10^4–10^5x worse),
while writes size the durable store and its replication. Collapsing
them into one QPS number produces a cluster shaped for neither — the
classic correction is to state the ratio, size a cache for the read hot
set, and size the database for writes plus cache misses.

### Why not

- A) The ratio determines the entire storage topology.
- B) A read served from cache and a replicated durable write differ by
  orders of magnitude in cost.
- D) 500 writes/s is modest for any reasonable cluster; the miss is on
  the read side.

## system-design-L2-07-back-of-envelope-q08

```yaml
id: system-design-L2-07-back-of-envelope-q08
format: what-breaks
difficulty: 3
tags: [average-vs-percentile, latency-budget]
source: https://research.google/pubs/the-tail-at-scale/
last-verified: 2026-09-26
status: verified
```

### Stem

A page render fans out to 100 backend calls in parallel. Each backend
answers in ≤10 ms at the 99th percentile — "so the page is fast". What
breaks?

### Scenario

The page waits for all 100 responses. Each backend independently has a
1% chance of exceeding 10 ms.

### Options

- A) Nothing — parallel calls take the time of the average call
- B) The fan-out fails outright because 100 simultaneous connections exceed
  the per-host connection limits that browsers and HTTP clients enforce,
  so most of the calls never leave the local queue at all
- C) p99s add up: the page takes 1,000 ms exactly
- D) Most page loads hit at least one slow call — with 100 parallel
  calls, the chance that *none* exceeds its p99 is 0.99^100 ≈ 37%, so
  ~63% of pages are dragged past 10 ms by their slowest dependency

### Answer

D

### Why

Fan-out turns per-call tail latency into page-level *typical* latency:
waiting on the max of N samples means the tail probability compounds,
0.99^100 ≈ 0.366. This is the central result of "The Tail at Scale"
(Dean & Barroso, CACM 2013) — at scale you engineer the tail, not the
average, via hedged requests, tighter per-dependency budgets, or not
waiting for stragglers.

### Why not

- A) A parallel fan-out completes at the *maximum*, not the average, of
  its calls.
- B) This is server-side fan-out; connection pools handle it.
- C) Parallel latencies don't sum; the failure is probabilistic, not
  additive.

## system-design-L2-07-back-of-envelope-q09

```yaml
id: system-design-L2-07-back-of-envelope-q09
format: what-breaks
difficulty: 2
tags: [estimation-method, assumptions]
source: https://www.cs.cornell.edu/projects/ladis2009/talks/dean-keynote-ladis2009.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

In a design review, an engineer answers "we'll need 47.3 servers" from
a spreadsheet, with no stated assumptions. What breaks when the
estimate is used?

### Scenario

The inputs (users, request rate, payload size, peak factor) were all
themselves guesses of ±2x accuracy. The output is quoted to three
significant figures and becomes the procurement number.

### Options

- A) False precision hides ±10x uncertainty — nobody can challenge the
  buried assumptions, and the number gets treated as engineering fact
  when compounding ±2x inputs make the honest answer "tens to a hundred,
  dominated by the peak-factor guess"
- B) 47.3 rounds to 47, which is close enough by definition
- C) The estimate is wrong only if the spreadsheet has a formula error
- D) Nothing — more decimal places means a more careful estimate; an
  engineer who carries the computation to three significant figures has
  clearly modeled the system more rigorously than one who rounds to
  powers of ten, so the added precision earns trust in the procurement
  discussion

### Answer

A

### Why

An estimate's value is its *challengeable structure* — stated inputs,
visible arithmetic, and precision matched to input quality. Multiplying
four ±2x guesses yields up to ±16x spread; "47.3" is a costume of
certainty on top of that. The estimation discipline: state assumptions
first, round aggressively to powers of ten, and name which input the
answer is most sensitive to — that sensitivity, not the point value, is
the actionable finding.

### Why not

- B) The rounding error is the least of it; the input uncertainty is
  the story.
- C) Correct arithmetic on unexamined guesses is still a guess.
- D) Precision beyond input quality is *mis*information, not care.

## system-design-L2-07-back-of-envelope-q10

```yaml
id: system-design-L2-07-back-of-envelope-q10
format: fill-blank
difficulty: 2
tags: [powers-of-two, storage-units]
source: https://en.wikipedia.org/wiki/Byte#Multiple-byte_units
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the power-of-ten ladder used for quick storage arithmetic.

### Code

```
10^6 = MB, 10^9 = GB, 10^12 = TB, 10^15 = ____
```

### Answer

`PB` (accepted: `petabyte`, `petabytes`)

### Why

Fluency in the mega→giga→tera→peta ladder (each step ×1,000) is what
lets storage estimates run at conversation speed: 2 TB/day is 730
TB/year is ~0.7 PB, ×3 replication ≈ 2 PB. Losing a rung is losing
1,000x — the single most damaging class of estimation error.

## system-design-L2-07-back-of-envelope-q11

```yaml
id: system-design-L2-07-back-of-envelope-q11
format: order-steps
difficulty: 2
tags: [estimation-method, interview-technique]
source: https://www.cs.cornell.edu/projects/ladis2009/talks/dean-keynote-ladis2009.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

Order the steps of a defensible capacity estimate for a new system in a
design discussion.

### Steps

- A) State the assumptions: users, actions per user, payload sizes,
  read:write ratio, peak factor
- B) Compute the derived rates: QPS (average and peak), bandwidth,
  daily storage growth
- C) Sanity-check results against known reference points (one server's
  QPS, a NIC's bandwidth, one disk's capacity)
- D) Translate into resource counts: servers, cache size, storage with
  replication
- E) Identify the dominant term and which assumption the answer is most
  sensitive to

### Answer

A, B, C, D, E

### Why

Assumptions before arithmetic (so the reviewer can attack inputs, not
untangle outputs), rates before resources, and a sanity check *before*
committing to resource counts — catching the units error while it is
still one line of math. The closing sensitivity call ("this is all
about the peak factor; if it's 5x not 2x, double everything") is what
separates an estimate from a number.

## system-design-L2-07-back-of-envelope-q12

```yaml
id: system-design-L2-07-back-of-envelope-q12
format: order-steps
difficulty: 3
tags: [cache-sizing, hot-set, working-set]
source: https://www.cs.cornell.edu/projects/ladis2009/talks/dean-keynote-ladis2009.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

Order the reasoning chain for sizing a cache in front of a read-heavy
key-value workload.

### Steps

- A) Estimate the total dataset size and the access skew (what fraction
  of keys gets most of the traffic)
- B) Derive the hot working set: keys × value size for the
  traffic-dominating fraction
- C) Check the working set fits in the planned cache memory (with
  overhead headroom)
- D) Predict the hit ratio and compute the residual miss traffic
- E) Verify the backing store can serve that miss traffic at peak

### Answer

A, B, C, D, E

### Why

Cache sizing runs from data shape to consequences: skew determines the
working set (Zipf-like skews mean a few percent of keys carry most
reads), the working set determines memory, memory determines hit ratio,
and — the step teams skip — the *misses* still land on the database,
which must survive them at peak and during cold-cache restarts. A cache
sized without step E is an availability incident deferred.
