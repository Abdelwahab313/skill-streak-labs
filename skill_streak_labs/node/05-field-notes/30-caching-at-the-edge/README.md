# Caching at the Edge

Full notes: [NOTES.md](NOTES.md)

_Field Note · Caching, Infrastructure · ~30 min_

## What it covers
A CDN applies caching basics at continental scale, plus one new problem: invalidating copies that live in datacenters you don't run.

## Core ideas to own
- Cache key: URL plus whatever `Vary` names, plus query-string normalization. `Vary: Cookie` or `User-Agent` destroys the hit rate.
- `Cache-Control` directives:
  - `max-age` for browsers, `s-maxage` for shared caches.
  - `public` / `private` / `no-store`.
  - `stale-while-revalidate`, `stale-if-error`.
  - `immutable` for fingerprinted assets.
- Invalidation options, best first:
  1. Versioned or fingerprinted URLs: nothing to purge.
  2. Surrogate keys or cache tags (Fastly `Surrogate-Key`; Cloudflare `Cache-Tag`, on every plan).
  3. Purge by URL.
  4. Short TTL plus stale-while-revalidate.
  Purges spread across PoPs asynchronously.
- Origin protection: tiered caching or an origin shield, plus request collapsing (one origin fetch per key per PoP).
- Revalidation with `ETag`/`If-None-Match` or `Last-Modified` returns a `304` instead of the full body.
- Edge-only TTLs: `CDN-Cache-Control` (RFC 9213) overrides `Cache-Control` for CDNs only and is usually forwarded, not stripped. `Cache-Status` (RFC 9211) shows hit/miss per cache hop when debugging.
- Dynamic and personalized content: short TTLs, edge compute, or don't cache at the shared edge.
- Security:
  - Cache poisoning through unkeyed headers (`X-Forwarded-Host`).
  - Caching authenticated or `Set-Cookie` responses leaks them to other users.
  - Web cache deception (`/account/profile.css`).
- Measure hit ratio by requests and by bytes, origin offload, and TTFB per PoP.

## Classic traps interviewers probe
- Purge-all on every deploy, which stampedes the origin.
- Long TTL on HTML that points at assets that no longer exist.
- Missing `private` on authenticated responses.
- Query-param order or tracking params exploding the key space.

## How to test your understanding here
1. Self-quiz
   1. Why are fingerprinted asset URLs better than purges?
   2. What does `stale-while-revalidate=60` buy you?
   3. How does an origin shield reduce origin load?
   4. Describe a cache poisoning attack.
   5. Which header stops a shared cache from storing a user's dashboard response?
   <details><summary>Answers</summary>

   1. A new URL is a new key: instant, atomic, and the TTL can be a year.
   2. Users get the stale copy instantly while one background fetch refreshes it, for up to 60 s past expiry.
   3. All PoPs miss into one shield cache, so origin sees one request per key instead of one per PoP.
   4. The attacker sends a request with an unkeyed header that changes the response (say, a script host). The CDN caches that response under the normal key and serves it to everyone.
   5. `Cache-Control: private` (or `no-store`).
   </details>
2. Hands-on: put the Node origin (`lab/origin.ts`) behind nginx `proxy_cache` (as the "edge") using Docker, and add `add_header X-Cache $upstream_cache_status`.
   - `curl -I` twice: expect `MISS`, then `HIT`.
   - Change the origin response: expect the stale body until the TTL runs out.
   - Add `proxy_cache_use_stale updating` and `proxy_cache_lock on`, then fire 100 concurrent requests on a cold key. Expect one origin hit in the origin log.

## Links to practice items
- Review Room: Put category listings behind Redis
- Field Notes: Cache Patterns and Their Trade-offs (07); Redis Caching Under Pressure (37); Streaming Video to Every Screen (49)
