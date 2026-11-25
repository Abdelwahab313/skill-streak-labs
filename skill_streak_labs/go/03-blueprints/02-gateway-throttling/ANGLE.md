# Gateway Throttling Service: Go angle

Shared notes: [README.md](README.md)

## How to test the design here

- Go prototype: `limiter` package with a `TokenBucket` against Redis via a Lua script (a local Docker Redis; the module itself is stdlib-only, so build the prototype in a scratch module with `go mod init scratch && go get github.com/redis/go-redis/v9`).
  - `TestConcurrentGatewaysNeverExceedLimit`: 20 goroutines (simulated gateways) × 1000 requests on one key with a limit of 100/window; assert allowed ≤ 100 (+ documented slack for the leasing variant). Run with `-race`.
  - `TestWindowBoundaryBurst`: a fixed window allows 2× at the boundary (demonstrates the flaw); the token bucket stays within limit + burst capacity, and the sliding-window counter stays within limit + its documented approximation slack.
  - `TestRefillUsesServerClock`: inject a skewed gateway clock; the result must not change.
  - `TestRedisDownFailsOpen`: stop Redis; keyed requests are allowed and the fallback metric increments, while per-IP limits still reject a flood.
