# Caching at the Edge
_Field Note · Caching, Infrastructure · ~30 min_

## Mental model

A CDN is a fleet of shared HTTP caches (PoPs) placed close to users and run by someone else. Everything it does is driven by two things you control: the **cache key** (which requests are considered the same) and the **response headers** (how long a stored copy may be served and to whom). The new problem compared to an application cache is that copies live in hundreds of places you can't touch directly. So the best invalidation is the one you never need: give changed content a new URL. Everything else (purges, short TTLs, revalidation) is a trade between freshness, origin load and hit rate.

```
 user (Cairo) ──▶ PoP CAI  ── miss ──▶ regional tier / origin shield (FRA) ── miss ──▶ origin
                    │  hit (key = host + path + normalized query + Vary headers)          │
                    ▼                                                                      │
              cached copy: fresh for s-maxage, then stale-while-revalidate ─── async ─────┘
                                                   304 Not Modified via ETag if unchanged
 deploy: /app.3f9a1c.js (new URL, immutable, 1y)   /index.html (short TTL or purge by tag)
```

## Mechanics

1. **Cache key.**
   - Default: scheme + host + path + query string.
   - Normalise the query: sort params; strip tracking params like `utm_*`, `fbclid`. Otherwise one asset becomes thousands of keys.
   - `Vary: Accept-Encoding` is fine, since the CDN normalises it to a few values.
   - `Vary: Cookie`, `Vary: User-Agent` or `Vary: Authorization` effectively make every response unique: the hit rate collapses.
   - Most CDNs let you configure key components explicitly (Cloudflare cache rules, Fastly VCL, CloudFront cache policies).
2. **Freshness headers** (HTTP caching semantics, RFC 9111):
   - `Cache-Control: max-age=N`: the browser and shared caches may serve without asking for N seconds.
   - `s-maxage=N`: overrides max-age for shared caches only. Use it for a long CDN TTL with a short browser TTL.
   - `public` / `private` / `no-store`: `private` means only the user's browser may store it. `no-store` means nobody may.
   - `no-cache`: may store, but must revalidate before every use. It does not mean "don't cache".
   - `immutable`: tells browsers not to revalidate even on reload. For fingerprinted assets.
   - `stale-while-revalidate=N` (RFC 5861): after expiry, serve stale for up to N seconds while refreshing in the background.
   - `stale-if-error=N`: serve stale if the origin errors.
   - `CDN-Cache-Control` (RFC 9213, 2022): same directive syntax as `Cache-Control`, but only CDN caches obey it, and a valid value makes them ignore `Cache-Control` and `Expires`. CDNs typically *forward* it downstream (the RFC says they MAY remove it), so don't put secrets in it; browsers simply ignore it. Cloudflare, Fastly and Akamai honour it. Targeted variants like `Cloudflare-CDN-Cache-Control` apply to one vendor only.
   - `Surrogate-Control` is the older, non-standard edge header (Fastly, Varnish, Akamai). Those CDNs usually strip it before the response leaves the edge.
3. **Revalidation.** The origin sends `ETag` or `Last-Modified`. When the copy is stale, the cache sends `If-None-Match` / `If-Modified-Since`. If the content hasn't changed, the origin answers `304` with no body: cheap on bandwidth, though it's still a request.
4. **Invalidation options, best first.**
   1. **Versioned URLs:** `app.3f9a1c.js`, `/img/v=1729/logo.png`. A new deploy references new URLs, so the old copies just age out. Atomic across all PoPs, with no purge API. Cache for a year with `immutable`.
   2. **Surrogate keys / cache tags:** the origin tags responses (`Surrogate-Key: product-42 category-7` on Fastly, `Cache-Tag: product-42,category-7` on Cloudflare). On a product update, purge the tag and every page that showed product 42 drops out. Fastly supports this on all accounts; Cloudflare has offered purge by tag, prefix and hostname on every plan, Free included, since 2025 (rate limits differ per plan, e.g. 5 tag-purge requests/minute on Free).
   3. **Purge by URL:** precise, but you must know every URL variant (query strings, encodings).
   4. **Short TTL + stale-while-revalidate:** no purge needed; bounded staleness.
   Purges propagate to PoPs asynchronously, typically seconds; plan for a window where some PoPs still serve old content.
