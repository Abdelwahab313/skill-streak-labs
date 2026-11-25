# Caching at the Edge: Go angle

Shared notes: [NOTES.md](NOTES.md)

## Hands-on lab
`origin/main.go`:

```go
package main

import (
	"fmt"
	"log"
	"net/http"
	"sync/atomic"
	"time"
)

var hits atomic.Int64
var version atomic.Int64

func main() {
	version.Store(1)
	http.HandleFunc("/page", func(w http.ResponseWriter, r *http.Request) {
		n := hits.Add(1)
		log.Printf("origin hit #%d", n)
		time.Sleep(200 * time.Millisecond) // make collapsing visible
		w.Header().Set("Cache-Control", "public, s-maxage=30, max-age=0")
		fmt.Fprintf(w, "version %d\n", version.Load())
	})
	http.HandleFunc("/bump", func(w http.ResponseWriter, r *http.Request) { version.Add(1) })
	log.Fatal(http.ListenAndServe(":8080", nil))
}
```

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

`docker-compose.yml`: `origin` (golang image running main.go) and `edge` (`nginx:stable` mounting the conf, port 8088:80).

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

2. Hands-on: put a Go origin behind nginx `proxy_cache` (as the "edge") using Docker, and add `add_header X-Cache $upstream_cache_status`.
   - `curl -I` twice: expect `MISS`, then `HIT`.
   - Change the origin response: expect the stale body until the TTL runs out.
   - Add `proxy_cache_use_stale updating` and `proxy_cache_lock on`, then fire 100 concurrent requests on a cold key. Expect one origin hit in the origin log.
