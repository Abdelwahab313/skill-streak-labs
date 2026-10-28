# Hash Rings and Data Placement

_Field Note · Distributed Systems, Sharding · ~45 min_

## Mental model

Sharding needs a function from key to node. The naive `hash(key) mod N` spreads keys evenly, but changing N (adding or losing a node) remaps almost every key: a cache loses nearly its whole hit rate, and a datastore must move nearly all its data. Consistent hashing places both nodes and keys on the same ring (hash space). A key belongs to the first node clockwise from it, so adding or removing a node moves only the keys in that node's arc, about K/N of them. Virtual nodes (many ring points per physical node) smooth out the uneven arcs and let you weight nodes by capacity.

```
          0 / 2^32
       .-~~~~~-.         key k ──hash──> position; walk clockwise to the first node point
     N3·         ·N1
    ·    k2 •      ·      N1 owns (N3, N1]
   ·              • k1    N2 owns (N1, N2]
    ·    N2·       ·      add N4 between N1 and N2 → only keys in (N1, N4] move (from N2 to N4)
     ·           ·
       '-.___.-'          with 100-200 vnodes per node, arcs average out → per-node load ±~10%

mod N:   N=3 → 4: a key stays only if h mod 3 == h mod 4  → ~1/4 stay, ~3/4 move
ring:    N=3 → 4: ~1/4 of keys move (exactly the new node's share)
```

## Mechanics

**Why mod N fails.** For uniformly distributed hashes, a key keeps its node when going from N to N+1 only if `h mod N == h mod (N+1)`, which holds for about 1/(N+1) of keys. So about N/(N+1) of keys move: 75% for 3→4, 90% for 9→10.

**Ring construction.** Hash each node's identifier (or `node#i` for vnode i) to a 32- or 64-bit position; keep the sorted positions. Lookup: hash the key, binary-search for the first position ≥ the key hash, and wrap around. O(log V) for V virtual points.

**Virtual nodes.** With one point per node, arc sizes vary a lot (the expected max/min ratio grows with N), so load is uneven. With 100 vnodes per node the load spread drops to roughly 10% of the mean (measured in the lab below: 78% stddev at 1 vnode vs 9% at 100, 4 nodes, 1M keys), and keeps shrinking as vnodes grow. Production systems pick the count deliberately: Cassandra 4.0+ defaults to `num_tokens: 16` with its replica-aware token allocator (`allocate_tokens_for_local_replication_factor: 3`), down from 256 random tokens, because many tokens per node make repair slower and widen the set of nodes whose loss makes some range unavailable. Vnodes also let you weight nodes (a bigger box gets more points), and when a node leaves, its load is spread across many neighbours instead of dumped on one successor.

**Replication on a ring.** Store each key on its owner plus the next R−1 *distinct physical* nodes clockwise (skip vnodes of the same host, and ideally of the same rack or AZ). That's Dynamo's preference list.

**Alternatives.**
- *Fixed slots / hash slots:* pre-split the hash space into many slots (Redis Cluster uses 16,384: slot = CRC16(key) mod 16384), assign slots to nodes in a table, move whole slots when rebalancing. Simple, explicit, needs a slot map distributed to clients or proxies.
- *Rendezvous (highest random weight) hashing:* for each key, compute `score(key, node)` for every node and pick the max. Minimal movement, no ring structure, O(N) per lookup (fine for small N).
- *Jump consistent hash* (Lamping & Veach): O(ln N) arithmetic, no memory, perfect balance, but nodes can only be added or removed at the end (numbered buckets), so it's for sharded storage, not arbitrary cache membership.
- *Maglev hashing:* a lookup table of a prime size; fast lookups and minimal disruption; used in load balancers.

**Choosing the shard key.** Spread (high cardinality, no hot key), locality (queries and transactions touch one shard), and stability (keys never change; a change means moving the row). Hash sharding destroys range locality; add a range component inside the shard (compound keys) if you need ordered scans.

**Hot keys.** Consistent hashing balances *keys*, not *load*. A celebrity key still lands on one node. Mitigations: key splitting (`key#0..key#9` for writes, read and merge), a local in-process cache for hot reads, replicas serving reads, or bounded-load consistent hashing (cap each node at c × average load, spill to the next node).

