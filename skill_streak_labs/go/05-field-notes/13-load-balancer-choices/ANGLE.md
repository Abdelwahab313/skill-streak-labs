# Choosing and Tuning Load Balancers: Go angle

Shared notes: [NOTES.md](NOTES.md)

## Hands-on lab

`docker-compose.yml`: three copies of a tiny Go backend (`SLOW_MS` env: 0, 0, 500) plus NGINX.

```nginx
# nginx.conf
events {}
http {
  upstream app {
    # round robin first; then uncomment least_conn and reload
    # least_conn;
    server b1:8080; server b2:8080; server b3:8080;
  }
  server { listen 80; location / { proxy_pass http://app; } }
}
```

```go
// backend: sleeps SLOW_MS then replies with its hostname
func main() {
	ms, _ := strconv.Atoi(os.Getenv("SLOW_MS"))
	h, _ := os.Hostname()
	http.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		time.Sleep(time.Duration(ms) * time.Millisecond)
		fmt.Fprintln(w, h)
	})
	http.ListenAndServe(":8080", nil)
}
```

```bash
docker compose up -d
hey -z 30s -c 30 http://localhost:8081/      # round robin: p99 ≈ 500ms+, roughly 1/3 of requests slow
# enable least_conn; docker compose exec nginx nginx -s reload
hey -z 30s -c 30 http://localhost:8081/      # least_conn: fraction of slow requests drops sharply; p90 falls
```

Expected: with round robin about a third of requests take 500 ms or more. With `least_conn` the slow backend holds its few in-flight requests and receives far fewer, so the latency histogram's slow bucket shrinks (p99 can still show 500 ms because the slow backend still gets *some* traffic). Then add a `/health` that queries a Postgres container, configure active checks (HAProxy `option httpchk`), and stop Postgres: every backend goes down together.

## How to test your understanding here

2. Hands-on: docker compose nginx (or HAProxy) in front of 3 Go backends where one sleeps 500ms per request. Load with `hey`. Compare `round_robin` vs `least_conn`. Expected: p99 much lower with least_conn. Then make /health query a Postgres you stop: all backends go unhealthy at once.
