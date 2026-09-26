---
lesson: system-design-BR-02-feed-tradeoffs
title: "News feed: fan-out tradeoffs"
skill: system-design
track: case-studies
level: BR
status: verified
version-pin: none
question-count: 10
updated: 2026-09-26
---

## system-design-BR-02-feed-tradeoffs-q01

```yaml
id: system-design-BR-02-feed-tradeoffs-q01
format: mcq
difficulty: 4
tags: [fanout-write, fanout-read, tradeoff]
source: https://www.infoq.com/presentations/Twitter-Timeline-Scalability/
last-verified: 2026-09-26
status: verified
```

### Stem

Constraints: 300M users, median 200 followers, feed reads outnumber
posts ~1000:1, feed load must be tens of milliseconds. You chose
fan-out-on-write (push to precomputed per-user timelines). Which
argument best defends it against fan-out-on-read?

### Options

- A) Fan-out-on-read cannot show posts in order
- B) Fan-out-on-write uses less total storage
- C) The 1000:1 read skew means work moved to write time is amortized
  a thousandfold: reads become one sequential fetch of a precomputed
  list, while fan-out-on-read would gather and merge 200 authors'
  recent posts on *every* feed load — the expensive operation at the
  frequent moment
- D) Precomputed timelines are always fresher than merged reads — a post
  lands in every follower's list the instant fan-out runs, whereas
  fan-out-on-read queries 200 authors' recent-post indexes that lag
  behind writes, so the pull model routinely shows feeds missing the
  newest posts

### Answer

C

### Why

The read:write ratio is the whole argument — Twitter's timeline
architecture talk (Krikorian, "Timelines at Scale") frames it exactly
this way: do the expensive fan-out once at post time, against a write
rate three orders lower than the read rate, so the hot path
(feed load) degenerates to a single range read from a timeline cache.
Reverse the constraint — write-heavy, read-rare (email, logs) — and
push flips to pull; the ratio decides, not the pattern's fame.

### Why not

- A) Merge-at-read produces ordered results fine (k-way merge); its
  problem is latency and fan-in load, not ordering.
- B) Push *duplicates* each post id into every follower's timeline —
  it costs strictly more storage; that's the price, not the win.
- D) Push timelines can lag while fan-out queues drain; freshness is
  a push *weakness* under backlog, not a strength.

### Probe

What happens to your defense if the product adds "feeds show posts
from topics you follow" where a topic has 50M followers?

## system-design-BR-02-feed-tradeoffs-q02

```yaml
id: system-design-BR-02-feed-tradeoffs-q02
format: what-breaks
difficulty: 5
tags: [celebrity-problem, write-amplification]
source: https://www.infoq.com/presentations/Twitter-Timeline-Scalability/
last-verified: 2026-09-26
status: verified
```

### Stem

Your pure fan-out-on-write feed launches. A user with 80 million
followers posts during a live event. What breaks?

### Scenario

Each post triggers one timeline insert per follower. The fan-out
workers process ~1M inserts/s fleet-wide. The celebrity posts 5
times in ten minutes.

### Options

- A) Only the celebrity's own feed slows down
- B) Each post is ~80M timeline writes — 400M writes queued in ten
  minutes, ~80 s of fleet capacity per post — so fan-out lag
  explodes and *everyone's* feed freshness suffers behind the
  celebrity's queue; write amplification scales with follower count,
  and the tail of the follower distribution breaks the design
- C) Followers see the post five times
- D) The posts are lost once the queue exceeds capacity — the fan-out
  queue has a fixed depth, so after the first few million inserts the
  broker starts discarding new jobs, and most of the 80 million
  followers never receive the celebrity's posts in their timelines at
  all, while everyone else's feed stays perfectly fresh

### Answer

B

### Why

Push architectures pay per-follower, and follower counts are
power-law distributed: the head user costs 400,000x the median.
The documented resolution (Twitter's hybrid) is to *not* fan out
for high-follower accounts — their posts are pulled and merged into
timelines at read time — so each account's cost is capped at
min(followers, threshold). The general principle: when a
per-entity cost distribution has a monstrous tail, split the
architecture at a threshold rather than sizing the whole system for
the head.

### Why not

- A) The fan-out fleet is shared; the celebrity's backlog delays
  every post queued behind it — the blast radius is global freshness.
