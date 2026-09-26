---
lesson: system-design-L2-03-cdn-static
title: CDNs & static content
skill: system-design
track: caching
level: L2
status: verified
version-pin: none
question-count: 12
updated: 2026-09-26
---

## system-design-L2-03-cdn-static-q01

```yaml
id: system-design-L2-03-cdn-static-q01
format: mcq
difficulty: 2
tags: [cdn, latency, edge]
source: https://www.cloudflare.com/learning/cdn/what-is-a-cdn/
last-verified: 2026-09-26
status: verified
```

### Stem

What is the primary mechanism by which a CDN reduces page-load latency
for static assets?

### Options

- A) It upgrades every connection to a faster transport protocol negotiated
  between the edge and the browser, cutting per-request overhead
- B) It serves cached copies from edge servers geographically close to
  the user, cutting the network round-trip distance
- C) It parallelizes the origin's disk reads across many machines
- D) It compresses images better than the origin can

### Answer

B

### Why

Latency for small static assets is dominated by round-trip time, and RTT
is bounded by distance; a CDN's core trick is moving the content to a
point of presence near the user so the round trips are short. Everything
else CDNs offer (compression, protocol optimizations, DDoS absorption)
is layered on top of that placement advantage.

### Why not

- A) Modern protocols help, but an edge 20 ms away beats any protocol to
  an origin 200 ms away.
- C) Origin disk throughput is rarely the bottleneck for cacheable static
  files.
- D) Compression helps transfer size, but the origin can compress too —
  proximity is what the origin cannot replicate.

## system-design-L2-03-cdn-static-q02

```yaml
id: system-design-L2-03-cdn-static-q02
format: mcq
difficulty: 2
tags: [pull-cdn, cache-miss, origin]
source: https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/HowCloudFrontWorks.html
last-verified: 2026-09-26
status: verified
```

### Stem

In an origin-pull CDN (CloudFront-style), what happens the first time an
edge location receives a request for an object it has never seen?

### Options

- A) The edge redirects the user's browser directly to the origin
- B) The edge fetches the object from the origin, serves it to the user,
  and caches it for subsequent requests
- C) The request fails with 404 until the object is pre-pushed to that
  edge
- D) The edge serves a stale copy from the nearest sibling edge without
  contacting the origin

### Answer

B

### Why

Pull CDNs populate lazily: a cache miss is forwarded to the origin, the
response is streamed to the client and stored at the edge, and the next
request for the same cache key is a hit. This is why the first user in
each region pays origin latency ("cold edge") and why hit ratio, not
edge count, is the number to watch.

### Why not

- A) CDNs proxy the fetch — redirecting would leak origin load and defeat
  caching.
- C) Pre-pushing is the *push* CDN model; pull CDNs never require it.
- D) Some CDNs do tiered lookups, but a never-cached object ultimately
  comes from the origin, not conjured from a sibling that also lacks it.

## system-design-L2-03-cdn-static-q03

```yaml
id: system-design-L2-03-cdn-static-q03
format: mcq
difficulty: 3
tags: [cache-control, http-caching, ttl]
source: https://www.rfc-editor.org/rfc/rfc9111.html#name-max-age-2
last-verified: 2026-09-26
status: verified
```

### Stem

Which response header setting tells both a CDN and the browser that a
response may be cached by anyone and reused for a day without
revalidation?

### Options

- A) `Cache-Control: no-cache, max-age=86400`
- B) `Expires: 86400`
- C) `Cache-Control: public, max-age=86400`
- D) `Cache-Control: private, max-age=86400`

### Answer

C

### Why

Per RFC 9111, `max-age` gives freshness lifetime in seconds and `public`
explicitly permits shared caches (like CDN edges) to store the response.
86400 seconds is 24 hours. `private` restricts storage to the user's own
browser cache, and `no-cache` allows storage but requires revalidation
before every reuse — the opposite of "reuse without revalidation".

### Why not

- A) `no-cache` means "revalidate before use", which defeats the goal and
  contradicts the max-age.
- B) `Expires` takes an HTTP date, not a number of seconds; `86400` there
  is invalid and treated as already expired.
