# The Consistency Spectrum and CAP

_Field Note · Fundamentals, Consensus · ~12 min_

## Mental model

CAP says: *during a network partition*, a replicated system must choose between consistency (every read sees the latest write, i.e. linearizability) and availability (every request to a non-failed node gets a non-error response). Partitions are not optional in real networks, so "CA" isn't a design you can pick; the real choice is what each operation does *when* a partition happens. And CAP's "C" is just one point on a spectrum of consistency models. Most of the useful engineering lives between linearizable and eventual: read-your-writes, monotonic reads, causal, bounded staleness. PACELC adds the everyday trade-off: **E**lse (no partition), you still choose between **L**atency and **C**onsistency.

```
                strongest                                                         weakest
  linearizable ─ sequential ─ causal ─ (read-your-writes, monotonic reads, …) ─ eventual
  (single-copy     (one global   (causally related       (session guarantees)    (converges
   illusion, real   order, not    ops seen in order)                              "eventually")
   time respected)  real time)

partition:   [n1 n2] ╳ [n3]
  CP choice: n3 refuses writes/reads (error, timeout)   — etcd, ZooKeeper, Spanner
  AP choice: n3 serves possibly-stale reads, accepts writes, reconciles later — Dynamo-style, DNS
```

## Mechanics

**Linearizability.** Every operation appears to take effect atomically at one instant between its call and its return, and all clients agree on that order consistent with real time. Once a write returns, every later read (from anywhere) sees it. Needed for leader election, locks, uniqueness constraints, and money balances at the decision point. Achieved via consensus (Raft/Paxos: majority quorums) or a single leader with careful reads (leader leases, or a read-index round to confirm leadership).

**Why "P" is not optional.** A partition includes any message delay long enough that nodes can't tell slow from dead: GC pauses, a switch failure, a misconfigured firewall. Your system will experience them, so you must define the behaviour.

**What CP looks like.** A minority-side node can't reach a quorum, so it rejects or times out requests. The majority side continues. Availability loss is *partial*: only clients stuck on the minority side are affected.

**What AP looks like.** Every node keeps serving. Writes on both sides can conflict, so you need a merge strategy: last-write-wins (by timestamp, which silently drops data and depends on clocks), version vectors to detect siblings plus an application merge, or CRDTs (data types that merge deterministically: counters, sets, registers).

**Quorums.** With N replicas, write to W and read from R. `R + W > N` makes the read and write sets overlap, so a read sees at least one copy of the latest acknowledged write. That's *not* linearizability by itself (sloppy quorums, concurrent writes, and read repair timing break it), but it's a strong practical guarantee. Typical: N=3, W=2, R=2. Cassandra exposes this per query as consistency levels ONE / QUORUM / ALL / LOCAL_QUORUM.

**Session guarantees (cheap and often enough).**
- *Read-your-writes:* after I write, I see my write.
- *Monotonic reads:* I never see older data after newer.
- *Monotonic writes:* my writes apply in order.
- *Writes-follow-reads:* if I reply to a post, the reply is ordered after it.
These can be implemented with session tokens (the last-seen version or LSN) and routing, without global coordination.

**Causal consistency.** Operations that are causally related are seen in the same order by everyone; concurrent ones may differ. It's the strongest model that stays available under partition. Implemented with dependency tracking (vector clocks, hybrid logical clocks).

