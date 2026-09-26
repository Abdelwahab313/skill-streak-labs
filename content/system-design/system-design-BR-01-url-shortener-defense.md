---
lesson: system-design-BR-01-url-shortener-defense
title: "URL shortener: defend your design"
skill: system-design
track: case-studies
level: BR
status: verified
version-pin: none
question-count: 10
updated: 2026-09-26
---

## system-design-BR-01-url-shortener-defense-q01

```yaml
id: system-design-BR-01-url-shortener-defense-q01
format: mcq
difficulty: 4
tags: [redirect-codes, caching, analytics]
source: https://www.rfc-editor.org/rfc/rfc9110.html#name-301-moved-permanently
last-verified: 2026-09-26
status: verified
```

### Stem

Your shortener must bill customers per click. You chose 302 (with
`Cache-Control: no-store`) over 301 for redirects, accepting a
server hit per click. Which argument best defends that choice?

### Options

- A) 301 is deprecated in modern HTTP
- B) 302 responses use less bandwidth
- C) 302 redirects resolve faster for the end user — browsers treat a
  temporary redirect as a lightweight hop and skip the cache lookup and
  history bookkeeping a permanent 301 triggers, so each click reaches
  the destination sooner, which matters most for customers billed on
  engagement
- D) 301 responses are cacheable by default, so browsers and proxies
  short-circuit repeat clicks without contacting the server — every
  cached redirect is an unbilled click; 302 keeps the click stream
  observable, which the billing requirement makes non-negotiable

### Answer

D

### Why

RFC 9110 makes 301 heuristically cacheable — a browser that cached
the mapping never returns, and neither does its click data. When
revenue is a per-click function, losing the request *is* losing
money, so the extra origin load of 302 is a cost paid deliberately.
Flip the constraint — no analytics, latency-obsessed, immutable links
— and 301 becomes the right answer; the constraint decides, which is
what makes this defensible rather than dogma.

### Why not

- A) 301 remains fully standard; "deprecated" is a fabricated
  tiebreaker.
- B) Response sizes are near-identical; bandwidth is noise against
  the billing signal.
- C) The user-visible latency difference is one redirect either way;
  cached 301s are faster *because* they skip you — the exact problem.

### Probe

A huge customer complains that redirect latency from Asia is 200 ms.
How do you cut it without going back to cacheable 301s?

## system-design-BR-01-url-shortener-defense-q02

```yaml
id: system-design-BR-01-url-shortener-defense-q02
format: mcq
difficulty: 4
tags: [key-generation, base62, hashing]
source: https://blog.x.com/engineering/en_us/a/2010/announcing-snowflake
last-verified: 2026-09-26
status: verified
```

### Stem

Constraints: 500M new links/year, 7-character base62 codes, no
noticeable collision handling cost at write time, horizontally
scalable writers. You chose pre-generated/counter-derived keys over
hashing the long URL. Which argument best defends it?

### Options

- A) Counter-derived ids are collision-free by construction, so
  writes never retry; hashing into 7 base62 chars must
  check-and-rehash on collision — a read-modify-write race under
  concurrent writers that grows with table fill
- B) Hashes cannot be represented in base62
- C) Hashing requires cryptographic hardware to be fast enough —
  computing a secure digest of every long URL on the write path
  saturates general-purpose CPUs at this scale, whereas incrementing a
  counter is essentially free for each horizontally scaled writer
- D) Counters produce shorter codes than hashes

### Answer

A

### Why

A truncated hash's collision probability rises with occupancy
(birthday effect at 62^7 ≈ 3.5 × 10^12 is small per write but
nonzero at 10^9 rows), and handling it needs an atomic
exists-check-then-insert cycle across shards — coordination in the
hot write path. Distributed sequence schemes (Snowflake-style ids,
or pre-allocated key ranges handed to each writer) make uniqueness a
property of *allocation*, not verification. The trade you accept:
sequential codes are enumerable, so you add a mixing step
(bijective permutation) if scan-resistance matters — name that in the
defense before the interviewer does.

### Why not

- B) Any bit string encodes in base62; representation is trivial.
- C) Non-cryptographic hashing is nanoseconds; speed was never the
  issue — correctness under concurrency is.
- D) Code length is fixed at 7 by the requirement, for either scheme.

### Probe

Same-URL-same-code deduplication is now requested (marketing wants
one canonical short link per target). Does your counter scheme
survive, and what do you add?

## system-design-BR-01-url-shortener-defense-q03