- C) Each follower's timeline receives one insert per post;
  duplication isn't the mechanism at play.
- D) Durable queues defer work rather than dropping it; lag, not
  loss, is the failure mode.

### Probe

Where exactly do you set the celebrity threshold, and what two
metrics would move it up or down over time?

## system-design-BR-02-feed-tradeoffs-q03

```yaml
id: system-design-BR-02-feed-tradeoffs-q03
format: what-breaks
difficulty: 4
tags: [hybrid-feed, read-path-merge]
source: https://www.infoq.com/presentations/Twitter-Timeline-Scalability/
last-verified: 2026-09-26
status: verified
```

### Stem

You adopt the hybrid: push for normal accounts, pull-and-merge for
celebrity accounts. The interviewer asks: "So what did you just make
worse?" What breaks or degrades in the hybrid, honestly stated?

### Scenario

Feed reads must now merge the precomputed timeline with live queries
against each followed celebrity's recent posts, then rank, at read
time. Most users follow at least a handful of celebrity accounts.

### Options

- A) Storage costs double for all users — every timeline now keeps its
  precomputed push list plus a second materialized copy of each followed
  celebrity's recent posts for the read-time merge, so the RAM fleet
  holding timelines must double in size even though most users follow
  only a small handful of celebrity accounts
- B) Celebrity posts become undeliverable to inactive users
- C) Nothing degrades; hybrids combine only the strengths
- D) The read path loses its purity: every feed load performs k
  celebrity lookups plus a merge (latency now tracks the slowest
  lookup), read-path complexity and cache pressure rise, and two
  freshness models coexist — bugs live at the seam; the defense is
  that k is small and bounded, unlike follower-count fan-out

### Answer

D

### Why

A bar-raiser answer names the cost of its own fix: the hybrid trades
unbounded write amplification (fatal) for bounded read fan-in
(manageable — k celebrity fetches against heavily cached hot data,
since celebrity posts are the most cacheable objects in the system).
The seam is real: ranking must interleave two sources, pagination
tokens span both, and "why is this post missing" debugging now has
two answers. Owning the degradation while showing it is bounded is
what "grade the defense" means.

### Why not

- A) Celebrity posts are stored once instead of 80M times — hybrid
  *reduces* storage.
- B) Pull delivery works regardless of activity; inactive users just
  merge on their next read.
- C) "Only the strengths" is the tell of an unexamined design; every
  hybrid buys complexity.

### Probe

A user reports a celebrity's post appearing, disappearing on
refresh, then reappearing. Which seam in your hybrid produces that,
and what fixes it?

## system-design-BR-02-feed-tradeoffs-q04

```yaml
id: system-design-BR-02-feed-tradeoffs-q04
format: mcq
difficulty: 4
tags: [timeline-storage, redis, list-truncation]
source: https://www.infoq.com/presentations/Twitter-Timeline-Scalability/
last-verified: 2026-09-26
status: verified
```

### Stem

Constraints: timelines hold post ids (not bodies), users rarely
scroll past a few hundred entries, and RAM cost dominates. You store
each timeline as a capped in-memory list (~800 ids) of (post_id,
author_id) pairs, rebuilding from the social graph on deep scroll or
cache loss. Which argument best defends the cap?

### Options

- A) Longer lists would violate consistency guarantees — beyond a few
  hundred entries the in-memory list can no longer be updated atomically
  on each fan-out insert, so the 800-entry cap is what keeps every
  timeline read strictly consistent with the underlying post store
- B) Timeline memory is (users × entries × entry size) — capping
  entries bounds the dominant cost term, and the access distribution
  (reads concentrate at the top of the feed) means the cap is
  invisible to almost all reads, with rebuild-on-miss as the rare
  slow path
- C) The cap prevents celebrities from posting too often
- D) Lists over 800 entries are impossible in memory stores

### Answer

B

### Why

