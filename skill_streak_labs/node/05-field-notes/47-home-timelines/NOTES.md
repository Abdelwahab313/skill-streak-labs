# Building Home Timelines

_Field Note · Distributed Systems, Caching · ~40 min_

## Mental model

A home feed is a **join between "who I follow" and "what they posted", sorted by time or score, truncated to a page**. You either do the join at write time (**fan-out-on-write / push**: copy each new post id into every follower's precomputed inbox) or at read time (**fan-out-on-read / pull**: on feed load, fetch recent posts of everyone I follow and merge). Push makes reads cheap and writes proportional to follower count; pull makes writes cheap and reads proportional to following count. Follower counts follow a power law, so neither alone works: celebrities make push explode, heavy followers make pull slow. Real systems are hybrids keyed on that skew.

```
 post by normal user (300 followers)            post by celebrity (50M followers)
        │ push                                         │ no push; stored in author timeline
        v                                              v
 follower inboxes (Redis ZSET, capped ~800 ids)   celebrity timelines (cached, hot)
        └─────────────────────┐     ┌──────────────────┘
                              v     v
 feed read: inbox page  ∪  recent posts of followed celebrities  -> merge -> rank -> hydrate (post, author, counts)
```

## Mechanics

1. **Write path (push).** Post saved to the posts store; an event triggers fan-out workers that page through the author's followers and `ZADD inbox:{follower} score=ts member=post_id`, then trim (`ZREMRANGEBYRANK inbox 0 -801`) to cap memory. Store ids, not content.
2. **Write amplification.** Cost per post = follower count. 50M followers × one post = 50M inbox writes; at 1M writes/s that's ~50 s of a whole cluster's capacity for one tweet — the celebrity problem.
3. **Hybrid.** Above a follower threshold (e.g. 10k–1M, tuned), don't push. At read time, merge the user's inbox with recent posts from the few celebrities they follow (each celebrity's timeline is one hot, cached list read by millions — cheap per read).
4. **Inactive users.** Don't push to users who haven't opened the app in N days; rebuild their feed with pull on next login. Saves most of the write cost.
5. **Read path.** Fetch inbox page (ids), merge celebrity posts, filter (blocked, deleted, seen), rank (chronological or a model over candidate features), then **hydrate** in batch: post bodies, author profiles, like counts from caches. Hydration is usually the latency bottleneck — batch and parallelize.
6. **Pagination.** Cursor = `(score, post_id)` of the last item; never offsets (new posts shift offsets and cause duplicates/skips).
7. **Deletes and privacy.** Fan-out leaves copies of ids everywhere; on delete/unfollow/block, filter at read time (check post exists and visibility) rather than chasing every inbox; optionally async cleanup.
8. **Ranking.** Candidate generation (inbox + celebrities + recommendations) → lightweight scoring → heavy model on top few hundred → diversity rules. Chronological is a ranking with one feature.

## Trade-offs

| Approach | Write cost | Read cost | Freshness | Problem case |
|---|---|---|---|---|
| Pure push | O(followers) per post | O(1) page read | Delay = fan-out lag | Celebrity posts |
| Pure pull | O(1) | O(following) queries + merge | Instant | Users following thousands |
| Hybrid (threshold) | Bounded | Inbox + few hot timelines | Good | Threshold tuning, two code paths |
| Push only to active users | Much lower | Rebuild on return | Good | First load after absence slower |

## Failure modes in production

1. **Fan-out queue backs up for minutes after a celebrity posts** → pushing to millions → hybrid threshold, skip inactive followers, separate fan-out lanes.
2. **Feed shows duplicates when scrolling** → offset pagination over changing list → cursor pagination on (score, id).
3. **Deleted post still visible** → stale ids in inboxes → visibility check at hydration.
4. **Redis memory grows unbounded** → inboxes not trimmed → cap length, TTL inactive inboxes.
5. **p99 feed latency high though inbox read is fast** → serial hydration of 50 posts → batch multi-get, cache counts, parallel fetch.
6. **Follow then nothing appears** → only future posts pushed → backfill recent posts of the new followee on follow (or merge via pull for a while).

## Worked interview answer

"Design Twitter's home timeline."

"The core decision is fan-out on write versus read, and the answer is hybrid because follower counts are power-law. For most authors I fan out on write: when they post, workers page through their followers and add the post id to each follower's inbox — a capped sorted set in Redis — so reading a feed is one range query. Authors above a threshold of followers don't fan out; their posts live in their own timeline, which is heavily cached. On read I take the inbox page, merge in recent posts from the handful of celebrities the user follows, filter deleted or blocked content, rank, and hydrate post bodies and counts in batch. I skip pushes to users inactive for weeks and rebuild their feed on return. Pagination is cursor-based. The numbers to watch: fan-out lag, inbox memory, and hydration p99. If the interviewer pushes on ranking, inbox plus celebrities becomes the candidate set for a two-stage ranker."

**Likely follow-ups**

- *How do you pick the celebrity threshold?* From cost: the follower count where fan-out write cost per post exceeds the extra read cost across the people who load feeds containing that author; tune with production metrics.
- *How do you rank instead of chronological?* Use inbox plus celebrity posts plus recommendations as candidates, score with a light model, rerank the top few hundred with a heavy model, then apply diversity and freshness rules.
- *How do you make the feed load instantly on app open?* Precompute the first page for active users and cache hydrated items; serve the cached page, then refresh in the background.
- *How do you handle unfollow?* Filter at read time against the current follow set; optionally clean inbox entries asynchronously.

## Hands-on lab

Node simulation (no infra needed): `node lab/fanout.ts`, then Redis for the inbox mechanics.

Graph: 10k users; user 0 has ~5,000 followers; users 1–5 have ~1,100 each; everyone else's followers come from a Zipf(1.2) draw over users 6..9999, capped at 900 followers per account so only the six planted accounts cross the 1,000 threshold; each user follows 50 accounts.

Workload: 20k posts with authors drawn proportional to follower count (popular accounts post more), and 50k feed loads by random users.

Measure for three strategies:
- **push**: writes = Σ followers(author) per post; reads = 1 inbox read per load;
- **pull**: writes = 1; reads = following(user) timeline reads per load;
- **hybrid (threshold 1000)**: push for authors < 1000 followers, pull for the rest.

Report: total writes, max writes for a single post, mean and max reads per feed load. Output on Node v22.22.3, 2026-10-27 (seeded, ~0.2 s):

```
top accounts by followers: 0:5040 4:1185 1:1103 2:1091 3:1090 5:1021 6:900
accounts >= 1000 followers (celebrities): 6
push  : total writes 8,977,762, max writes/post 5040, reads/load mean 1.0 max 1
pull  : total writes 20,000, max writes/post 1, reads/load mean 50.0 max 50
hybrid: total writes 7,681,199, max writes/post 900, reads/load mean 2.0 max 6
```

Push has a 5,040-write spike for user 0's posts; pull costs 50 timeline reads per load; hybrid removes the spike (max 900 per post) while reads stay 1 + followed celebrities (mean 2, max 6). Note that hybrid's *total* writes only drop ~14%: the capped long tail still dominates, because popular-ish accounts post a lot. Hybrid is about bounding the worst post, not total volume.

Redis inbox mechanics:
```bash
docker run -d --name feedlab -p 6381:6379 redis:8
redis-cli -p 6381 ZADD inbox:42 1730000000 p1 1730000100 p2 1730000200 p3
redis-cli -p 6381 ZREMRANGEBYRANK inbox:42 0 -3     # keep newest 2
redis-cli -p 6381 ZREVRANGEBYSCORE inbox:42 +inf -inf LIMIT 0 2
```
Expected: `p3 p2` — p1 was trimmed.

## Node.js angle

- Fan-out-on-write belongs in background workers fed by a queue, never in the `POST /posts` handler; the handler writes the post and an outbox/event, then returns.
- Write inboxes with pipelines (`ZADD` + `ZREMRANGEBYRANK` per follower batched in one round trip, e.g. 500 followers per pipeline) and bounded worker concurrency; one celebrity post must not monopolize the worker pool — cap per-post fan-out batches and interleave.
- Feed reads merge a precomputed inbox with a few celebrity timelines: issue those reads concurrently (`Promise.all` over ≤ 6 small reads is fine) and merge by timestamp with a k-way merge, not concat + sort of everything.
- Cursor pagination by `(score, id)`, never offset — new posts arriving between page loads shift offsets and duplicate items (the "The Order That Shows Up Twice" bug).
- Post ids/timestamps as scores: Redis sorted-set scores are doubles, exact only to 2^53; store a millisecond timestamp, not a 64-bit Snowflake, as the score.

## Further reading

- Raffi Krikorian, "Timelines at Scale", QCon SF 2012 (Twitter's fan-out and Redis timelines).
- Silberstein et al., "Feeding Frenzy: Selectively Materializing Users' Event Feeds", SIGMOD 2010.
- Instagram Engineering / Meta engineering posts on feed ranking (two-stage candidate generation and ranking).
- Redis docs, sorted set commands (`ZADD`, `ZREMRANGEBYRANK`, `ZRANGE`): https://redis.io/docs/latest/commands/