**PACELC.** In normal operation, stronger consistency costs latency: a linearizable write across three regions pays a cross-region quorum round trip (tens to hundreds of milliseconds). DynamoDB: eventually consistent reads by default, strongly consistent reads optional (they cost twice the read capacity and aren't available on global secondary indexes). Across Regions, global tables default to multi-Region *eventual* consistency (last writer wins per item, RPO = replication delay); multi-Region *strong* consistency (MRSC) instead replicates each write synchronously to another Region before acknowledging it, needs exactly three Regions (three replicas, or two plus a witness), and pays cross-Region latency on every write and strong read. It gives RPO 0 but drops transactions, TTL and local secondary indexes, and concurrent writes to one item from two Regions fail with `ReplicatedWriteConflictException`. Spanner pays commit-wait time bounded by TrueTime uncertainty to give external consistency.

## Trade-offs

| Model | Guarantee | Availability under partition | Latency cost | Typical use |
|---|---|---|---|---|
| Linearizable | Single-copy, real-time order | Majority side only | Quorum RTT per op | Locks, leader election, uniqueness, balances |
| Sequential | One global order, not real time | Majority side only | Similar | Rarely chosen explicitly |
| Causal | Cause before effect everywhere | Available | Metadata overhead | Comments/replies, collaboration |
| Read-your-writes / monotonic | Per-session sanity | Available (with sticky routing) | Low | User-facing profiles, settings |
| Eventual | Converges if writes stop | Available | Lowest | Caches, DNS, counters, feeds |

## Failure modes in production

- **Symptom:** two users both "won" the last ticket. **Cause:** inventory check on an eventually consistent store (or at a quorum without conditional writes). **Fix:** a linearizable conditional write (compare-and-set, a DB row lock, or DynamoDB `ConditionExpression`).
- **Symptom:** edits disappear after a network blip between regions. **Cause:** active-active with last-write-wins; clock skew picked the older edit. **Fix:** version vectors and merges, CRDTs, or single-writer ownership per record.
- **Symptom:** a distributed lock held by two workers. **Cause:** a lock in an AP store, or a lock that outlived its lease while the holder paused (GC). **Fix:** a CP store (etcd/ZooKeeper) plus fencing tokens checked by the protected resource.
- **Symptom:** "the system is CP" yet reads return stale data. **Cause:** reads served by followers without a read-index or lease check. **Fix:** linearizable reads via the leader with a quorum check (etcd's default `--consistency=l` reads) or accept and document serializable/stale reads.
- **Symptom:** the whole service is down during a partition even though only a config lookup was involved. **Cause:** a CP dependency on the hot path for data that tolerates staleness. **Fix:** cache the config locally with a stale-if-error fallback; reserve CP for decisions that need it.

## Worked interview answer

*Prompt: "Explain CAP. Is your design CP or AP?"*

"CAP is about one situation: a network partition. During it, a replica that can't reach the others must either refuse to answer, which keeps consistency, or answer with what it has, which keeps availability. 'Consistency' there means linearizability: every read sees the latest acknowledged write. Partitions will happen in any real network, so 'CA' isn't a real option; the question is what each operation does when it occurs.

I don't pick one label for the whole system; I pick per operation. For a ticketing system, seat assignment must be linearizable: two people can't get the same seat. So that path uses a conditional write on a strongly consistent store, and a client cut off from the majority gets an error and retries. Browsing the event catalogue can be AP: if a replica is partitioned, it serves slightly stale availability counts, and that's fine.

I'd also mention PACELC: even without partitions, strong consistency costs latency, especially across regions where a quorum write pays a cross-region round trip. So for user-facing reads I often use something in between, like read-your-writes via session tokens, so a user always sees their own changes without paying for global linearizability.

And the details matter: a quorum with R plus W greater than N gives overlap, but not full linearizability; locks need fencing tokens; and last-write-wins across regions silently drops data, so active-active needs CRDTs or merge logic."

## Hands-on lab

`docker-compose.yml` for 3-node etcd (image `quay.io/coreos/etcd:v3.7.3`), each node with `--name eN`, `--initial-advertise-peer-urls http://eN:2380`, `--listen-peer-urls http://0.0.0.0:2380`, `--initial-cluster e1=http://e1:2380,e2=http://e2:2380,e3=http://e3:2380`, `--initial-cluster-state new`, `--listen-client-urls http://0.0.0.0:2379`, `--advertise-client-urls http://eN:2379`.

```bash
docker compose up -d
docker compose exec e1 etcdctl --endpoints=e1:2379,e2:2379,e3:2379 endpoint status -w table   # find leader
docker network disconnect <project>_default <project>-e3-1          # isolate e3
docker compose exec e3 etcdctl --endpoints=e3:2379 put k v          # expect: context deadline exceeded
docker compose exec e3 etcdctl --endpoints=e3:2379 get k            # linearizable read also fails
docker compose exec e3 etcdctl --endpoints=e3:2379 get k --consistency=s   # serializable read: may return stale data
docker compose exec e1 etcdctl --endpoints=e1:2379 put k v2         # majority side: OK
docker network connect <project>_default <project>-e3-1             # heal; e3 catches up
```

Expected: the isolated node rejects writes and linearizable reads (CP), still answers `--consistency=s` reads with possibly stale data, and catches up after healing. Contrast with a Redis primary plus replica: disconnect the replica and `GET` on it still returns the old value (it keeps serving: AP-ish behaviour, because `replica-serve-stale-data yes` is the shipped default; set it to `no` and a disconnected replica answers most commands with a `MASTERDOWN` error instead).

## Node.js angle

- A single Node process with in-memory state looks linearizable because one thread mutates it; that illusion ends at the second process. Treat any shared state as living in a store whose consistency you can name.
- Redis replicates asynchronously: a write acknowledged by the primary can vanish on failover. `WAIT` narrows the window but does not make it linearizable; don't build locks or balances on that assumption.
- Session consistency in practice: after a write, keep the commit LSN (`pg_current_wal_lsn()`) in the session or `AsyncLocalStorage`, and only read from a replica whose `pg_last_wal_replay_lsn()` has reached it.
- Under a partition the client sees timeouts, not errors; pair every remote write with an idempotency key so the retry the client will inevitably make is safe.

## Further reading

- Gilbert & Lynch, "Brewer's Conjecture and the Feasibility of Consistent, Available, Partition-Tolerant Web Services" (2002).
- Eric Brewer, "CAP Twelve Years Later: How the 'Rules' Have Changed" (IEEE Computer, 2012).
- Daniel Abadi, "Consistency Tradeoffs in Modern Distributed Database System Design" (PACELC, IEEE Computer 2012).
- Kleppmann, *DDIA*, chapter 9 "Consistency and Consensus".
- Jepsen.io consistency models map: https://jepsen.io/consistency