Twitter's timeline cache stored this shape — Redis lists of (tweet id,
user id, 4 bytes of flags), capped at 800 entries, with "RAM is the
limiting resource" as the stated reason — because the arithmetic forces
it: hundreds of millions of timelines × unbounded entries × even 20
bytes would swallow any RAM fleet. Capping exploits
the same skew as every cache in this track: reads are
overwhelmingly of the recent head. The design accepts a
reconstruction cost at the tail (merge from followed users' post
histories) exactly because it is rare.

### Why not

- A) Entry count has no consistency semantics; it is purely a
  capacity knob.
- C) Posting rates are governed nowhere near the storage layer.
- D) Memory stores hold arbitrarily long lists — at a price; the cap
  is economics, not a limit.

### Probe

The product adds an "unread since last visit" count. A user returns
after two weeks — how does your 800-entry cap interact with that
feature, and what do you change?

## system-design-BR-02-feed-tradeoffs-q05

```yaml
id: system-design-BR-02-feed-tradeoffs-q05
format: what-breaks
difficulty: 4
tags: [fanout-lag, freshness, async]
source: https://aws.amazon.com/builders-library/avoiding-insurmountable-queue-backlogs/
last-verified: 2026-09-26
status: verified
```

### Stem

Your fan-out workers run asynchronously off a queue. During a global
event, post volume spikes 10x for an hour. Feed *reads* stay fast.
What breaks anyway, and why is it worse than slow reads?

### Scenario

Fan-out capacity is 2x steady-state. The spike sustains 10x post
volume. Timelines are served entirely from the precomputed lists;
nothing reads through to source posts.

### Options

- A) Fan-out lag grows unboundedly (8x deficit accumulating per
  second), so feeds are fast but *stale* — during the exact event
  users opened the app for; staleness is invisible to latency
  dashboards, and the backlog takes multiples of the spike duration
  to drain after it ends
- B) Reads slow proportionally to the backlog — each feed load has to
  scan past the pending fan-out entries queued for that user's timeline
  before returning a page, so p99 feed latency climbs in step with queue
  depth and the existing latency dashboards flag the problem right away
- C) Nothing breaks — queues exist to absorb spikes
- D) The queue rejects new posts, causing visible errors

### Answer

A

### Why

Precomputation converts a latency failure into a freshness failure —
harder to see (p99 stays green) and product-fatal during live events,
which are precisely correlated with the spike. Because drain rate
must *exceed* arrival rate to recover, an hour at 8x deficit takes
hours to burn down at 2x capacity. Defenses: prioritized fan-out
(active users' timelines first — most followers are asleep), spike
capacity for the fan-out fleet, and a freshness SLO with its own
alarm ("p99 post-to-timeline seconds"), since latency SLOs are blind
here.

### Why not

- B) Reads never touch the queue; their speed is exactly why the
  failure hides.
- C) Queues absorb *transient* spikes within drain capacity; a
  sustained 8x deficit is a capacity shortfall wearing a queue.
- D) Durable queues accept and defer; producers see success.

### Probe

Which users' fan-outs do you deliberately delay when triaging the
backlog, and what data supports that ordering?

## system-design-BR-02-feed-tradeoffs-q06

```yaml
id: system-design-BR-02-feed-tradeoffs-q06
format: what-breaks
difficulty: 4
tags: [deletes, retractions, push-consistency]
source: https://www.infoq.com/presentations/Twitter-Timeline-Scalability/
last-verified: 2026-09-26
status: verified
```

### Stem

A user deletes a post (or a moderation takedown fires). In your
push architecture the post id already sits in millions of timeline
lists. What breaks with "just delete the source post", and what do
you defend?

### Scenario

Timelines store (post_id, author_id) tuples. Feed rendering
hydrates ids into content via a post-lookup service. Legal requires
takedowns to be effective platform-wide within minutes.

### Options

- A) Deleted posts should render as "unavailable" placeholders
  forever
- B) Takedowns are impossible in push architectures
- C) Deletes must synchronously scrub every timeline before
  returning to the deleting user
- D) Chasing the id through millions of timelines is a second
  celebrity-scale fan-out per delete; the defensible design filters
  at hydration — the render-time lookup finds the post gone/tombstoned
  and drops it from the response — making deletes O(1) and instantly
  effective, at the cost of permanent dead ids in timelines and
  slightly short pages

### Answer

D

