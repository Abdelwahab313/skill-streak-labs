# Order Books and Matching: Node.js angle

Shared notes: [NOTES.md](NOTES.md)

## Node.js angle
- A matching engine is a single-threaded, deterministic state machine — Node's event loop fits the shape (LMAX-style single writer), but GC pauses and JIT deopts set the latency floor; keep the hot loop monomorphic and allocation-light (reuse objects, preallocated arrays).
- Never use floats for prices or quantities: `0.1 + 0.2 !== 0.3`. Use integer ticks/lots as `number` (exact below 2^53) or `BigInt` for notional values that can exceed that.
- Keep matching synchronous: no `await` inside the match loop, or other inputs interleave and sequencing becomes I/O-dependent. Persist the input log first, then apply in order.
- `Array.prototype.splice` on a level is O(n); a cancel-heavy book wants an intrusive linked list per level plus a `Map` from id to node.
- Market data fan-out (WebSockets) belongs on other processes/threads; the engine publishes sequenced events and never blocks on slow subscribers.

## Hands-on lab
TypeScript, zero deps, seeded LCG instead of `Math.random`: `node lab/orderbook.ts [--bug=incoming-price|lifo]`.

```ts
type Order = { id: number; side: Side; price: number; qty: number; /* submitted, filled, cancelled */ }; // integer ticks/lots
class Book {
  bids: Order[][]; asks: Order[][];   // price ladder: one FIFO array per tick in [9900, 10100]
  byId: Map<number, Order>;
  apply(input: Input): number | undefined   // limit, market, cancel
}
```

A price ladder (array indexed by tick) replaces the B-tree because the price band is small and bounded; for wide bands use a sorted structure or a heap of active levels.

Property run, 100k random ops (70% limit, 10% market, 20% cancel of a random live id), checked:
- after every op: `bestBid < bestAsk` (or a side empty);
- quantity conservation, per order: `submitted == filled + resting + cancelled`;
- every trade price equals the resting order's limit price;
- every match takes the oldest order at the level (time priority), and levels stay in arrival order;
- determinism: run the same seed twice, the SHA-256 of the serialized trade list is identical.

Output on Node v22.22.3, 2026-10-27:

```
bug=none ops=100000 trades=69908 resting=6618 time=63 ms
deterministic replay (same seed -> same trade hash): true (b31363716c9f41f6)
violations: none
bug=incoming-price ops=100000 trades=69908 resting=6618 time=53 ms
deterministic replay (same seed -> same trade hash): true (c9cfae04f8ed40ae)
violations: trade price != resting price
bug=lifo ops=100000 trades=69911 resting=6585 time=55 ms
deterministic replay (same seed -> same trade hash): true (9bb583c4cfef5694)
violations: maker was not the oldest order at its level (time priority)
```

Each planted bug is caught by exactly the invariant it breaks. The Go version's "map iteration order" determinism bug has no JS equivalent — `Map` iterates in insertion order — so in Node the determinism hash guards against `Date.now()`, `Math.random()` or async I/O ordering leaking into matching.

Throughput: ~100k ops in ~60 ms here (~1.6M ops/s) including the per-op best-price scans; profile with `node --cpu-prof lab/orderbook.ts` before optimizing.

## How to test your understanding here

2. Hands-on: `node lab/orderbook.ts` — a TypeScript book (price ladder plus per-level FIFO arrays), with `--bug=incoming-price|lifo` to plant bugs. Property checks over 100k random limit, market and cancel ops:
   - after every op, best bid < best ask;
   - submitted = filled + resting + cancelled;
   - running the same input twice gives the same SHA-256 of the trade list.
