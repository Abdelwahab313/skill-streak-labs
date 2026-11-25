# Put category listings behind Redis: Node.js angle

Shared brief: [PROBLEM.md](PROBLEM.md)

## Files changed

- `pr/listing.ts`: cache-aside handler for `GET /categories/:id/products`.
- `pr/memory.ts`: in-memory cache standing in for Redis.
- `pr/listing.test.ts`: test that the second request hits the cache.

## Run

Run `node --test "01-review-room/05-*/**/*.test.ts"` from `skill_streak_labs/node/`.

## Stack context

The shared brief says this in neutral terms; here is the wording for this stack.

> `listByCategory` has been at the top of the slow-query report for a month: mean 340 ms, and it hits Postgres on every request. This PR puts Redis in front of the category listing endpoint with cache-aside: check Redis, fall back to Postgres on a miss, and store the result. On the second hit the DB isn't touched at all, which the test shows. The plan is to enable it behind a flag for the top 20 category pages first, since they get most of the traffic. I didn't touch the query itself; once this is in, the slow query should disappear from the report.
- **catalog-api** (Node.js 22, TypeScript, `node:http`), 16 pods. The category listing serves 6,000 req/s at peak, and the top 20 categories take 70 % of that.
- **Postgres primary**: 16 vCPU, already at 70 % CPU at peak; `listByCategory` joins products, prices and images (N+1 over images in the repo layer).
- Assume Redis `GET` on a missing key rejects with `CacheMissError`, and any network error rejects with another error.