### Why

Storing ids (not bodies) is what makes this defense available:
hydration is a natural checkpoint every render passes through, so
correctness lives in one place and the timeline lists can be lazily
dirty forever. The costs are honest — pages may come up short after
filtering (over-fetch to compensate), and dead ids waste cap slots —
both trivial next to fan-out-per-delete. Legal's
"minutes, platform-wide" is satisfied at the *source*, the only
store consulted at render time.

### Why not

- A) Placeholders leak the fact a post existed (often the harm in a
  takedown) and degrade the product forever.
- B) Push architectures handle it fine — by *not* pushing the
  delete, which is the point.
- C) Synchronous million-list scrubs make delete latency scale with
  the author's reach — and the celebrity case makes it absurd.

### Probe

Now apply the same reasoning to *edits*. Where does
filter-at-hydration break down if edited posts must show the new
text within seconds?

## system-design-BR-02-feed-tradeoffs-q07

```yaml
id: system-design-BR-02-feed-tradeoffs-q07
format: what-breaks
difficulty: 5
tags: [ranking, precompute-vs-read, ml-scoring]
source: https://engineering.fb.com/2021/01/26/core-infra/news-feed-ranking/
last-verified: 2026-09-26
status: verified
```

### Stem

Product replaces chronological feeds with ML-ranked ones (scores
personalized per viewer, model updated hourly). Your push
architecture precomputes ordered timelines at fan-out time. What
breaks?

### Scenario

Ranking scores depend on (viewer, post, time) — viewer-specific
engagement features and time decay. Fan-out currently writes each
post once into each follower's list in arrival order.

### Options

- A) Nothing changes — sort the timeline by score instead of time at
  fan-out
- B) The model should be retrained per fan-out to keep scores fresh
- C) Rank-at-write is stale by construction — scores computed at
  fan-out time can't reflect model updates, time decay, or the
  viewer's session context at read time; ranked feeds push the
  architecture toward candidate-generation-at-write plus
  scoring-at-read (Facebook's documented shape), reintroducing
  read-time compute you originally pushed away
- D) Ranking requires abandoning precomputation entirely

### Answer

C

### Why

Chronological order is viewer-independent and time-stable — the
property that made full precomputation possible. Personalized
ranking breaks both: the same post ranks differently per viewer and
per hour. The resolution keeps precomputation where it still works
(candidate lists per user — cheap, viewer-specific, unranked) and
moves scoring to read time over a few hundred candidates (bounded
compute), as Facebook's feed-ranking writeup describes. The
architectural insight: precompute what is stable, defer what is
contextual — the boundary moved when the requirements did.

### Why not

- A) A score frozen at fan-out is wrong within the hour — time decay
  alone reorders continuously.
- B) Retraining per post-delivery confuses model lifecycle with
  inference, at absurd cost.
- D) Candidate generation *is* precomputation, retained; only final
  ordering moves to read time.

### Probe

Scoring 500 candidates per feed load blows your read latency budget
at p99. What are your two levers, and what does each cost in
ranking quality?

## system-design-BR-02-feed-tradeoffs-q08

```yaml
id: system-design-BR-02-feed-tradeoffs-q08
format: order-steps
difficulty: 4
tags: [post-lifecycle, write-path, hybrid]
source: https://www.infoq.com/presentations/Twitter-Timeline-Scalability/
last-verified: 2026-09-26
status: verified
```

### Stem

Order the lifecycle of a normal (non-celebrity) user's post in the
hybrid feed architecture, from submit to a follower's screen.

### Steps

- A) The post is durably written to post storage and acknowledged to
  the author
- B) A fan-out job is enqueued with the post id and author id
- C) Workers resolve the author's follower list and insert the post
  id into each follower's timeline cache
- D) A follower requests their feed; the timeline list is fetched
  and merged with any followed celebrities' recent posts
- E) Post ids are hydrated into content (dropping deleted ids) and
  the ranked page is returned

### Answer

A, B, C, D, E

### Why

Durability precedes distribution: the author's ack depends only on
post storage (A), so fan-out slowness or failure never surfaces as a
posting error — the queue (B) is the seam that makes freshness, not
availability, the degradation mode. The read side (D–E) shows the
hybrid's two sources and the hydration checkpoint that enforces
deletes. Every arrow here is a fan-out tradeoff made sequential.