5. **Origin protection.**
   - **Tiered caching / origin shield:** edge PoPs miss into a regional cache, not straight to origin, so the origin sees roughly one request per key per shield instead of one per PoP.
   - **Request collapsing:** concurrent misses for the same key at one PoP wait for a single origin fetch (nginx `proxy_cache_lock`, Varnish request coalescing, built into most CDNs).
   - **Purge-all is dangerous:** every PoP misses at once, and the origin takes the full traffic. Never purge everything on deploy.
6. **Dynamic and personalised content.**
   - Cache the shell and fetch personal data client-side.
   - Or use edge compute to assemble pages (Edge Side Includes, Workers).
   - Or micro-cache dynamic pages for 1–5 s, which collapses spikes for anonymous traffic.
   - Authenticated API responses: `private, no-store` unless you really mean to share them.
7. **Security.**
   - **Cache poisoning:** a request header that isn't in the key but changes the response (`X-Forwarded-Host` used to build absolute URLs, `X-Original-URL`) lets an attacker plant a malicious response under a normal key. Fix: don't trust unkeyed headers, or add them to the key.
   - **Web cache deception:** `/account/settings/nonexistent.css` gets routed by the app to the account page, and the CDN caches it as a static `.css`. Fix: cache by explicit rules or content type, and 404 unknown paths.
   - **`Set-Cookie` on cacheable responses:** never cache responses that set cookies.
   - Signed URLs or signed cookies protect private content (paid video).
8. **Metrics and debugging.** Request hit ratio, byte hit ratio (more important for cost), origin offload (origin requests ÷ total), TTFB per PoP and region, 5xx from origin vs edge, purge latency.
   - To debug one response, read `Cache-Status` (RFC 9211, 2022): each cache in the chain appends an entry, e.g. `Cache-Status: OriginShield; fwd=uri-miss; stored, EdgePoP; hit; ttl=240`. It replaces vendor headers like `X-Cache` / `CF-Cache-Status`, which most CDNs still send as well.

## Trade-offs

| Strategy | Freshness | Origin load | Complexity | Best for |
|---|---|---|---|---|
| Fingerprinted URL + 1y immutable | Instant (new URL) | Minimal | Build pipeline | JS/CSS/images |
| Short TTL (e.g. 60 s) + SWR | ≤ TTL + SWR | Moderate | Low | Catalog pages, public APIs |
| Long TTL + tag purge | Seconds after purge | Low | Origin must emit tags | Product/article pages |
| Purge by URL | Seconds after purge | Low | Must enumerate variants | Few, known URLs |
| Micro-cache 1–5 s | ~seconds stale | Collapses spikes | Low | Anonymous dynamic pages |
| No shared cache (`private`) | Always fresh | Full | None | Authenticated, personalised data |

## Failure modes in production

- **Origin melts right after a deploy** → purge-all on deploy; every PoP misses at once → fingerprinted assets, tag purges, origin shield, request collapsing.
- **Users get the new HTML that references a deleted JS bundle (404s)** → old assets deleted on deploy while HTML cached elsewhere is still old (or vice versa) → keep old assets for several deploys; short TTL on HTML, long on assets.
- **One user's dashboard served to another** → API response cached because it lacked `private`; CDN rule cached `/api/*` → explicit `Cache-Control: private, no-store`; allowlist cacheable paths.
- **Hit ratio 20% on static assets** → cache-busting `?t=timestamp` params, tracking params, `Vary: User-Agent` → normalise the key, strip params, remove bad `Vary`.
- **Defaced page served globally** → cache poisoning via unkeyed `X-Forwarded-Host` → ignore client-sent forwarding headers at the origin, or include them in the key.
- **Stale prices for 10 minutes after update** → long TTL, no purge hook → tag-based purge on price change, or short TTL + SWR.

## Worked interview answer

*"Our e-commerce site's origin falls over during sales. How would you use a CDN properly?"*

"I'd split traffic by type and set caching per type.

**Static assets:** fingerprinted filenames from the build, `Cache-Control: public, max-age=31536000, immutable`. They never need purging. Old versions stay on the origin for a few deploys so cached HTML that references them keeps working.

**Anonymous HTML pages** like product and category pages: cache at the edge with `s-maxage` of a few minutes plus `stale-while-revalidate`, and a short browser `max-age`. The origin emits surrogate keys, product id and category id, so a price change purges exactly the pages showing that product.

