# Crawling the Web Politely: Go angle

Shared notes: [NOTES.md](NOTES.md)

## Hands-on lab
Go test with an `httptest.Server` serving a synthetic site:
- `/` links to `/a?x=1&y=2`, `/a?y=2&x=1` (same page), `/private/secret`, `/calendar?month=1`;
- `/calendar?month=N` links to `/calendar?month=N+1` forever;
- `/robots.txt` → `User-agent: *\nDisallow: /private`.

Crawler, in a scratch module (the labs module is stdlib-only): frontier queue, `golang.org/x/time/rate` limiter per host (`rate.Every(100*time.Millisecond)`, burst 1), `github.com/temoto/robotstxt` (`robotstxt.FromStatusAndBytes(code, body)` already maps 4xx to allow-all and 5xx to disallow-all), normalization (parse URL, sort query with `url.Values.Encode()`, drop fragment), max depth 5 and max 200 pages per host. Record fetch timestamps in the handler.

Assertions:
- no request ever hits `/private/*`;
- `/a?x=1&y=2` fetched exactly once;
- crawl terminates (test completes within a timeout) and the calendar is cut off at the budget or depth;
- consecutive request timestamps to the host are ≥ 100 ms apart (allow small tolerance).

Then remove normalization → the duplicate is fetched twice; remove depth/budget → the test hits its timeout.

## How to test your understanding here

2. Hands-on: a Go `httptest` server that serves a generated site with:
   - a robots.txt disallowing `/private`;
   - an infinite `/calendar?month=` trap;
   - duplicate pages reachable through different query orders.
   Write a crawler (scratch module) with per-host rate limiting (`golang.org/x/time/rate`), `github.com/temoto/robotstxt`, URL normalization and a depth/page budget. Assert that:
   - it never fetches `/private`;
   - the per-host rate stays at or below the limit;
   - duplicates are fetched once;
   - the crawl terminates.
