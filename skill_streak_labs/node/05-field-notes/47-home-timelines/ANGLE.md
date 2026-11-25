# Building Home Timelines: Node.js angle

Shared notes: [NOTES.md](NOTES.md)

## Node.js angle
- Fan-out-on-write belongs in background workers fed by a queue, never in the `POST /posts` handler; the handler writes the post and an outbox/event, then returns.
- Write inboxes with pipelines (`ZADD` + `ZREMRANGEBYRANK` per follower batched in one round trip, e.g. 500 followers per pipeline) and bounded worker concurrency; one celebrity post must not monopolize the worker pool — cap per-post fan-out batches and interleave.
- Feed reads merge a precomputed inbox with a few celebrity timelines: issue those reads concurrently (`Promise.all` over ≤ 6 small reads is fine) and merge by timestamp with a k-way merge, not concat + sort of everything.
- Cursor pagination by `(score, id)`, never offset — new posts arriving between page loads shift offsets and duplicate items (the "The Order That Shows Up Twice" bug).
- Post ids/timestamps as scores: Redis sorted-set scores are doubles, exact only to 2^53; store a millisecond timestamp, not a 64-bit Snowflake, as the score.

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

## How to test your understanding here

2. Hands-on: `node lab/fanout.ts`, a simulation with a power-law follow graph (10k users; one account with ~5k followers, five with ~1.1k).
   - Measure feed writes per post and post reads per feed load under pure push, pure pull, and a hybrid with threshold 1000.
   - Use Redis `ZADD` plus `ZREMRANGEBYRANK` to cap inboxes.
   - Expect the hybrid to remove the write spikes while keeping reads bounded.