```yaml
id: system-design-BR-01-url-shortener-defense-q03
format: what-breaks
difficulty: 4
tags: [read-path, cache, read-write-ratio]
source: https://www.cs.cornell.edu/projects/ladis2009/talks/dean-keynote-ladis2009.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

Your shortener serves 100:1 reads:writes at 20k redirects/s, p99
budget 50 ms. You put a Redis cache in front of the database for
lookups. A reviewer says the cache is unnecessary complexity — "the
database has an index". What breaks without the cache?

### Scenario

Redirect lookups are single-key point reads. The database is one
primary with two replicas. Peak is 20k reads/s with viral spikes to
5x. The dataset (billions of mappings) exceeds database RAM.

### Options

- A) Writes slow down because reads hold table locks
- B) Nothing breaks — the index makes every lookup a logarithmic B-tree
  seek, which at billions of rows is only a handful of page reads, so
  indexed point reads on the replicas are effectively equivalent to
  cache hits even at the 5x viral peak; the cache only duplicates what
  the index already provides, at extra operational cost
- C) Steady state may hold, but the p99 and spike story collapses:
  disk-bound point reads at the long tail miss the 50 ms budget, and
  a 100k/s viral spike concentrated on a few keys hammers the
  replicas — while a memory cache absorbs the skewed head almost
  entirely, since short-link traffic is precisely Zipf-shaped
- D) The database corrupts under read load

### Answer

C

### Why

The defense rests on workload shape, not fashion: read-dominated,
point-lookup, extremely skewed — the exact profile caches were
invented for. The tail of billions of mappings won't fit in database
RAM, so uncached p99 rides disk latency (Dean's table: disk seek
10 ms); the head (viral links) is a hot-key amplifier that a cache
flattens at about one in-datacenter round trip per hit (0.5 ms). Concede
the reviewer's kernel: if the whole mapping table *did* fit in
database memory and spikes were bounded, the cache would indeed be
removable complexity — state the crossover condition and the choice
defends itself.

### Why not

- A) MVCC point reads don't lock writers; the coupling is capacity,
  not locks.
- B) An index bounds *seeks*, not media latency; RAM-resident cache
  vs disk-resident tail is orders of magnitude at p99.
- D) Databases degrade to slow, not to corrupt, under read pressure.

### Probe

The cache fleet restarts cold after a deploy bug. What hits the
database in the next 60 seconds, and what two mechanisms keep it
alive?

## system-design-BR-01-url-shortener-defense-q04

```yaml
id: system-design-BR-01-url-shortener-defense-q04
format: what-breaks
difficulty: 5
tags: [custom-aliases, uniqueness, partition-choice]
source: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/V2globaltables_HowItWorks.html
last-verified: 2026-09-26
status: verified
```

### Stem

You run active-active in two regions on a multi-leader store with
LWW conflict resolution. Product adds custom aliases ("/my-brand").
Two customers claim the same alias simultaneously in different
regions; both get success responses. What breaks, and which redesign
do you defend?

### Scenario

Alias claims are writes to the same key from both regions.
Replication reconciles by last-writer-wins. Auto-generated codes
never conflicted because each region allocated from disjoint ranges.

### Options

- A) Both regions should check the other region synchronously before
  every write of any kind — each code creation, alias claim, and
  metadata update first confirms with the peer region that the key is
  free, so conflicts become impossible and the existing multi-leader
  topology and LWW settings can stay exactly as they are today
- B) Nothing breaks — LWW picks a winner, which is a resolution
- C) Uniqueness is a global invariant that multi-leader LWW cannot
  enforce — one customer's "successful" claim is silently overwritten;
  the defensible redesign routes *alias claims only* through a single
  serialization point (one home region or a consensus registry),
  keeping the read path and auto-code writes multi-region
- D) Aliases should be disabled because global uniqueness is
  impossible in distributed systems

### Answer

C

### Why

The bar-raiser move is scoping the strong consistency to the
operation that needs it: alias registration is rare,
latency-tolerant, and invariant-bearing — perfect for a serialized
path — while redirects (the 99.99%) and range-allocated code writes
stay partition-tolerant and local. "One customer paid for an alias
they don't own" is the failure mode LWW guarantees eventually;
resolution-without-notification is the disease, not a cure. Design
principle on display: consistency is a per-operation budget, spent
where invariants live.

### Why not

- A) Taxing every write (including the 100:1 read-adjacent code
  creation path) for an invariant only aliases carry inverts the
  budget.
- B) A winner exists but a *loser* was told "success" — acceptance
  followed by silent revocation is a broken contract, billable and
  brand-visible.
- D) Uniqueness is enforceable fine — at the cost of coordination for
  that operation; "impossible" overgeneralizes CAP.

### Probe

The single serialization region for aliases goes down. What do you
degrade — and what do you tell the product team about alias claims
during the outage?

## system-design-BR-01-url-shortener-defense-q05

```yaml
id: system-design-BR-01-url-shortener-defense-q05
format: what-breaks
difficulty: 4
tags: [analytics-path, async, write-amplification]
source: https://aws.amazon.com/builders-library/avoiding-insurmountable-queue-backlogs/
last-verified: 2026-09-26
status: verified
```

### Stem

Per-click analytics (timestamp, geo, referrer) must not add latency
to redirects, and clicks may not be silently lost beyond ~0.1%. You
chose: emit click events to a queue/log, aggregate asynchronously —
rejecting synchronous counter updates in the database. Defend it —
what breaks with the synchronous design under a 100k/s viral spike?

### Scenario

Synchronous alternative: each redirect does its lookup *plus* an
`UPDATE clicks SET count = count + 1` and an insert of the click row
before responding.

### Options

- A) The redirect path inherits the analytics write's failure and
  latency modes: the counter update is a hot-row lock convoy on viral
  links, the insert doubles write IOPS at the worst moment, and an
  analytics-side stall becomes a redirect outage — coupling the
  revenue path to the reporting path; the queue decouples them and
  spikes become consumer lag instead of user latency
- B) Synchronous counting is fine because databases are fast
- C) The async design loses all clicks whenever a consumer restarts
- D) The synchronous design is better because queues can't preserve
  event order

### Answer

A

### Why

The constraint pair (zero redirect latency impact, ≤0.1% loss) picks
the architecture: a durable queue with at-least-once delivery meets
the loss budget (with dedup at aggregation), while "increment on the
request path" welds your fastest, most spike-exposed operation to
your heaviest write pattern — the hot-row counter is the same
pathology as the L4 hot-keys lesson, self-inflicted. The honest
cost: analytics become eventually consistent (dashboard lag during
spikes), which the requirements permit. If the requirement were
*transactionally exact* per-click billing, the calculus shifts —
say so.

### Why not

- B) "Fast" databases still serialize increments to one row; physics
  of contention, not vendor speed.
- C) At-least-once queues redeliver after consumer restarts; loss
  requires dropping *acknowledged-unprocessed* work, which the design
  avoids.
- D) Partitioned logs preserve per-key order, and aggregation
  is commutative anyway — ordering is a non-issue here.

### Probe

Finance now wants clicks to be billable with exactly-once accuracy.
Which parts of your pipeline change, and which stay?

## system-design-BR-01-url-shortener-defense-q06

```yaml
id: system-design-BR-01-url-shortener-defense-q06
format: what-breaks
difficulty: 4
tags: [expiration, tombstones, storage-growth]
source: https://www.postgresql.org/docs/current/routine-vacuuming.html
last-verified: 2026-09-26
status: verified
```

### Stem

Links can carry expiry dates. A teammate proposes a nightly cron:
`DELETE FROM links WHERE expires_at < now()`. You countered with
lazy expiry on read plus small-batch background cleanup. What breaks
with the big nightly delete at billions-of-rows scale?

### Scenario

The table holds ~3 billion rows; ~20 million expire daily. The
database is the same primary serving 20k reads/s. Replicas apply the
primary's changes in commit order.

### Options

- A) Lazy expiry is wrong because expired links must physically
  vanish at the expiry instant
- B) A 20M-row delete in one pass is hours of write amplification —
  bloating the WAL, stalling replication (replicas replay the purge
  while reads pile up), thrashing indexes and cache — all scheduled,
  ironically, as a self-inflicted nightly incident; lazy check on
  read keeps expired links inert immediately, and trickle deletes cap
  the collateral damage per interval
- C) The cron approach is wrong only because cron is unreliable
- D) Nothing breaks — deletes are cheap because the rows are old:
  expired links sit in cold pages that no redirect touches, so removing
  20 million of them in one pass only rewrites pages already out of the
  buffer pool, contends negligibly with the 20k reads/s on hot rows,
  and the replicas apply the purge quietly in the background without any
  measurable effect on read latency

### Answer

B

### Why

Correctness (an expired link must not redirect) and reclamation (its
row must eventually go) have different deadlines — the first is
user-facing and instant via a `expires_at < now()` check at lookup;
the second is a housekeeping SLO measured in days. Splitting them
converts one massive mutation into a predicate plus bounded batches
(delete 10k, sleep, repeat — the pattern every large-table runbook
converges on). In PostgreSQL the delete does not even free the space:
VACUUM must later "recover or reuse disk space occupied by updated or
deleted rows", so 20M dead rows also land on vacuum at once. The nightly
big-bang couples both deadlines to the
worst possible mechanism: peak-size transactions on the serving
primary.

### Why not

- A) The redirect check enforces the expiry instant exactly; physical
  deletion timing is invisible to users.
- C) The scheduler is fine; the *batch size* is the weapon.
- D) Old rows still live in the same B-trees and replication stream
  as hot ones; age doesn't discount write cost.

### Probe

Legal adds "expired links must be physically erased within 24 hours"
(right-to-be-forgotten). Does your trickle design still comply, and
what do you tune or prove?

## system-design-BR-01-url-shortener-defense-q07

```yaml
id: system-design-BR-01-url-shortener-defense-q07
format: what-breaks
difficulty: 4
tags: [abuse, malware-links, blocklist]
source: https://developers.google.com/safe-browsing/v4
last-verified: 2026-09-26
status: verified
```

### Stem

Your shortener is being used to mask phishing URLs. You chose:
scan at creation against a threat feed (e.g. Safe Browsing),
*plus* re-check asynchronously post-creation, with a kill switch on
the redirect path — rejecting "scan on every redirect". Defend the
split. What breaks with scan-on-redirect?

### Scenario

Scan-on-redirect would call the threat-intelligence API
synchronously inside each of 20k redirects/s (p99 budget 50 ms).
Attackers also rotate: a URL benign at creation turns malicious
after the link is distributed.

### Options

- A) Creation-time scanning alone is sufficient since URLs don't
  change
- B) A third-party API call in the redirect hot path imports its
  latency and availability into yours (50 ms budget vs external p99),
  and at 20k/s the call volume is contractually and financially
  absurd — while creation-time scanning alone misses post-creation
  rotation; the create-scan + async re-scan + instant kill flag
  covers both windows without touching redirect latency
- C) Abuse is out of scope for infrastructure design
- D) Scan-on-redirect is superior because it is always current: every
  click is checked against the latest threat intelligence at the moment
  it happens, so a URL that turns malicious after distribution is
  blocked on its very next redirect, with no re-scan schedule to tune
  and no window in which a stale cached verdict lets a known phishing
  link through to the people clicking it

### Answer

B

### Why

The design separates *decision freshness* from *decision
enforcement*: scanning is expensive and third-party (do it async, on
creation and on a re-check schedule weighted toward new/high-traffic
links), while enforcement is a local bit checked in the redirect's
existing cache lookup — nanoseconds, no external dependency. The
attacker's rotate-after-distribution move defeats create-only
scanning, which is why the async re-check is load-bearing, not
optional. This is the general pattern for any expensive policy check
on a hot path: precompute the verdict, enforce the flag.

### Why not

- A) The *target* changes behavior after creation; immutability of
  the URL string is irrelevant.
- C) The shortener's reputation (and domain blocklisting by browsers)
  is an existential product risk — abuse handling is a requirement.
- D) "Always current" buys minutes of freshness at the price of
  making a security vendor's outage your outage — and a flag flipped
  by async detection is current within the re-scan interval anyway.

### Probe

Browsers blocklist your entire domain anyway because response to
reports took 72 hours. What operational metric should have been an
SLO, and what does the remediation pipeline look like?

## system-design-BR-01-url-shortener-defense-q08

```yaml
id: system-design-BR-01-url-shortener-defense-q08
format: order-steps
difficulty: 4
tags: [redirect-path, request-flow, kill-switch]
source: https://www.rfc-editor.org/rfc/rfc9110.html#name-302-found
last-verified: 2026-09-26
status: verified
```

### Stem

Order the redirect hot path you would defend for a
billing-grade shortener (302-based, cached, abuse-flagged, async
analytics).

### Steps

- A) Look up the code in the cache; on miss, read the database and
  fill the cache
- B) Check the entry's flags: expired → 410, abuse-flagged → block
  page
- C) Emit the click event asynchronously (fire-and-forget to the
  queue)
- D) Return 302 with the destination and no-store cache headers
- E) Receive the request and validate/normalize the short code

### Answer

E, A, B, C, D

### Why

Validation first rejects garbage before it costs a lookup; the flag
check must sit *after* the fetch and *before* the redirect — an
expired or malicious link must never leak its destination; and the
analytics emit precedes the response only as an async enqueue
(microseconds) so a queue stall can shed events rather than block
redirects. Every reordering breaks a stated constraint: flags after
redirect defeats the kill switch, synchronous analytics couples the
paths, cache after database misreads the 100:1 ratio.

### Probe

Where in this path does a per-link password/interstitial feature
land, and what does it do to your cacheability story?

## system-design-BR-01-url-shortener-defense-q09

```yaml
id: system-design-BR-01-url-shortener-defense-q09
format: order-steps
difficulty: 4
tags: [capacity-estimate, growth, sizing-defense]
source: https://www.cs.cornell.edu/projects/ladis2009/talks/dean-keynote-ladis2009.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

