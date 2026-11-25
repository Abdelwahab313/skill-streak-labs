# One Worker at a Time: Distributed Locks: Go angle

Shared notes: [NOTES.md](NOTES.md)

## Notes on the shared text

- The renewal watchdog is a goroutine with a `time.Ticker`.
- etcd lock/election helpers: `concurrency.Mutex` / `Election` in the official Go client.
- Further reading: Go client `concurrency` package (Mutex, Election): https://pkg.go.dev/go.etcd.io/etcd/client/v3/concurrency

## Hands-on lab

```bash
docker run -d --name lock-redis -p 6382:6379 redis:8   # 8.4+ also has DELEX
```

Go program (`github.com/redis/go-redis/v9`). The labs module is stdlib only, so run this in a scratch module (`go mod init lockdemo && go get github.com/redis/go-redis/v9`):

```go
// SET NX PX and INCR in one script, so no other client can run between them.
// The {hash tag} keeps both keys in one slot on Redis Cluster.
var acquireScript = redis.NewScript(`
if redis.call("SET", KEYS[1], ARGV[1], "NX", "PX", ARGV[2]) then
  return redis.call("INCR", KEYS[2])
end
return false`)

// acquire returns the fencing token and true, or 0 and false if the lock is held.
func acquire(ctx context.Context, rdb *redis.Client, name, owner string, ttl time.Duration) (int64, bool, error) {
	tok, err := acquireScript.Run(ctx, rdb, []string{"{" + name + "}", "{" + name + "}:fence"}, owner, ttl.Milliseconds()).Int64()
	if err == redis.Nil {
		return 0, false, nil
	}
	if err != nil {
		return 0, false, err
	}
	return tok, true, nil
}

type Storage struct {
	mu      sync.Mutex
	maxSeen int64
	value   []string
}

func (s *Storage) Write(token int64, who string, fenced bool) bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	if fenced && token < s.maxSeen {
		return false
	}
	if token > s.maxSeen {
		s.maxSeen = token
	}
	s.value = append(s.value, who)
	return true
}
```

Scenario:
1. A acquires with a 1 s TTL, then sleeps 2 s (a simulated GC pause).
2. At 1.2 s, B acquires (the key expired) and writes.
3. At 2 s, A writes.

Runs:
- `fenced=false`: expect `value = [B, A]`. A wrote after losing the lease, so you have a corrupted result.
- `fenced=true`: expect A's write to return `false`, and `value = [B]`.

Token order: replace the script with two calls (`SetNX`, then `Incr`) and make A sleep 1.2 s between them. B acquires at 1.1 s and gets token 1; A then gets token 2, and its stale write at 1.5 s is accepted after B's (`value = [B, A]` even with `fenced=true`). With the script, A holds token 1 and is rejected.

Extra: release with a plain `DEL` from A after B acquired, then show C can acquire while B is still working. Then switch to the Lua compare-and-delete and show A's release returns 0.

Cleanup: `docker rm -f lock-redis`.

## How to test your understanding here

2. Hands-on: Redis in Docker and Go.
   - Worker A takes a lock with a 1 s TTL, then sleeps 2 s (a simulated GC pause). Worker B takes the lock. Both write to a shared "storage" map. Expect a corrupted result.
   - Add a fencing token, issued by one Lua script that runs `SET NX PX` and `INCR` together, and make storage reject stale tokens. Expect A's late write to be rejected.
   - Split the script into two calls and stall A between them: A now gets the higher token and its stale write is accepted.
