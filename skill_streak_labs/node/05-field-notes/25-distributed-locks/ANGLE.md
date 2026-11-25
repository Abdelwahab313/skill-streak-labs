# One Worker at a Time: Distributed Locks: Node.js angle

Shared notes: [NOTES.md](NOTES.md)

## Notes on the shared text

- The renewal watchdog is a `setInterval`.
- etcd lock/election helpers: `concurrency.Mutex` / `Election` in the official Go client do this; the `etcd3` client has `client.lock(key)` and `client.election(name)`, built on the same lease mechanism.
- Further reading: the `etcd3` npm package README (lock and election helpers); the official Go client `concurrency` package (Mutex, Election): https://pkg.go.dev/go.etcd.io/etcd/client/v3/concurrency

## Hands-on lab

```bash
docker run -d --name lock-redis -p 6382:6379 redis:8   # 8.4+ also has DELEX
```

Start with the zero-dep simulation, `node lab/fencing.ts`. An in-memory store mimics `SET NX PX` with real expiry, an atomic acquire-and-number step (what the Lua script below does), the deliberately broken two-call acquire, and both release styles. Then repeat it against the container with ioredis (API checked via ctx7 docs, 2026-10-27):

```ts
import Redis from 'ioredis';

const redis = new Redis({ port: 6382 });

// SET NX PX and INCR in one script, so no other client can run between them.
// The {hash tag} keeps both keys in one slot on Redis Cluster.
const ACQUIRE = `if redis.call("SET", KEYS[1], ARGV[1], "NX", "PX", ARGV[2]) then
  return redis.call("INCR", KEYS[2])
end
return false`;

async function acquire(name: string, owner: string, ttlMs: number): Promise<number | null> {
  return (await redis.eval(ACQUIRE, 2, `{${name}}`, `{${name}}:fence`, owner, ttlMs)) as number | null;
}

const CAS_DEL = `if redis.call("GET", KEYS[1]) == ARGV[1] then return redis.call("DEL", KEYS[1]) else return 0 end`;
const release = (name: string, owner: string) => redis.eval(CAS_DEL, 1, `{${name}}`, owner);

class Storage {
  maxSeen = 0;
  readonly value: string[] = [];
  write(token: number, who: string, fenced: boolean): boolean {
    if (fenced && token < this.maxSeen) return false;
    if (token > this.maxSeen) this.maxSeen = token;
    this.value.push(who);
    return true;
  }
}
```

Scenario:
1. A acquires with a 1 s TTL, then sleeps 2 s (a simulated GC pause).
2. At 1.2 s, B acquires (the key expired) and writes.
3. At 2 s, A writes.

Runs:
- `fenced=false`: expect `value = [B, A]`. A wrote after losing the lease, so you have a corrupted result.
- `fenced=true`: expect A's write to return `false`, and `value = [B]`.

Token order: replace the script with two calls (`SET ... NX PX`, then `INCR`) and make A stall 1.2 s between them. B acquires at 1.1 s and gets token 1; A then gets token 2, and its stale write at 1.5 s is accepted after B's. With the script, A holds token 1 and is rejected.

Extra: release with a plain `DEL` from A after B acquired, then show C can acquire while B is still working. Then switch to the Lua compare-and-delete and show A's release returns 0.

Simulation output (Node 22.22.3, macOS, 2026-10-28):

```
fenced=false
  0.0s A acquired token=1
  1.2s B acquired token=2
  1.2s B writes with token=2 -> accepted
  2.0s A writes with token=1 -> accepted
  final value = [B, A]
fenced=true
  0.0s A acquired token=1
  1.2s B acquired token=2
  1.2s B writes with token=2 -> accepted
  2.0s A writes with token=1 -> REJECTED
  final value = [B]
token order when the holder pauses during acquire
  two-step SET then INCR (bug): B(token=1) accepted, A(token=2) accepted; final value = [B, A]
  atomic SET+INCR: B(token=2) accepted, A(token=1) REJECTED; final value = [B]
release after lease loss
  plain DEL: A's release returned 1; C acquires while B still works? true
  compare-and-delete: A's release returned 0; C acquires while B still works? false
```

Cleanup: `docker rm -f lock-redis`.

## Node.js angle

- Single-threaded does not mean lock-free: several Node processes or pods need a distributed lock, and inside one process every `await` between a read and a write is a point where another request can interleave.
- Event-loop stalls (a big `JSON.parse`, sync crypto, a long GC) are Node's version of the GC pause in the diagram. Measure them with `perf_hooks.monitorEventLoopDelay()`.
- A `setInterval` renewal watchdog cannot fire while the loop is blocked, so the lease can expire during the very stall it should survive. Only fencing at the resource protects against that.
- The `redlock` npm package implements Redlock, but its latest release is 5.0.0-beta.2 from June 2022 and it is unmaintained. It has the same caveats as in the notes: no fencing token, timing assumptions.

## How to test your understanding here

2. Hands-on: `node lab/fencing.ts` (zero-dep simulation), then the same against Redis in Docker with ioredis.
   - Worker A takes a lock with a 1 s TTL, then sleeps 2 s (a simulated GC pause). Worker B takes the lock. Both write to a shared "storage" map. Expect a corrupted result.
   - Add a fencing token, issued by one Lua script that runs `SET NX PX` and `INCR` together, and make storage reject stale tokens. Expect A's late write to be rejected.
   - Split the script into two calls and stall A between them: A now gets the higher token and its stale write is accepted.