### Probe

The author refreshes their *own* feed immediately after posting and
doesn't see their post. Which step hasn't run yet, and how do feed
systems paper over exactly this?

## system-design-BR-02-feed-tradeoffs-q09

```yaml
id: system-design-BR-02-feed-tradeoffs-q09
format: order-steps
difficulty: 4
tags: [capacity, fanout-math, estimation-defense]
source: https://www.infoq.com/presentations/Twitter-Timeline-Scalability/
last-verified: 2026-09-26
status: verified
```

### Stem

Defend the fan-out fleet's sizing with an estimation chain. Order it.

### Steps

- A) State assumptions: 5,000 posts/s peak, median 200 followers,
  celebrity accounts (>100k followers) excluded from push
- B) Derive steady fan-out write rate: ~1M timeline inserts/s at
  peak from the pushable population
- C) Add the distribution's mid-tail: accounts with 1k–100k followers
  dominate total inserts despite being rare — compute their share
  from the follower histogram, not the median
- D) Size workers and the timeline store for that insert rate with
  headroom for the freshness SLO's drain requirement
- E) State the sensitivity: the histogram's mid-tail share and the
  celebrity threshold are the two numbers that move the answer

### Answer

A, B, C, D, E

### Why

The load-bearing step is C: median × rate (B) undercounts badly
under a power law, where accounts between "normal" and "celebrity"
carry most of the write volume — sizing from the median is the
classic feed-capacity error. The chain ends by naming what moves it
(E): lower the celebrity threshold and push volume falls but
read-merge fan-in rises — the two fleets trade against each other
through that single knob.

### Probe

Your histogram shifts as the product grows creator-heavy. Which
alarm tells you the sizing assumption is dying before users feel
it?

## system-design-BR-02-feed-tradeoffs-q10

```yaml
id: system-design-BR-02-feed-tradeoffs-q10
format: what-breaks
difficulty: 5
tags: [pagination, consistency, moving-feed]
source: https://docs.stripe.com/api/pagination
last-verified: 2026-09-26
status: verified
```

### Stem

Users scroll their feed while new posts keep arriving at the top.
Your first implementation paginates with (page, offset). Users
report duplicate posts appearing as they scroll. What breaks, and
what do you defend instead?

### Scenario

Between page fetches, fan-out inserts new entries at the head of the
timeline list. Offset-based page 2 is computed against the *new*
list state.

### Options

- A) Head insertions shift every offset — page 2 re-serves the tail
  of old page 1 (duplicates), or skips entries if items were removed;
  the defense is cursor pagination anchored to a stable position
  ("entries older than id X"), which is immune to head churn because
  new arrivals never move an id-anchored boundary
- B) The duplicates come from fan-out inserting the post twice
- C) Offsets work if page sizes are made larger
- D) The fix is to freeze the feed for the duration of a scroll
  session — snapshot the user's timeline list when the session starts
  and serve every later page from that frozen copy, so head insertions
  from fan-out can never shift the offsets and the existing (page,
  offset) pagination can stay exactly as it is implemented

### Answer

A

### Why

A feed is the canonical *moving* list — mutation happens exactly
where offsets are measured from. Anchored cursors (the last-seen
entry id or timestamp-id pair) express "continue from this item"
rather than "skip N", so concurrent head-writes are invisible to
deeper pages. The remaining honest artifact: content between cursor
fetches can still be deleted (hydration drops it — short pages), and
truly *new* posts accumulate above the session's anchor until
refresh, which is the "N new posts" pill every feed product ships.

### Why not

- B) Fan-out inserts each (post, follower) pair once; the duplication
  is positional, not physical — the same entry viewed through two
  shifted windows.
- C) Larger pages widen the shift window per fetch; the failure is
  structural to offsets on mutating lists.
- D) Freezing requires a per-session snapshot of a hot shared
  structure — expensive, and stale by design for the refresh case
  users actually want.

### Probe

Your cursor is the entry's post id, and ranked feeds reorder
entries per refresh. What just broke about "anchored", and what
does the cursor become?