**Rebalancing operations.** Adding a node means streaming the moved ranges from their old owners while serving traffic, throttled. Writes during the move are double-written or forwarded. Clients learn the new topology via a config service or a `MOVED`/redirect response (Redis Cluster's `MOVED`/`ASK`). Avoid adding many nodes at once in a cache; warm up gradually.

## Trade-offs

| Scheme | Keys moved on change | Balance | Lookup cost | Membership changes | Used by |
|---|---|---|---|---|---|
| mod N | ~N/(N+1) | Good | O(1) | Any (but reshuffles) | Small static setups |
| Ring, 1 point/node | ~1/N | Poor | O(log N) | Any | Early memcached clients |
| Ring + vnodes | ~1/N | Good | O(log V) | Any | Cassandra, Dynamo, ketama |
| Fixed hash slots | Moved slots only | Good (by assignment) | O(1) map | Explicit slot moves | Redis Cluster, Couchbase vBuckets |
| Rendezvous | ~1/N | Good | O(N) | Any | Small clusters, CDNs |
| Jump hash | ~1/N | Perfect | O(ln N) | Append/remove last only | Sharded storage |
| Bounded-load ring | ~1/N + spill | Load-capped | O(log V) | Any | Vimeo / HAProxy |

## Failure modes in production

- **Symptom:** after adding one cache node, DB load jumps 10x for an hour. **Cause:** mod-N hashing remapped about 90% of keys. **Fix:** a consistent-hashing client (ketama-compatible), and add nodes one at a time.
- **Symptom:** one node at 3x the load of others. **Cause:** few vnodes or one point per node, or a hot key. **Fix:** more vnodes; detect hot keys (sampling) and split or cache them locally.
- **Symptom:** two clients write the same key to different nodes. **Cause:** inconsistent ring views (different node lists, different hash function or vnode naming across client libraries). **Fix:** a single source of truth for membership; the same library and config everywhere; the server rejects wrong-owner requests.
- **Symptom:** replicas for a key all on the same physical host or AZ, so an AZ outage loses data. **Cause:** preference list built from vnodes without skipping the same host or AZ. **Fix:** rack- and AZ-aware replica placement.
- **Symptom:** rebalancing saturates the network and p99 explodes. **Cause:** unthrottled streaming of moved ranges. **Fix:** throttle; move during low traffic; move a few slots at a time.

## Worked interview answer

*Prompt: "We have a cache cluster of 10 nodes. How do you decide which node holds a key, and what happens when we add a node?"*

"The naive answer, hash mod 10, distributes evenly, but going to 11 nodes keeps a key in place only if its hash mod 10 equals mod 11, which is about 1 in 11. So about 90% of keys move. For a cache, that's a near-total miss storm on the database.

I'd use consistent hashing instead. Hash both nodes and keys onto a ring; a key belongs to the first node clockwise. Adding an 11th node only takes over the arcs just before its points, about one eleventh of the keys, and everything else stays put. With a single point per node the arcs are very uneven, so each physical node gets 100 to 200 virtual points, which brings the load spread from tens of percent down to around 10%, lets me weight bigger nodes, and spreads a failed node's keys across many survivors instead of one neighbour.

Two caveats I'd mention. First, consistent hashing balances keys, not traffic: a hot key still lands on one node, so I'd detect hot keys and either cache them in-process or split them, or use bounded-load consistent hashing. Second, every client must have the same membership view and the same hash function and vnode naming, otherwise clients disagree on owners; so membership comes from one config source.

For a datastore rather than a cache, I'd probably use fixed hash slots like Redis Cluster: many more slots than nodes, an explicit slot-to-node map, and rebalancing moves whole slots with throttling."

## Hands-on lab

```go
// ring.go — go run ring.go
package main

import (
	"crypto/sha256"
	"encoding/binary"
	"fmt"
	"math"
	"sort"
	"strconv"
)

// FNV-1a clusters badly on near-identical vnode names ("a#0", "a#1"); SHA-256 mixes well.
func h(s string) uint32 { d := sha256.Sum256([]byte(s)); return binary.BigEndian.Uint32(d[:4]) }

type ring struct {
	pts   []uint32
	owner map[uint32]string
}

func newRing(nodes []string, vnodes int) *ring {
	r := &ring{owner: map[uint32]string{}}
	for _, n := range nodes {
		for i := 0; i < vnodes; i++ {
			p := h(n + "#" + strconv.Itoa(i))
			r.pts = append(r.pts, p)
			r.owner[p] = n
		}
	}
	sort.Slice(r.pts, func(i, j int) bool { return r.pts[i] < r.pts[j] })
	return r
}

func (r *ring) get(k string) string {
	x := h(k)
	i := sort.Search(len(r.pts), func(i int) bool { return r.pts[i] >= x })
	if i == len(r.pts) {
		i = 0
	}
	return r.owner[r.pts[i]]
}

func main() {
	const K = 1_000_000
	n3 := []string{"a", "b", "c"}
	n4 := append(append([]string{}, n3...), "d")
	movedMod, movedRing := 0, 0
	r3, r4 := newRing(n3, 100), newRing(n4, 100)
	load := map[string]int{}
	for i := 0; i < K; i++ {
		k := "key" + strconv.Itoa(i)
		if h(k)%3 != h(k)%4 {
			movedMod++
		}
		if r3.get(k) != r4.get(k) {
			movedRing++
		}
		load[r4.get(k)]++
	}
	fmt.Printf("mod moved %.1f%%, ring moved %.1f%%\n", 100*float64(movedMod)/K, 100*float64(movedRing)/K)
	var mean, sd float64 = K / 4, 0
	for _, v := range load {
		sd += (float64(v) - mean) * (float64(v) - mean)
	}
	fmt.Printf("ring load stddev %.1f%% of mean: %v\n", 100*math.Sqrt(sd/4)/mean, load)
}
```

Measured output (go1.27.1, 2026-10-27): `mod moved 75.0%, ring moved 25.1%`, `ring load stddev 9.0% of mean`. Change both `newRing(..., 100)` calls to `1`: `ring moved 7.8%` (just the new node's one random arc) and `ring load stddev 78.3% of mean` (one node got 3% of keys, another 47%). Swap `h` back to FNV-1a (`hash/fnv`) and the 100-vnode run degrades to 36.5% moved and a 33% spread, because FNV doesn't scatter similar strings like `a#0`, `a#1`: hash quality matters.

## Further reading

- Karger et al., "Consistent Hashing and Random Trees" (STOC 1997).
- DeCandia et al., "Dynamo: Amazon's Highly Available Key-value Store" (SOSP 2007), sections 4.2-4.3.
- Lamping & Veach, "A Fast, Minimal Memory, Consistent Hash Algorithm" (jump hash, 2014).
- Mirrokni, Thorup, Zadimoghaddam, "Consistent Hashing with Bounded Loads" (2016).
- Redis docs, "Scale with Redis Cluster" (hash slots): https://redis.io/docs/latest/operate/oss_and_stack/management/scaling/
