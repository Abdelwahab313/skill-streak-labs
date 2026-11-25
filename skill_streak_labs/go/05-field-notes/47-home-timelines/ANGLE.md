# Building Home Timelines: Go angle

Shared notes: [NOTES.md](NOTES.md)

## Hands-on lab
Go simulation (no infra needed), then Redis for the inbox mechanics.

Graph (seeded, `rand.New(rand.NewSource(47))`): 10k users, each following 50 accounts. Every user follows user 0 with probability 0.5 (~5,000 followers) and each of users 1–5 with probability 0.11 (~1,100 each). The rest of each user's 50 follows come from `rand.NewZipf(r, 1.2, 1, 9993)` mapped to users 6..9999, and an account stops accepting followers at 900 (`TAIL_CAP`). The cap matters: with the cap removed, the same seeded program finds 83 accounts with 1,000+ followers and the top tail accounts near 10,000 (every user), so "celebrity" would no longer mean the six planted accounts.

```go
for u := range users {
	mine := map[int]bool{}
	if u != 0 && r.Float64() < 0.5 {
		mine[0] = true
	}
	for c := 1; c <= 5; c++ {
		if u != c && r.Float64() < 0.11 {
			mine[c] = true
		}
	}
	for guard := 0; len(mine) < 50 && guard < 10_000; guard++ {
		v := 6 + int(tail.Uint64())
		if v != u && !mine[v] && len(followers[v]) < 900 {
			mine[v] = true
			followers[v] = append(followers[v], u)
		}
	}
	for v := range mine {
		following[u] = append(following[u], v)
		if v < 6 {
			followers[v] = append(followers[v], u)
		}
	}
}
```

Workload: 20k posts with authors drawn proportional to follower count (popular accounts post more; `sort.SearchFloat64s` over the cumulative follower counts), and 50k feed loads by random users (`r.Intn(10_000)`).

Measure for three strategies:
- **push**: writes = Σ followers(author) per post; reads = 1 inbox read per load;
- **pull**: writes = 1; reads = following(user) timeline reads per load;
- **hybrid (threshold 1000)**: push for authors < 1000 followers, pull for the rest.

Report: total writes, max writes for a single post, mean and max reads per feed load. Output of this program on go1.27.1, 2026-10-28 (deterministic across runs, ~0.2 s):

```
top accounts by followers: 0:4931 5:1133 2:1090 4:1079 1:1075 3:1059 6:900
accounts >= 1000 followers (celebrities): 6
push  : total writes 9009169, max writes/post 4931, reads/load mean 1.0 max 1
pull  : total writes 20000, max writes/post 1, reads/load mean 50.0 max 50
hybrid: total writes 7695841, max writes/post 900, reads/load mean 2.0 max 6
```

Push has a ~4,900-write spike for user 0's posts; pull costs 50 timeline reads per load; hybrid removes the spike (max 900 per post) while reads stay 1 + followed celebrities (mean 2, max 6). Hybrid's *total* writes drop only ~15%: the capped long tail still dominates, because popular-ish accounts post a lot. Hybrid bounds the worst post, not total volume.

Redis inbox mechanics:
```bash
docker run -d --name feedlab -p 6381:6379 redis:8
redis-cli -p 6381 ZADD inbox:42 1730000000 p1 1730000100 p2 1730000200 p3
redis-cli -p 6381 ZREMRANGEBYRANK inbox:42 0 -3     # keep newest 2
redis-cli -p 6381 ZREVRANGEBYSCORE inbox:42 +inf -inf LIMIT 0 2
```
Expected: `p3 p2` — p1 was trimmed.

## How to test your understanding here

2. Hands-on: Go simulation (stdlib, seeded) with a power-law follow graph (10k users; one account with ~5k followers, five with ~1.1k, the Zipf tail capped at 900 followers).
   - Measure feed writes per post and post reads per feed load under pure push, pure pull, and a hybrid with threshold 1000.
   - Use Redis `ZADD` plus `ZREMRANGEBYRANK` to cap inboxes.
   - Expect the hybrid to remove the write spikes (max 900 writes per post instead of ~4,900) while reads stay bounded (mean 2, max 6 per load).