- D) `private` forbids shared caches — the CDN would not cache it.

## system-design-L2-03-cdn-static-q04

```yaml
id: system-design-L2-03-cdn-static-q04
format: mcq
difficulty: 3
tags: [cache-busting, versioned-urls, deploys]
source: https://web.dev/articles/http-cache
last-verified: 2026-09-26
status: verified
```

### Stem

Why do build tools put a content hash in static asset filenames
(`app.3f9a1c.js`) instead of relying on short TTLs for `app.js`?

### Options

- A) A new content hash is a new URL, so deploys are instantly visible
  while unchanged assets stay cacheable effectively forever
- B) Hashed filenames compress better over the network
- C) CDNs refuse to cache URLs without a hash component
- D) Browsers treat unhashed filenames as mutable and evict them from cache
  far more aggressively than content-addressed names

### Answer

A

### Why

Immutable, content-addressed URLs decouple freshness from time: the HTML
references the exact version it needs, so assets can ship
`Cache-Control: max-age=31536000, immutable` and never be revalidated,
while a deploy changes the reference and bypasses every stale copy at
once. Short TTLs force the opposite trade — constant revalidation *and*
a staleness window on every deploy.

### Why not

- B) Compression operates on content, not filenames.
- C) CDNs cache by URL regardless of its shape.
- D) Browser eviction is driven by cache pressure and headers, not
  filename patterns.

## system-design-L2-03-cdn-static-q05

```yaml
id: system-design-L2-03-cdn-static-q05
format: what-breaks
difficulty: 3
tags: [cache-invalidation, deploys, stale-html]
source: https://web.dev/articles/http-cache
last-verified: 2026-09-26
status: verified
```

### Stem

A team sets `Cache-Control: max-age=31536000` on *everything* their CDN
serves, including `index.html`. They deploy a breaking API change with
matching frontend code. What breaks?

### Scenario

Assets are content-hashed, HTML is not. Both HTML and assets now carry a
one-year freshness lifetime at the CDN edge and in browser caches. The
new backend removes an endpoint the old frontend calls.

### Options

- A) The CDN notices the deploy through its origin health checks and
  automatically re-fetches the HTML at every edge, so the stale window
  lasts only until the next polling cycle
- B) Only users on slow connections see the old site
- C) Users keep receiving year-fresh cached HTML that references the old
  bundle, which calls the removed endpoint — and no server-side change
  can reach browsers that cached it
- D) The content-hashed assets go stale, but the HTML stays correct

### Answer

C

### Why

The HTML is the mutable entry point in a content-hashed scheme — it must
stay revalidatable (`no-cache` or short max-age) precisely because it is
what points at the current hashes. A long-lived cached HTML pins users to
the old bundle; CDN purge fixes edges, but browser caches honor the
original header and cannot be purged remotely. Freshness lifetimes are a
promise you cannot take back.

### Why not

- A) Pull CDNs re-fetch on expiry or explicit purge, not on deploys they
  cannot see.
- B) Connection speed is irrelevant; any browser holding the cached HTML
  is affected.
- D) Inverted: hashed assets are immutable and safe; the unhashed HTML is
  the hazard.

## system-design-L2-03-cdn-static-q06

```yaml
id: system-design-L2-03-cdn-static-q06
format: what-breaks
difficulty: 3
tags: [vary, cache-key, fragmentation]
source: https://www.rfc-editor.org/rfc/rfc9111.html#name-vary
last-verified: 2026-09-26
status: verified
```

### Stem

To fix a compression bug, an engineer adds `Vary: User-Agent` to all
static asset responses. The bug goes away. What breaks at the CDN?

### Scenario

The CDN previously cached one copy of each asset per URL. Assets are
requested by thousands of distinct browser User-Agent strings.

### Options

- A) Hit ratio collapses — the cache must store a separate variant per
  distinct User-Agent value, so most requests become effective misses to
  the origin
- B) The CDN rejects the Vary header and stops caching entirely
- C) Nothing — Vary is a hint for private browser caches only, and shared
  caches like CDN edges are free to ignore it when building their per-URL
  cache keys
