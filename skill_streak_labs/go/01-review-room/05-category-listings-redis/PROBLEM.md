# Put category listings behind Redis

_Review Room · performance · 12 min · 6 issues_

## The PR
**catalog: cache category listing in Redis**

> `ListByCategory` has been at the top of the slow-query report for a month: mean 340 ms, and it hits Postgres on every request. This PR puts Redis in front of the category listing endpoint with cache-aside: check Redis, fall back to Postgres on a miss, and store the result. On the second hit the DB isn't touched at all, which the test shows. The plan is to enable it behind a flag for the top 20 category pages first, since they get most of the traffic. I didn't touch the query itself; once this is in, the slow query should disappear from the report.

## System context
- **catalog-api** (Go), 16 pods. The category listing serves 6,000 req/s at peak, and the top 20 categories take 70 % of that.
- **Query params**: `page` (24 products per page), `sort` (`price_asc`, `newest`, `popular`). The `X-Currency` header is set by the edge from the shopper's country; prices are shown in EUR, GBP, USD or SEK.
- **Products**: price and stock change about 3,000 times an hour through the merchandising tool and the inventory sync. Merchandising expects price changes to show on the site within 1 minute.
- **Redis**: a single ElastiCache primary with one replica. Failover takes about 30 s, and connection errors are returned during that window.
- **Postgres primary**: 16 vCPU, already at 70 % CPU at peak; `ListByCategory` joins products, prices and images (N+1 over images in the repo layer).
- **SLO**: listing p99 < 250 ms, 99.9 % availability.

## Files changed
- `pr/listing.go`: cache-aside handler for `GET /categories/{id}/products`.
- `pr/memory.go`: in-memory cache standing in for Redis.
- `pr/listing_test.go`: test that the second request hits the cache.

## Your task
Timebox: 12 minutes. Leave review comments. For each, give:
- severity;
- the failure scenario: what a shopper or the DB experiences, and when;
- a test that proves it.

Say whether this should be enabled for the top 20 categories as-is.

## Rules of the round
- Assume Redis `GET` on a missing key maps to `ErrMiss`, and any network error comes back as another error.
- You may ask about traffic shape; System context is the answer.
- Run `go test ./01-review-room/05-category-listings-redis/...` from `skill_streak_labs/go/`.
