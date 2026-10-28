# One Worker at a Time: Distributed Locks

Full notes: [NOTES.md](NOTES.md)

_Field Note · Distributed Systems · ~40 min_

## What it covers
"Only one worker may run this at a time" sounds trivial until the workers are processes on different machines. Single-active-worker and leader election show up in every payments and fraud system.

## Core ideas to own
- A distributed lock is really a lease with a TTL. The holder can pause (GC, VM stall, network partition) past the TTL and still believe it holds the lock.
- Fencing tokens fix that: every acquisition returns a monotonically increasing token, and the protected resource rejects writes carrying a token older than the newest it has seen. The token must be issued atomically with the grant (one Lua script in Redis), and a Redis counter can repeat after failover, so correctness-grade tokens come from etcd, ZooKeeper or the database.
- Redis single-instance lock:
  - Acquire: `SET key <random-owner> NX PX <ttl>`.
  - Release with a Lua compare-and-delete (delete only if the value is still yours).
  - Async replication means a failover can lose the lock.
- Redlock (majority of N independent Redis nodes) still depends on timing assumptions. Kleppmann's critique: it's unsafe for correctness without fencing.
- Consensus-backed locks: etcd leases (the key's revision works as a fencing token) and ZooKeeper ephemeral sequential nodes.
- In a single-DB system, Postgres advisory locks or `SELECT ... FOR UPDATE` are often enough.
- Efficiency lock vs correctness lock:
  - Efficiency locks only avoid duplicate work; Redis is fine.
  - For correctness, prefer DB constraints, conditional writes or idempotency over locks.
- Leader election is a long-held lock with renewal. On losing the lease, the leader must stop work immediately.

## Classic traps interviewers probe
- `DEL` without an owner check releases someone else's lock.
- A TTL shorter than the job, with no renewal.
- No fencing: a paused ex-holder writes after its lease expired.
- `SET NX` then a separate `INCR` for the token: a stall between the two hands the stale holder the higher token.
- Holding a lock across slow remote calls.
- Treating Redlock as safe for money.

## How to test your understanding here
1. Self-quiz
   1. Why isn't a TTL lock alone enough for correctness?
   2. How does a fencing token work end to end?
   3. Why release with Lua instead of `DEL`?
   4. When would you use etcd or ZooKeeper over Redis?
   5. Name a way to avoid needing a lock at all.
   <details><summary>Answers</summary>

   1. A holder can pause past its TTL. Another process acquires the lock, and both act.
   2. The lock service hands out an increasing token as part of the grant itself. The client sends its token with every write, and storage rejects any token older than the highest it has seen. If grant and numbering are separate calls, a holder that stalls between them can end up with a higher token than its successor.
   3. The check-and-delete must be atomic. Otherwise you may delete a lock re-acquired by someone else after yours expired.
   4. When correctness matters: you get linearizable, consensus-backed leases, with revisions you can use as fencing tokens.
   5. A conditional update (`WHERE version = ?`), a unique constraint, an idempotency key, or partitioning work so each key has exactly one owner.
   </details>
2. Hands-on: `node lab/fencing.ts` (zero-dep simulation), then the same against Redis in Docker with ioredis.
   - Worker A takes a lock with a 1 s TTL, then sleeps 2 s (a simulated GC pause). Worker B takes the lock. Both write to a shared "storage" map. Expect a corrupted result.
   - Add a fencing token, issued by one Lua script that runs `SET NX PX` and `INCR` together, and make storage reject stale tokens. Expect A's late write to be rejected.
   - Split the script into two calls and stall A between them: A now gets the higher token and its stale write is accepted.

## Links to practice items
- Workbench: Job Queue That Survives Crashes
- Incident Drills: Workers That Outlive the Pool
- Field Notes: Scheduled Jobs Across Many Machines (35); Consensus with Raft (17)
