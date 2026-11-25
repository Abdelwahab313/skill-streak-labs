# Hash Rings and Data Placement: Go angle

Shared notes: [NOTES.md](NOTES.md)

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

## Classic traps interviewers probe

- Non-stable hash (Go map iteration order, language-specific `hashCode`).

## How to test your understanding here

2. Hands-on: the Go program in NOTES.md hashes 1M keys with SHA-256 onto 3 nodes via modulo and via a ring with 100 vnodes each, then adds a 4th node. Measured: modulo moves 75.0% of keys, ring 25.1%; load spread 9.0% of the mean with 100 vnodes vs 78.3% with 1 point per node. Swapping in FNV-1a degrades the ring to 36.5% moved, because FNV clusters near-identical vnode names.