- D) Users receive assets compressed for the wrong browser

### Answer

A

### Why

`Vary` names request headers that become part of the cache key (RFC
9111): a response varying on User-Agent can only be reused for requests
with the *same* User-Agent string, and UA strings are near-unique in
practice. The cache fragments into thousands of variants of identical
content. The right fix scopes variance to what actually differs —
`Vary: Accept-Encoding` — or normalizes the varying header at the edge.

### Why not

- B) Vary is standard; caches honor it rather than rejecting it.
- C) Shared caches are exactly where Vary bites hardest.
- D) Vary prevents wrong-variant serving — that is its job; the cost is
  fragmentation, not correctness.

## system-design-L2-03-cdn-static-q07

```yaml
id: system-design-L2-03-cdn-static-q07
format: what-breaks
difficulty: 3
tags: [origin-shield, thundering-herd, cache-miss]
source: https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/origin-shield.html
last-verified: 2026-09-26
status: verified
```

### Stem

A video goes viral globally seconds after upload. The CDN has hundreds
of edge locations and no intermediate caching tier. What breaks at the
origin?

### Scenario

Every edge location starts cold for this object. Requests arrive at all
edges nearly simultaneously; each edge, on miss, fetches from the single
origin.

### Options

- A) Only DNS resolution slows down
- B) The edges queue globally behind a single fetch by design
- C) Nothing — the first edge to fetch the video populates all other edge
  locations automatically over the CDN's private backbone, so the origin
  only ever sees a single request no matter how many edges start cold
- D) The origin absorbs a miss from every edge at once — hundreds of
  near-simultaneous fetches of the same object — a load spike that can
  saturate origin bandwidth exactly at the moment of peak demand

### Answer

D

### Why

Edge caches are independent; a globally cold, globally hot object turns
"one origin fetch" into "one per edge (or per edge server)". An origin
shield / regional mid-tier collapses this fan-in: edges miss to the
shield, and the origin sees roughly one fetch per object per shield.
CloudFront documents origin shield precisely as a collapse layer for
origin load.

### Why not

- A) DNS is unrelated to origin fetch fan-in.
- B) Global request coalescing across independent PoPs does not exist by
  default; coalescing happens within a cache node or tier.
- C) Cross-edge population is not automatic — that would *be* a shield
  tier or peer-fill feature, which this setup lacks.

## system-design-L2-03-cdn-static-q08

```yaml
id: system-design-L2-03-cdn-static-q08
format: what-breaks
difficulty: 3
tags: [private-content, cache-control, data-leak]
source: https://www.rfc-editor.org/rfc/rfc9111.html#name-private
last-verified: 2026-09-26
status: verified
```

### Stem

An API that returns the logged-in user's profile is put behind the CDN
"for speed", with `Cache-Control: public, max-age=60` copied from the
static-asset config. What breaks?

### Scenario

The CDN caches by URL. The endpoint is `/api/me` and authenticates via a
cookie. Response bodies contain names, emails, and account details.

### Options

- A) The cache automatically stores one variant per session cookie value,
  wasting edge storage on duplicate bodies but leaking nothing between
  users
- B) Responses slow down because the CDN must decrypt cookies
- C) Nothing — CDNs never cache API routes
- D) The first user's profile is cached at the edge and served to *other*
  users who request `/api/me` within the TTL — a cross-user data leak

### Answer

D

### Why

`public` explicitly authorizes shared caches to store the response, and
the cache key here is just the URL — identical for every user. Whoever
misses first fills the cache for everyone. Per-user responses need
`Cache-Control: private` (or `no-store`), and this class of
misconfiguration is a recurring real-world incident pattern (shared
caches serving other users' authenticated pages).

### Why not

- A) Keying on cookies happens only if the cache key or Vary is
  configured to include them — not automatically.
- B) CDNs pass cookies through; they do not decrypt or process them
  unless configured to key on them.
- C) CDNs cache whatever their configuration and response headers permit;
  `/api/` paths get no special immunity.

## system-design-L2-03-cdn-static-q09