The interviewer challenges: "Prove your single-database-plus-cache
design survives year one." Order the defense as an estimation chain.

### Steps

- A) State assumptions: 500M links/year created, 100:1 read ratio,
  ~500-byte row, peak factor 3x
- B) Derive rates: ~16 writes/s average (call it 50/s at peak),
  ~5,000 redirects/s peak year-one
- C) Derive storage: ~250 GB of mappings year one, ~1 TB with
  indexes/analytics references and 3-year headroom
- D) Compare against single-node reality: a cached read path handles
  5k/s point reads easily; 50 writes/s and 1 TB are ordinary
  single-primary numbers
- E) Name the first wall and its trigger: cache-miss disk latency at
  the tail and viral hot keys — the metrics that would trigger
  read-replica and shard work later

### Answer

A, B, C, D, E

### Why

The defense wins by *arithmetic against reference points*, not
adjectives: every derived number lands well inside boring
single-primary territory, which justifies not building shards on day
one — and step E converts "we'll scale later" from hand-waving into
named triggers with metrics attached. This is the bar-raiser shape
for capacity answers: assumptions stated (attackable), derivation
shown, sensitivity and next wall identified.

### Probe

A celebrity signs up and your peak assumption is off by 20x for one
link. Which single number in your chain moves, and which component
feels it first?

