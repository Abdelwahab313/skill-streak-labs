# One Worker at a Time: Distributed Locks
_Field Note · Distributed Systems · ~40 min_

## Mental model

On one machine a mutex is safe because the OS knows when its holder dies. Across machines nobody knows whether the holder is dead, paused or just slow, so every distributed lock is really a **lease**: "you own this until time T, unless you renew". Leases are always correct about *who may acquire next*. They can never stop a holder that is paused (GC, VM migration, partition) from waking up after T and still acting as if it owns the lock.

The only real protection is at the resource being protected. It must reject work from a stale owner, which is what **fencing tokens** do. That splits the topic into two kinds of lock:
- **Efficiency locks**: avoid doing work twice. Occasional overlap is acceptable.
- **Correctness locks**: overlap corrupts data. These need fencing, or better, no lock at all.

```
 time ──────────────────────────────────────────────────────────────▶
 Client A: acquire(token=33) ─── GC pause ─────────────────── write(token=33) ✗ rejected
 Lock svc:          lease 33 ........ expires │ grant 34 to B
 Client B:                                    acquire(token=34) ─ write(token=34) ✓
 Storage:  highest_seen = 34 after B's write → rejects 33
```

## Mechanics

1. **Single Redis instance lock.**
   - Acquire: `SET lock:job42 <random-uuid> NX PX 30000`. Atomic create-if-absent with expiry; the random value identifies the owner.
   - Release: compare the value and delete it in one atomic step with a Lua script:
     ```lua
     if redis.call("GET", KEYS[1]) == ARGV[1] then return redis.call("DEL", KEYS[1]) else return 0 end
     ```
     A plain `DEL` after your lease expired deletes the next owner's lock. Redis 8.4+ has this built in as `DELEX key IFEQ <value>`. The same docs page warns that Redis TTLs use the wall clock, not a monotonic clock, so a clock jump can expire a lock early (verified: redis.io distributed-locks docs, 2026-10-27).
   - Renew: the same compare-then-`PEXPIRE` pattern, run by a watchdog (`setInterval` in Node) at roughly TTL/3. If renewal fails, the holder must stop work.
2. **Redis failure modes.**
   - Replication to replicas is asynchronous. The primary grants the lock and crashes before replicating; the promoted replica has no lock, so a second client acquires it.
   - Clock jumps on the Redis host can expire keys early.
   - Client pauses longer than the TTL, as in the diagram.
3. **Redlock.**
   - Acquire the same key on a majority of N (typically 5) independent masters within a time bound; the lease is valid for TTL minus elapsed time.
   - It removes the single-master failover problem, but its safety still assumes bounded clock drift and bounded pauses, and it provides no fencing token.
   - Kleppmann's 2016 critique, "How to do distributed locking", argues that for correctness it's neither necessary nor sufficient; antirez replied that it's fine under its stated assumptions.
   - Interview position: fine for efficiency, not for money.
4. **Consensus-backed locks.**
   - **etcd**: create a lease with a TTL, put the key with that lease using a transaction conditioned on `CreateRevision == 0`, and keep the lease alive. The key's create revision is monotonically increasing cluster-wide, so it can serve as the fencing token. `concurrency.Mutex` / `Election` in the official Go client do this; the Node `etcd3` client has `client.lock(key)` and `client.election(name)` helpers built on the same lease mechanism.
   - **ZooKeeper**: ephemeral sequential znodes under `/locks/x`. The lowest sequence number holds the lock, and each waiter watches only its predecessor (no herd). The session timeout plays the role of the lease. The zxid or sequence number can be used for fencing.
   - Both are linearizable, because writes go through Raft or ZAB quorum.
5. **Fencing end to end.**
   - The lock service returns a token that increases with every grant, issued in the same atomic step as the grant. If acquiring and numbering are two calls (`SET NX PX`, then `INCR`), a holder that stalls between them can expire, let the next holder take the lock and a lower token, then get the higher token itself: the stale holder wins every fenced write. In Redis, run both in one Lua script; etcd and ZooKeeper give you the number as part of the grant.
   - A Redis counter is not durable across failover: replication is asynchronous, so a promoted replica can hand out a token it already issued. Redis fencing tokens are an efficiency aid; correctness needs etcd's revision, a ZooKeeper sequence number or a database sequence/version column.
   - The client attaches it to every write.
   - Storage keeps `max_token_seen` per resource and rejects lower tokens atomically, e.g. `UPDATE resource SET ..., fence = $t WHERE id = $id AND fence < $t`.
   - If the storage can't check tokens (a third-party API), fencing isn't possible. Prefer idempotency keys there.
