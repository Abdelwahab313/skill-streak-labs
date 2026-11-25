# Push Delivery Pipelines: Node.js angle

Shared notes: [NOTES.md](NOTES.md)

## Node.js angle
- The classic Node failure is `await Promise.all(audience.map(send))`: 1M in-flight promises, sockets and buffers at once. Bound concurrency with a fixed pool of async loops (as in the lab) or `p-limit` (ESM-only, 7.3.3: `const limit = pLimit(50); await Promise.all(audience.map((d) => limit(() => send(d))))`). Note that `p-limit` still allocates one promise per item up front; for 1M devices, stream batches into the pool instead.
- APNs requires HTTP/2. Node 22's built-in `fetch` uses the bundled undici 6.24.1, whose `allowH2` defaults to `false`, so it speaks HTTP/1.1 and cannot reach APNs. Use `node:http2` sessions (or a maintained APNs client) and reuse a small number of long-lived connections, each multiplexing many streams (undici's `maxConcurrentStreams` default is 100; APNs advertises its own limit in SETTINGS), instead of a new TLS handshake per push.
- `fetch` (undici) keeps a per-origin connection pool. For HTTP/1.1 providers (email, SMS, webhooks), set an explicit dispatcher: `fetch(url, { dispatcher: new Agent({ connections: 64, keepAliveTimeout: 30_000 }) })` from the `undici` package. `connections` defaults to unlimited, which turns a fan-out spike into thousands of sockets; `pipelining` defaults to 1, and raising it only helps servers that handle pipelined requests well (undici v6 docs, 2026-10-28). For FCM, `allowH2: true` lets one HTTP/2 session multiplex requests.
- Respect `Retry-After` from 429/503 instead of your own schedule; the lab's fixed backoff ignores it, which is a deliberate simplification.
- Keep fan-out out of the request path: the API writes one "campaign" row/event; workers expand it into per-device jobs with idempotency keys so a worker crash re-sends at most a small window.

## Hands-on lab
Node, zero deps: `node lab/push-fanout.ts`. A `node:http` fake provider with 50 ms latency, ~2% dead tokens (410) and a token-bucket rate limit of 600 req/s (429 + `Retry-After`); senders use global `fetch`. Scaled down (4,000 bulk instead of 100k) so it finishes in ~20 s:

```ts
// fake provider
if (bucket < 1) return res.writeHead(429, { 'Retry-After': '1' }).end();
bucket--;
setTimeout(() => res.writeHead(hash(token) % 50 === 0 ? 410 : 200).end(), 50);

// worker lane: N async loops pulling from one array = a semaphore of N
Array.from({ length: 50 }, async () => { while (...) await deliver(queue.shift()) });
// deliver: up to 5 attempts; 429 -> sleep(min(2^n * 100 ms, 2 s) ± 50% jitter); 410 -> prune token
```

Experiment: enqueue 4,000 bulk sends, then after 0.5 s enqueue 100 OTPs; measure OTP enqueue→done p99. Output on Node v22.22.3, 2026-10-27 (randomized jitter, so numbers move a little between runs):

```
shared queue, backoff    : total 7.5 s, OTP p99 5528 ms, 429s 384, gave up after 5 attempts 6, tokens pruned (410) 83
separate OTP lane, backoff: total 6.8 s, OTP p99 522 ms, 429s 381, gave up after 5 attempts 8, tokens pruned (410) 83
separate OTP lane, no backoff: total 1.8 s, OTP p99 518 ms, 429s 13138, gave up after 5 attempts 2522, tokens pruned (410) 31
```

1. Shared queue: the OTPs wait behind the remaining bulk work — p99 ≈ 5.5 s here, and it scales with backlog (100k bulk at 200 ms over 50 workers would be ~400 s).
2. Separate lane (own 10 workers): OTP p99 ≈ 0.5 s. Not 50 ms, because the provider quota is shared: OTPs still eat 429s and backoff. Real fix: reserve quota or a separate provider credential for transactional traffic.
3. Tokens pruned: 83 of 4,100 ≈ 2%. Persist the deletions and the next bulk send sees ~0 410s.
4. No backoff "finishes" 4× faster only because it hammers the provider (13k 429s) and gives up: 2,522 notifications were never delivered, and most dead tokens were never even learned.

## Classic traps interviewers probe

- Unbounded concurrency per audience member (`Promise.all(audience.map(send))`).

## How to test your understanding here

2. Hands-on: `node lab/push-fanout.ts` — a `node:http` fake provider with a 600 req/s token-bucket limit (`429`), `410` for 2% of tokens, and 50 ms latency.
   - Delivery workers: 50 async loops (the semaphore), backoff with jitter, token pruning. Send 4,000 bulk notifications plus 100 OTPs.
   - Measure OTP p99 latency with one shared queue vs a separate lane (lab: ~5.5 s vs ~0.5 s), and count what no-backoff silently drops.
