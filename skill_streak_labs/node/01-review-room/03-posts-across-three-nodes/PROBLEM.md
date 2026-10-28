# Spread posts across three database nodes

_Review Room · distributed · 12 min · 5 issues_

## The PR
**posts: hash-shard across three Postgres nodes**

> `posts` is by far the biggest thing in our single Postgres instance and the disk is at 86 %. This PR introduces a small sharding layer: a `Router` hashes the author id to pick one of three nodes, and `Repo` sits on top so callers don't care where a post lives. Author pages stay a single-node query, and permalinks and the global "latest" page fan out. Each node runs the same schema we have today. I tested with in-memory nodes: create, list by author, and the first page of recent posts all work. Infra already provisioned `posts-0`, `posts-1` and `posts-2`; I'd like to merge and switch traffic next sprint.

## System context
- **Product**: a community forum. 410 M rows in `posts` (2.1 TB with indexes), growing ~40 GB/month. Write rate 900 posts/s at peak; read rate 25 k/s.
- **Read paths**: permalink `GET /posts/{id}` (55 % of reads, ids appear in shared URLs and emails), author page (25 %), global "latest" feed with `?page=N` (15 %), search (5 %, served from Elasticsearch).
- **Authors**: heavily skewed. The top 0.1 % of authors (brands and bots) write 30 % of posts.
- **Schema** on each node: `posts(id BIGSERIAL PRIMARY KEY, author_id BIGINT, body TEXT, created_at TIMESTAMPTZ)`, with an index on `(author_id, created_at)`.
- **Deploy**: 20 stateless Node.js API pods (one process each); rolling deploys; pods restart several times a day.
- **Growth plan**: finance expects a 4th and 5th node within a year.
- **SLO**: permalink p99 < 150 ms.

## Files changed
- `pr/router.ts`: hash an author id to a node.
- `pr/repo.ts`: `Repo` with `create`, `byAuthor`, `get` (permalinks), and `recent` (global feed).
- `pr/memnode.ts`: in-memory node used in tests.
- `pr/repo.test.ts`: author tests.

## Your task
Timebox: 12 minutes. Leave review comments. For each, give:
- severity;
- the failure scenario: what a user sees, or what operations has to do;
- a test that would fail on this code.

End with a verdict and the one question you'd ask the author before anything else.

## Rules of the round
- Assume each node behaves like `MemNode`, backed by real Postgres.
- The 410 M existing rows currently live on the old primary; nothing else in the PR touches them.
- You may challenge whether sharding is the right move at all, but you must still review the code as written.
- Run `node --test "01-review-room/03-*/**/*.test.ts"` from `skill_streak_labs/node/`.
