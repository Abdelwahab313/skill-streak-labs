# Caching at the Edge: Node.js angle

Shared notes: [NOTES.md](NOTES.md)

## Node.js angle
- Set caching headers deliberately in Node: `Cache-Control` with `s-maxage` for the CDN and a short or zero `max-age` for browsers, plus `Vary` for anything that changes the representation.
- Never let a shared cache store a personalised response: anything with `Set-Cookie` or per-user data gets `Cache-Control: private` or `no-store`.
- In-process request collapsing is a single-flight map, `Map<key, Promise<Value>>`: concurrent misses await the same promise, and the entry is deleted when it settles.
- Express sends weak ETags (`W/"..."`) by default (`app.set('etag', 'weak')`); behind a CDN, decide whether conditional requests should reach the origin at all.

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

## How to test your understanding here

2. Hands-on: put the Node origin (`lab/origin.ts`) behind nginx `proxy_cache` (as the "edge") using Docker, and add `add_header X-Cache $upstream_cache_status`.
   - `curl -I` twice: expect `MISS`, then `HIT`.
   - Change the origin response: expect the stale body until the TTL runs out.
   - Add `proxy_cache_use_stale updating` and `proxy_cache_lock on`, then fire 100 concurrent requests on a cold key. Expect one origin hit in the origin log.