6. **Database-native options.**
   - Postgres advisory locks: `pg_advisory_lock(key)` at session level, `pg_try_advisory_xact_lock(key)` at transaction level. Released automatically when the connection or transaction ends, so a crashed holder frees it, though a pooled connection can hold a session lock longer than you expect.
   - `SELECT ... FOR UPDATE` on a row.
   - `FOR UPDATE SKIP LOCKED` for job claiming.
   - Lease rows: `UPDATE leases SET owner=$me, expires_at=now()+'30s', version=version+1 WHERE name=$n AND (expires_at < now() OR owner=$me) RETURNING version`. Here `version` is the fencing token.
7. **Avoiding the lock entirely.**
   - Conditional writes (`WHERE version = ?`, DynamoDB condition expressions).
   - Unique constraints (insert `job_run(job_id, date)` and let the duplicate fail).
   - Idempotency keys.
   - Partitioned ownership: one consumer per Kafka partition means each key has exactly one writer.
8. **Leader election** is a lock held indefinitely with renewal. The leader must:
   - check that its lease is still valid before each side-effecting action, or carry its term/fence on every write;
   - stop work immediately when renewal fails;
   - never assume leadership just because no error was returned.
9. **Choosing a TTL.** Too short and normal latency or GC causes false expiry and overlap. Too long and a crashed holder blocks progress for the whole TTL. Typical: 10–30 s with renewal at TTL/3, and work split into chunks that check the lease between them.

## Trade-offs

| Mechanism | Safety under pause/failover | Fencing token | Latency | Ops cost | Use for |
|---|---|---|---|---|---|
| Redis `SET NX PX` (single) | Weak (async failover, pauses) | Only via a Lua script that does SET + INCR atomically; can repeat after failover | ~1 RTT | Low | Efficiency: dedupe cron runs, cache rebuild |
| Redlock (5 masters) | Better vs failover; still timing-dependent | No | Multiple RTTs | Medium | Efficiency where failover overlap matters |
| etcd lease + txn | Strong (linearizable) | Yes (revision) | Quorum write | Medium-high | Leader election, correctness locks |
| ZooKeeper ephemeral seq | Strong | Yes (zxid / seq) | Quorum write | High (JVM, ZK ops) | Existing ZK shops, Kafka-era infra |
| Postgres advisory / lease row | Strong within one DB | Yes (version column) | 1 DB RTT | None extra | Single-DB systems, job schedulers |
| No lock (conditional write / unique key) | Strong | Built in | 1 write | None | Most "only once" correctness problems |

## Failure modes in production

- **Two workers processed the same payout batch** → TTL shorter than the job and no renewal; GC pause during a slow PSP call → renewal watchdog, chunked work with lease checks, fencing on the payout rows, idempotency key on the PSP call.
- **A worker released someone else's lock** → plain `DEL` after its own lease had expired → Lua compare-and-delete.
- **Lock lost after a Redis failover; duplicate cron run** → async replication → accept it for efficiency locks; use etcd or a DB lease for correctness.
- **Everything stalls for 30 s after a crash** → crashed holder's lease must expire → shorter TTL with renewal; session-scoped locks (ZK, advisory) release on disconnect.
- **Thundering herd on lock release** → all waiters poll or watch the same key → ZK predecessor-watch pattern, backoff with jitter, or a queue instead of a lock.
- **Deadlock across two locks** → workers take locks in different orders → global lock ordering, or a timeout on acquire.

## Worked interview answer

*"We run the nightly settlement job on 5 instances. How do we make sure it runs exactly once?"*

"First I'd separate 'only one runs at a time' from 'the effect happens once'. The second is what matters for money, and locks alone can't guarantee it.

For the effect: settlement writes ledger entries and calls the bank. I'd make the run itself a row, `settlement_run(date) UNIQUE`, inserted in a transaction at the start. A second instance's insert fails, and it exits. Each payout carries an idempotency key `settlement:date:account` that the bank API and our ledger both dedupe on. Even if two instances overlapped, there'd be no double payout.

For coordination, to avoid wasted work and noisy failures, I'd use a lease. Since we already have Postgres, that's a lease row with a version column, or `pg_try_advisory_xact_lock`. If we have etcd for other reasons, an etcd lease with its revision as a fencing token.

The holder renews at a third of the TTL and stops the moment renewal fails. Its writes include the lease version, so a paused ex-holder that wakes up late is rejected by `WHERE fence < $token`.

I wouldn't use Redis or Redlock for this: async failover and process pauses can give two holders, and there's no fencing. It's fine for something like deduplicating cache warm-ups, though."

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

## Further reading

- Martin Kleppmann, "How to do distributed locking" (2016 blog post), and antirez, "Is Redlock safe?" (reply)
- Redis docs, distributed locks pattern: https://redis.io/docs/latest/develop/clients/patterns/distributed-locks/
- etcd docs, Go client `concurrency` package (Mutex, Election): https://pkg.go.dev/go.etcd.io/etcd/client/v3/concurrency
- Apache ZooKeeper recipes (locks, leader election): https://zookeeper.apache.org/doc/current/recipes.html
- Burrows, "The Chubby lock service for loosely-coupled distributed systems" (OSDI 2006), which introduced sequencers (fencing)