## system-design-BR-01-url-shortener-defense-q10

```yaml
id: system-design-BR-01-url-shortener-defense-q10
format: what-breaks
difficulty: 5
tags: [availability, redirect-tier, degraded-mode]
source: https://aws.amazon.com/builders-library/static-stability-using-availability-zones/
last-verified: 2026-09-26
status: verified
```

### Stem

Constraint: redirects must keep working (99.99%) even when the
database is down; link *creation* may degrade. Defend the
architecture that survives this, and identify what breaks in the
naive design where redirects read through to the database on every
cache miss.

### Scenario

The database suffers a 30-minute outage. The cache holds the hot
~5% of mappings, which serve ~95% of redirects. Naive design: cache-aside, database is the source
of truth for every miss.

### Options

- A) Naive is fine: 95% availability rounds to 99.99%
- B) The defensible design is to make the database itself never fail
- C) Redirects should return a retry page during database outages
- D) Naive: every cache miss during the outage is a failed redirect —
  hit ratio becomes your availability (~95% at best, worse as TTLs
  expire), and expiring hot entries progressively shrink it; the
  defensible design makes the redirect tier statically stable —
  serve-stale-on-error (no TTL-driven eviction during outage), a
  full-mapping read-only replica or snapshot store sized for the
  entire keyspace, and creation queued for later replay

### Answer

D

### Why

The constraint splits the system by *criticality*: redirects are the
product (read-only, small values, fully precomputable — the easiest
workload in the world to make statically stable), while creation is
low-rate and queueable. Serving stale is trivially correct here —
mappings are near-immutable, so a snapshot from an hour ago is a
99.999%-right answer, infinitely better than an error. The naive
design's flaw is structural: it lets a *dependency's* availability
cap a *tier* that had no need to depend on it in real time. Note the
flag-freshness cost: kill-switch updates also stall during the
outage — name it and accept it explicitly.

### Why not

- A) 95% is two orders below the target, and it decays as entries
  expire — availability with a countdown timer.
- B) "Never fails" is not an architecture; the constraint exists
  because it will.
- C) A retry page on a *redirect* is a broken link to the user —
  the product failing politely is still the product failing.

### Probe

Your full-keyspace replica adds 1 TB of memory-ish storage cost per
region. The CFO asks why the 95%-hit cache isn't enough. What is the
one-sentence answer, in availability math?
