# Crawling the Web Politely

Full notes: [NOTES.md](NOTES.md)

_Field Note · Distributed Systems, Infrastructure · ~40 min_

## What it covers
A large-scale crawler is a graph traversal problem dressed up as systems design. The pieces:
- a URL frontier that never runs dry;
- per-domain politeness limits;
- dedup at billions of URLs;
- robots.txt rules that reshape the crawl.

## Core ideas to own
- Frontier (Mercator-style):
  - Front queues order URLs by priority.
  - Back queues are one per host, so politeness is enforced per host.
  - A heap of "next allowed fetch time" per host decides what goes next.
- Politeness:
  - Fetch and cache robots.txt per host (≤ 24 h) and obey it per RFC 9309: a 4xx means crawl freely, a 5xx or network error means assume everything is disallowed; the longest matching rule wins and `allow` wins ties; `Crawl-delay` is not in the RFC.
  - Keep per-host concurrency at about 1 with delays. Back off on 429/503.
  - Send an identifiable user agent.
- Partition by hash(host) across crawler nodes, so each host's politeness state lives on one node.
- URL normalization: lowercase scheme/host, drop default ports and fragments, sort query params, strip tracking params, resolve relative links.
- Dedup:
  - Seen-URL set at billions of entries: Bloom filter (accept rare false "seen") or a sharded KV store.
  - Content dedup with a checksum for exact copies and SimHash for near-duplicates.
- Crawler traps (infinite calendars, session IDs in URLs, link loops): limit depth, URL length and pages per host.
- DNS is often the bottleneck. Cache it locally.
- Fetch hygiene: timeouts, maximum body size, content-type filter, redirect limit.
- Recrawl scheduling by change rate. Conditional GETs (`If-None-Match` / `If-Modified-Since`).
- Store raw pages in object storage. Parsing and link extraction is a separate pipeline stage.

## Classic traps interviewers probe
- A single global FIFO that hammers one host.
- An in-memory seen set.
- Ignoring robots.txt, or treating a robots.txt 5xx as "no rules" (it means disallow everything).
- No trap limits, so the crawl never finishes.
- Re-fetching unchanged pages without conditional GETs.

## How to test your understanding here
1. Self-quiz
   1. Why per-host back queues?
   2. Bloom filter false positive vs false negative: which one does the crawler tolerate?
   3. How do you detect a calendar trap?
   4. How do you split work across 100 crawler nodes?
   5. How do you decide when to recrawl a page?
   <details><summary>Answers</summary>

   1. They enforce one in-flight request and the delay per host while keeping all workers busy on other hosts.
   2. False positives: a URL occasionally skipped as "seen". Bloom filters never give false negatives.
   3. Per-host page budgets, depth and URL-length caps, and repeated path patterns.
   4. Hash the host to a node, so politeness and robots state stay local. URLs discovered for other hosts are forwarded to their owner node.
   5. Estimate the change rate from history. Use conditional GETs, and prioritize important pages.
   </details>
2. Hands-on: a Go `httptest` server that serves a generated site with:
   - a robots.txt disallowing `/private`;
   - an infinite `/calendar?month=` trap;
   - duplicate pages reachable through different query orders.
   Write a crawler (scratch module) with per-host rate limiting (`golang.org/x/time/rate`), `github.com/temoto/robotstxt`, URL normalization and a depth/page budget. Assert that:
   - it never fetches `/private`;
   - the per-host rate stays at or below the limit;
   - duplicates are fetched once;
   - the crawl terminates.

## Links to practice items
- Field Notes: Approximate Answers: Bloom, HLL, Count-Min (23); Quotas Across a Fleet (26); How Object Stores Work (39)