**Personalised parts** (cart count, login state): fetched client-side from an API marked `private, no-store`, so the page shell stays shared.

**Protecting the origin:**
- turn on an origin shield / tiered cache so a miss comes from one regional tier, not 200 PoPs;
- request collapsing so a hot key causes one origin fetch;
- normalise the cache key: sort query params, strip `utm_*` and similar;
- remove any `Vary: Cookie`.

**Deploys:** never purge everything.

Then I'd measure: byte hit ratio and origin offload before and after, and load-test a sale scenario with a cold cache to check the shield holds.

On security, I'd make sure the origin doesn't build URLs from `X-Forwarded-Host` (cache poisoning) and that no response with `Set-Cookie` or user data is ever cacheable."

## Hands-on lab

`lab/origin.ts` (zero deps, `node:http`; `PORT` env, default 8080). `GET /page` counts and logs each origin hit, waits 200 ms so request collapsing is visible, and answers `version N` with `Cache-Control: public, s-maxage=30, max-age=0`. `GET /bump` increments the version.

Checked directly, without nginx (Node 22.22.3, macOS, 2026-10-27): `/page` returned the `Cache-Control` header and `version 1`, `/bump` returned `bumped to 2`, the next `/page` returned `version 2`, and the log showed `origin hit #1`, `origin hit #2`.

`nginx.conf` (edge):

```nginx
events {}
http {
  proxy_cache_path /tmp/cache keys_zone=edge:10m max_size=100m inactive=10m;
  server {
    listen 80;
    location / {
      proxy_pass http://origin:8080;
      proxy_cache edge;
      proxy_cache_lock on;
      proxy_cache_use_stale updating error timeout;
      proxy_cache_background_update on;
      add_header X-Cache $upstream_cache_status always;
    }
  }
}
```

`docker-compose.yml`: `origin` (`node:22` image running `node lab/origin.ts`; the `node:22` tag tracks the latest 22.x release, and type stripping is on by default from 22.18, so pin `node:22.22` or newer if you pin at all) and `edge` (`nginx:stable` mounting the conf, port 8088:80).

Steps and expected results:
1. `curl -sI localhost:8088/page | grep X-Cache` twice → `MISS`, then `HIT`.
2. `curl localhost:8088/bump` goes straight to the origin from inside the network (or expose 8080). Then curl `/page` → still `version 1` until 30 s pass, then `STALE`/`UPDATING` briefly, then `version 2`.
3. Cold key collapse:
   - Restart nginx with an empty cache (`docker compose restart edge`, cache in tmpfs).
   - Run `hey -n 100 -c 100 http://localhost:8088/page`.
   - Origin log shows 1 hit, not 100.
   - Remove `proxy_cache_lock on` and repeat → many origin hits.
4. Key explosion: request `/page?utm_source=a` … `?utm_source=z`. Each is a `MISS`. Fix with `proxy_cache_key "$scheme$host$uri";` (drops the query entirely; fine for this endpoint) and confirm `HIT`s.

## Node.js angle

- Set caching headers deliberately in Node: `Cache-Control` with `s-maxage` for the CDN and a short or zero `max-age` for browsers, plus `Vary` for anything that changes the representation.
- Never let a shared cache store a personalised response: anything with `Set-Cookie` or per-user data gets `Cache-Control: private` or `no-store`.
- In-process request collapsing is a single-flight map, `Map<key, Promise<Value>>`: concurrent misses await the same promise, and the entry is deleted when it settles.
- Express sends weak ETags (`W/"..."`) by default (`app.set('etag', 'weak')`); behind a CDN, decide whether conditional requests should reach the origin at all.

## Further reading

- RFC 9111, HTTP Caching: https://www.rfc-editor.org/rfc/rfc9111
- RFC 5861, HTTP Cache-Control Extensions for Stale Content: https://www.rfc-editor.org/rfc/rfc5861
- nginx docs, `ngx_http_proxy_module` (proxy_cache_lock, proxy_cache_use_stale): https://nginx.org/en/docs/http/ngx_http_proxy_module.html
- Fastly docs, purging with surrogate keys: https://docs.fastly.com/en/guides/working-with-surrogate-keys
- James Kettle (PortSwigger), "Practical Web Cache Poisoning" (2018) research
