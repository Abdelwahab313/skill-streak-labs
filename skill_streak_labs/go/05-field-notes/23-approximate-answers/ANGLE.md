# Approximate Answers: Bloom, HLL, Count-Min: Go angle

Shared notes: [NOTES.md](NOTES.md)

## Hands-on lab

1. Bloom FP rate vs fill (Go):

```bash
mkdir -p /tmp/bloomlab && cd /tmp/bloomlab && go mod init bloomlab && go get github.com/bits-and-blooms/bloom/v3
```

```go
package main

import (
	"fmt"
	"strconv"

	"github.com/bits-and-blooms/bloom/v3"
)

func fpRate(f *bloom.BloomFilter) float64 {
	fp := 0
	for i := 0; i < 1_000_000; i++ {
		if f.TestString("absent-" + strconv.Itoa(i)) {
			fp++
		}
	}
	return float64(fp) / 1_000_000
}

func main() {
	f := bloom.NewWithEstimates(1_000_000, 0.01)
	fmt.Println("m bits:", f.Cap(), "k:", f.K())
	for i := 0; i < 3_000_000; i++ {
		f.AddString("key-" + strconv.Itoa(i))
		if i+1 == 1_000_000 || i+1 == 2_000_000 || i+1 == 3_000_000 {
			fmt.Printf("n=%d fp=%.4f\n", i+1, fpRate(f))
		}
	}
}
```

Expected (verified by running this program 2026-10-27, Go 1.27.1, bloom/v3): `m bits: 9585059 k: 7`, then FP 0.0101 at 1M, 0.1576 at 2M and 0.4360 at 3M.

2. HyperLogLog in Redis:

```bash
docker run -d --name hll-redis -p 6381:6379 redis:8   # Bloom, Cuckoo, Count-min, Top-K and t-digest are built in since Redis 8
```

Go program: `PFADD uv` 10,000,000 random 16-byte ids in batches of 1,000 via a pipeline, keeping an exact count in a Go `map[string]struct{}`. Then:

```
PFCOUNT uv
MEMORY USAGE uv
```

Expected: the error is around 1% or less, and memory is ≤ ~12 KB versus hundreds of MB for the Go map. Check the map size with `runtime.ReadMemStats`.

3. Count-min heavy hitters: implement a 4 × 2048 sketch. Feed 1M Zipf-distributed keys (`rand.NewZipf`) and compare the top-10 estimates with exact counts. Expected: the top keys are found and estimates are ≥ the true counts.

## How to test your understanding here

2. Hands-on: Go program using `github.com/bits-and-blooms/bloom/v3`: insert 1M keys sized for 1% FP, query 1M absent keys, measure FP rate (expect ~1%). Then insert 3M into the same filter and re-measure (expect much higher). Docker Redis: `PFADD` 10M random ids, compare `PFCOUNT` with the exact count and check memory with `MEMORY USAGE`.
