# Spread posts across three database nodes

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [pr/](pr/)

_Review Room · distributed · 12 min · 5 issues_

## Scenario
`posts` is the biggest table in a single Postgres and near full disk. The PR adds hash-based sharding across three nodes for storage and write throughput.

## Issues planted in `pr/`
1. **Routing is unstable** — `new Router(nodes)` defaults the HMAC salt to `randomBytes(16)`, so the salt is random in every process. Each of the 20 pods routes the same author to a different node, and every restart (several a day) reshuffles again. Writes for one author scatter across nodes, so `byAuthor`, which asks only the node the current pod computes, returns a fraction of that author's posts and the rest look lost.
2. **`hash % nodes.length`** — even with a fixed salt, adding the planned 4th node remaps 75 % of authors, and going from 3 to 5 remaps 80 %. Every move is a data migration of most of 2.1 TB. Use a fixed number of logical shards (say 1,024) mapped to nodes in config, or consistent hashing, so a new node takes over whole logical shards.
3. **Shard key fights the main read path** — `authorId` keeps author pages (25 % of reads) on one node, but permalinks are 55 % of reads and `get` has only the post id, so it awaits node 0, then 1, then 2, one after another. Latency adds up against a 150 ms p99, and any rejection other than `PostNotFoundError` on node 0 fails *every* permalink, including posts that live on nodes 1 and 2. The top 0.1 % of authors write 30 % of posts, so whichever nodes they hash to get far more than a third of the writes. The post id has to carry its shard (or route through a lookup) so a permalink is one query.
4. **Cross-shard ids and pages are wrong** —
   - *Ids collide*: each node has its own `BIGSERIAL`, so id 5 exists on all three. `get(5)` always returns node 0's post 5, so shared URLs and emails show someone else's post, and posts on nodes 1 and 2 with a colliding id can't be opened at all.
   - *Global feed pagination*: `recent(limit, offset)` passes the global offset to every node, then merges. Page 2 skips each node's first `offset` rows instead of the first `offset` rows overall; with 30 posts over three nodes, page 2 of 10 comes back short and out of order. The exact count depends on how the random salt spread the authors: over 200 salts it ranged from 0 to 9 posts, never the right 10. Each node must return `offset + limit` rows (or, better, use keyset pagination on `(created_at, id)`), then k-way merge.
   - *One node down empties the feed*: `Promise.all` rejects as soon as any node rejects, so the feed fails for everyone, and no call has a timeout or `AbortSignal`.
5. **No migration or cutover** — the 410 M existing rows stay on the old primary and nothing reads it. After the switch, every existing permalink in emails and shared URLs returns not-found and author pages show only new posts. Worse, the new nodes' `BIGSERIAL` starts at 1, so `/posts/123` from an old email will soon open a brand-new post by a different author. There is no dual write, backfill, verification or rollback.

## How to test it here
Write `pr/review.test.ts` (`node:test`, `MemNode`, and a small spy node that wraps it, counts `get` calls and can reject `get` or `recent`) and run `node --test "01-review-room/03-*/**/*.test.ts"` from `skill_streak_labs/node/`. Seed 30 posts by 30 different authors one minute apart. Each test below fails on the PR as submitted.
- `router: stable across instances` — two `new Router(nodes)` over the same nodes (two pods) — authors 1–100 route to the same node in both.
- `router: adding a node moves few keys` — two routers with the same explicit salt over 3 and 4 nodes; over 100k authors, assert at most 30 % change node (the PR moves 75 %).
- `repo: permalink returns the post that was created` — for every created post, `(await repo.get(p.id)).body === p.body` (the PR returns node 0's post with the same id).
- `repo: permalink hits one shard` — `get` an id that doesn't exist (a deleted post) — spies count at most 1 `get` across nodes (the PR asks all 3).
- `repo: one shard error only affects its posts` — node 0's `get` rejects — at least the posts stored on nodes 1 and 2 still resolve (the PR fails all 30).
- `repo: cross-shard pagination keeps global order` — `recent(10, 10)` equals the globally sorted posts 10–19 (the PR returns fewer, how many depends on the salt; `Repo` gives no way to pin it).
- `repo: shard down degrades` — node 2's `recent` rejects — the feed still returns posts from nodes 0 and 1 (the PR rejects).

## What a good fix looks like
- First question whether sharding is needed now: 900 writes/s and 25 k reads/s are within reach of one primary plus read replicas. The problem is disk, with roughly 8 months of headroom at 40 GB/month, and range partitioning by `created_at` with old partitions on cheaper storage, or a bigger volume, buys years for far less risk.
- If sharding: a fixed set of logical shards (for example 1,024) mapped to nodes in config; a deterministic hash with a fixed, configured salt or none (the HMAC is fine once the salt is stable).
- Globally unique ids that encode the logical shard (a snowflake-style id with shard bits; keep them under 2^53 or pass them as strings, since JS `number` loses precision above that), so a permalink decodes its shard and makes one query. Existing ids keep resolving through a lookup table or by staying on the old cluster.
- Scatter-gather only for the global feed: `Promise.allSettled` over per-node queries, each with `AbortSignal.timeout(...)`, keyset pagination, a k-way merge, and partial results with a "degraded" flag when a node is down.
- An online migration: dual write, backfill in id order, verify counts and checksums per author, switch reads behind a flag, keep the old path for rollback, then remove it.

## Review comment drafts
- **blocker**: the salt defaults to `randomBytes(16)` per process. Every pod routes authors differently and every restart reshuffles them, so author pages lose posts on day one. Require a fixed salt.
- **blocker**: per-node `BIGSERIAL` ids collide. Permalinks return node 0's post with the same id, so shared links show the wrong post. Ids must be globally unique and should encode the shard.
- **blocker**: no migration for the 410 M existing rows. Every existing permalink 404s after cutover, and soon resolves to a new post with the recycled id.
- **major**: permalinks are 55 % of reads and now await all three nodes serially; node 0 failing takes down every permalink. What's the reason for keying by author?
- **major**: `% 3` remaps 75 % of authors when the planned 4th node arrives. Use logical shards.
- **major**: `recent` passes the global offset to each node, so page 2+ skips posts; and `Promise.all` fails the whole feed when one node rejects. Fetch `offset + limit` per node or use keyset pagination; use `allSettled` and return partial results.

Verdict: block. The one question to ask first: what is the bottleneck — disk, writes or reads? If it's disk, partitioning and archiving solve it without any of this.

## Interview follow-ups
- Did you consider partitioning or archiving before sharding? Usually cheaper: table partitioning, cold storage, a bigger disk, read replicas for the read load.
- How do you reshard online? Logical shards; move a whole logical shard with dual write and a cutover flag per shard.
- Hot authors? Accept the skew on logical shards and move hot shards to their own node, or split a single huge author with a salted sub-key.
- Cross-shard queries? Denormalise, keep a global index in a separate store, or serve the global feed from a precomputed timeline.
- Node-specific: `Promise.all` vs `Promise.allSettled` for scatter-gather? `all` rejects on the first rejection and leaves the other calls running; `allSettled` waits for all and lets you return partial results. Add a timeout either way.
