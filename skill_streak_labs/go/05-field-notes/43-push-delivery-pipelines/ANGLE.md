# Push Delivery Pipelines: Go angle

Shared notes: [NOTES.md](NOTES.md)

## Hands-on lab
Go, `net/http/httptest` fake provider:

```go
srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
    time.Sleep(200 * time.Millisecond)
    tok := r.URL.Query().Get("token")
    switch {
    case hash(tok)%50 == 0: w.WriteHeader(410)               // ~2% dead tokens; hash = fnv.New32a over tok
    case rand.Float64() < 0.05: w.Header().Set("Retry-After", "1"); w.WriteHeader(429)
    default: w.WriteHeader(200)
    }
}))
```

Worker: `sem := make(chan struct{}, 50)`, retry 429 with backoff `min(2^n*100ms, 5s) ± jitter` up to 5 attempts; on 410 delete token from a `sync.Map`.

Experiment:
1. Enqueue 100k bulk notifications, then after 2 s enqueue 100 OTPs into the **same** channel. Record OTP enqueue→200 latency p99. Expect: very large — the OTPs wait behind the remaining bulk work (100k × 200 ms / 50 workers ≈ 400 s of queue).
2. Separate lane: OTP channel with its own 10-worker semaphore. Expect OTP p99 close to provider latency (~200–400 ms). That holds only because this fake rejects at random instead of enforcing a quota. A real provider's quota is shared by both lanes, so a blast still pushes OTPs into 429s and backoff: reserve quota or use a separate credential for transactional traffic.
3. Count tokens deleted: ≈ 2% of distinct tokens; re-run the bulk send and see the 410 count drop to ~0.
4. Make the fake load-sensitive before testing backoff: replace the random 429 with a token bucket (600 tokens/s; empty bucket → 429 with `Retry-After: 1`). With random 429s, immediate retry costs nothing, because the fake doesn't react to load. Against the bucket, remove backoff: the 429 count multiplies, and with a 5-attempt cap, notifications are dropped after exhausting attempts, so "faster" means "lost". Count the drops.

## Classic traps interviewers probe

- Unbounded goroutines per audience member.

## How to test your understanding here

2. Hands-on: a Go fake provider (`httptest`) that returns `429` 5% of the time, `410` for 2% of tokens, and 200 ms latency.
   - Build a delivery worker with a semaphore of 50, backoff and token pruning. Send 100k bulk notifications plus 100 OTPs.
   - Measure OTP p99 latency with one shared queue vs a separate lane. Expect minutes shared (≈400 s of queued bulk work), versus about provider latency when separate. That gap shrinks against a real, shared provider quota; reserve quota for transactional traffic.
