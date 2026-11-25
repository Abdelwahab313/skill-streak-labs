# Redis Caching Under Pressure: Go angle

Shared notes: [NOTES.md](NOTES.md)

## Hands-on lab
```bash
docker run -d --name redislab -p 6379:6379 redis:8
docker run -d --name pglab -e POSTGRES_PASSWORD=pw -p 55433:5432 postgres:18
```

Go program (`github.com/redis/go-redis/v9`, `github.com/jackc/pgx/v5`, `golang.org/x/sync/singleflight`), in a scratch module (`go mod init cachelab`) since the labs module is stdlib only:

```go
var dbHits atomic.Int64
load := func(ctx context.Context, id string) (string, error) {
    dbHits.Add(1)
    time.Sleep(50 * time.Millisecond)            // simulate slow query
    var v string
    err := pg.QueryRow(ctx, "SELECT name FROM products WHERE id=$1", id).Scan(&v)
    return v, err
}
get := func(ctx context.Context, id string) string {
    if v, err := rdb.Get(ctx, "p:"+id).Result(); err == nil { return v }
    v, _, _ := sf.Do(id, func() (any, error) {            // remove sf.Do for the "without" run
        v, err := load(ctx, id); rdb.Set(ctx, "p:"+id, v, 30*time.Second); return v, err })
    return v.(string)
}
// fire 200 goroutines at get(ctx,"1") after DEL p:1
```

Expected: without singleflight `dbHits` ≈ 200; with it, 1 (per process).

Stale-set race: goroutine R reads DB (old), sleeps 100 ms, then `SET`; goroutine W updates DB then `DEL` during R's sleep. After both finish, `GET p:1` returns the old value and stays stale until TTL. Then add a version column and a Lua script that only sets if the cached version is lower — stale value no longer persists.

Hot key: `redis-cli --hotkeys` requires an LFU policy: `CONFIG SET maxmemory-policy allkeys-lfu` first.

## Notes on the shared text

- Shared text says "(one in-flight fill per key, the singleflight pattern)"; the Go term is `singleflight` (`golang.org/x/sync/singleflight`).
- Shared text says "request coalescing,"; the Go term is `singleflight` (`golang.org/x/sync/singleflight`).
- Shared text says "coalesce in-flight fills per instance"; the Go term is `singleflight` (`golang.org/x/sync/singleflight`).

## Further reading

- `golang.org/x/sync/singleflight` package docs: https://pkg.go.dev/golang.org/x/sync/singleflight

## How to test your understanding here

2. Hands-on: Redis plus Postgres in Docker. In Go:
   - 200 goroutines request the same expired key at once. Count DB queries: about 200 without `golang.org/x/sync/singleflight`, 1 with it.
   - Recreate the stale-write race by adding a sleep between the reader's DB read and its `SET`. Show the stale value persisting.