```yaml
id: system-design-L2-03-cdn-static-q09
format: mcq
difficulty: 3
tags: [stale-while-revalidate, freshness]
source: https://www.rfc-editor.org/rfc/rfc5861.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does `Cache-Control: max-age=600, stale-while-revalidate=60` allow
a cache to do in the 60 seconds after the 600-second freshness lifetime
ends?

### Options

- A) Block requests until the origin confirms the copy is still valid
- B) Extend the freshness lifetime by another 600 seconds automatically
- C) Serve the stale copy immediately while refreshing it from the origin
  in the background
- D) Serve the stale copy only if the origin is unreachable

### Answer

C

### Why

RFC 5861 defines stale-while-revalidate as permission to hide
revalidation latency: within the window, the cache responds instantly
with the stale object and revalidates asynchronously, so users never
wait on the origin round trip. Serving stale because the origin is
*down* is the sibling directive, `stale-if-error`.

### Why not

- A) Blocking on revalidation is the default behavior the directive
  exists to avoid.
- B) Nothing self-extends freshness; the background revalidation fetches
  a fresh response with its own lifetime.
- D) That is `stale-if-error` — a distinct directive in the same RFC.

## system-design-L2-03-cdn-static-q10

```yaml
id: system-design-L2-03-cdn-static-q10
format: fill-blank
difficulty: 2
tags: [cache-hit-ratio, metrics]
source: https://www.cloudflare.com/learning/cdn/what-is-a-cache-hit-ratio/
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the formula for the metric that best summarizes how much load a
CDN is absorbing for you.

### Code

```
cache hit ratio = cache hits / ____
```

### Answer

`total requests` (accepted: `(hits + misses)`, `all requests`)

### Why

Hit ratio is hits over all cacheable requests (hits plus misses); it is
the fraction of traffic the edge answered without touching the origin.
It falls out of exactly the things this lesson covers: cache-key design,
TTLs, Vary discipline, and invalidation strategy — which is why it is the
first number to check when "the CDN isn't helping".

## system-design-L2-03-cdn-static-q11

```yaml
id: system-design-L2-03-cdn-static-q11
format: order-steps
difficulty: 2
tags: [request-path, dns, edge]
source: https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/HowCloudFrontWorks.html
last-verified: 2026-09-26
status: verified
```

### Stem

Order the steps of a user's first-ever request for an image served
through a pull CDN, from address bar to rendered image.

### Steps

- A) DNS resolves the site's asset hostname to a nearby CDN edge
- B) The browser sends the HTTP request to that edge location
- C) The edge checks its cache and finds no copy of the object
- D) The edge requests the object from the origin server
- E) The edge caches the origin's response and returns it to the browser

### Answer

A, B, C, D, E

### Why

CDN routing starts at DNS (or anycast), which is how the "nearest edge"
choice happens before any HTTP is spoken; then the standard pull-CDN
miss path runs: local cache check, origin fetch, store-and-serve. Every
subsequent request in that region short-circuits at step C as a hit —
the whole point of the architecture.

## system-design-L2-03-cdn-static-q12

```yaml
id: system-design-L2-03-cdn-static-q12
format: order-steps
difficulty: 3
tags: [cache-invalidation, purge, deploys]
source: https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/Invalidation.html
last-verified: 2026-09-26
status: verified
```

### Stem

A wrong image was published at a URL that must keep its name, and it is
now cached at CDN edges with a 24-hour TTL. Order the steps that get the
corrected image in front of all users.

### Steps

- A) Upload the corrected object to the origin at the same URL
- B) Issue a CDN invalidation (purge) for that URL
- C) Edges drop or mark stale their cached copy
- D) The next request at each edge misses and pulls the corrected object
  from the origin

### Answer

A, B, C, D

### Why

Purge-after-publish ordering matters: invalidating *before* the origin
has the new object just re-caches the wrong one on the next miss. The
purge only empties edges — repopulation is lazy, per edge, on the next
request. This flow is the escape hatch for mutable URLs; content-hashed
URLs avoid needing it at all, which is why invalidations should be rare
in a well-designed pipeline.
