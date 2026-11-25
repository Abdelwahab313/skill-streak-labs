# Cache Patterns and Their Trade-offs: Go angle

Shared notes: [NOTES.md](NOTES.md)

## Notes on the shared text

- "One in-flight fill per key per process" is `golang.org/x/sync/singleflight`.
- "Request coalescing" in the failure-modes fix: singleflight.
- In the worked answer, say "singleflight in each process".
- Further reading: `golang.org/x/sync/singleflight` package docs.

## Hands-on lab

```bash
docker run -d --name redis -p 6379:6379 redis:8
docker run -d --name cachepg -e POSTGRES_PASSWORD=x -p 5436:5432 postgres:18
```

Run it in a scratch module, since the labs module is stdlib only: `mkdir /tmp/stampede && cd /tmp/stampede && go mod init scratch && go get github.com/redis/go-redis/v9 github.com/jackc/pgx/v5 golang.org/x/sync/singleflight`.

```go
// stampede_test.go — go test -run Stampede -v
func loadProduct(ctx context.Context, rdb *redis.Client, db *pgxpool.Pool, id string, dbHits *atomic.Int64, sf *singleflight.Group, useSF bool) (string, error) {
	if v, err := rdb.Get(ctx, "p:"+id).Result(); err == nil {
		return v, nil
	}
	fill := func() (any, error) {
		dbHits.Add(1)
		var name string
		err := db.QueryRow(ctx, "SELECT pg_sleep(0.05), 'widget'").Scan(nil, &name)
		if err == nil {
			rdb.Set(ctx, "p:"+id, name, 5*time.Minute)
		}
		return name, err
	}
	if useSF {
		v, err, _ := sf.Do(id, fill)
		return v.(string), err
	}
	v, err := fill()
	return v.(string), err
}
```

Fire 500 goroutines at a cold key (`rdb.Del` first), then wait. Expected: `dbHits` ≈ 500 without singleflight, `1` with it (per process).

Stale-forever race: make the reader sleep 200 ms between the DB read and `SET`; in parallel, update the row and `DEL` the key. Expected: after both finish, the cache holds the *old* value until the TTL. Then switch to a versioned `SET` (only write if the stored version is lower, via a Lua script) and the stale write is rejected.

## How to test your understanding here

2. Hands-on: docker Redis + Postgres + small Go cache-aside service. (a) Expire a hot key and fire 500 concurrent requests: count DB queries (expect ~500); add `golang.org/x/sync/singleflight` (expect 1). (b) Inject a sleep between the reader's DB read and cache set and run a concurrent update: observe stale value persisting until TTL.
