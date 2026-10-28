# Order Books and Matching

_Field Note · Fintech, Distributed Systems · ~40 min_

## Mental model

A matching engine is a **deterministic state machine** fed by a **totally ordered input log**. State is the order book: for each instrument, bids sorted high→low and asks sorted low→high, each price level a FIFO queue (price-time priority). Each input (new order, cancel, modify) produces zero or more trades and book changes. Because the function `state' = f(state, input)` is deterministic, you get fault tolerance by replaying the same log on a replica, not by distributed transactions. Speed comes from doing it single-threaded per instrument in memory; correctness comes from sequencing.

```
 gateways ─> risk checks ─> SEQUENCER (assign global seq, journal to disk + replicate)
                                     │ ordered input log
                     ┌───────────────┴───────────────┐
                     v                               v
             engine primary (BTC-USD)         engine replica (replays same log)
   bids: 101.0 [o7 5][o9 2]                asks: 101.5 [o3 4]
         100.5 [o2 10]                           102.0 [o5 1][o8 6]
                     │ output events: fills, book deltas (seq-numbered)
                     v
          market data feed, clearing/ledger, client execution reports
```

## Mechanics

1. **Order types.** Limit (price + qty; rest if not filled), market (take liquidity at any price, never rest), IOC (fill what you can, cancel rest), FOK (all or nothing), post-only (cancel if it would take). Each is a branch in the same matching loop.
2. **Modify (cancel/replace) and priority.** Reducing an order's quantity keeps its place in the queue: nobody else is disadvantaged. Changing its price, or increasing its quantity, loses time priority: the engine treats it as cancel plus a new order at the back of the new level. Getting this wrong lets a trader grow size at the front of the queue. Implement modify as one sequenced input so no fill can land between the cancel and the re-add.
3. **Matching loop.** Incoming buy at price P: while `qty > 0` and best ask ≤ P: take the oldest order at best ask, `fill = min(qty, resting.qty)`, emit trade at the **resting** order's price, decrement both, pop empty orders/levels. If `qty > 0` remains and it's a limit order, append to the bid level at P.
4. **Data structures.** Price levels in a sorted map (red-black tree / B-tree) or, for bounded tick ranges, an array indexed by tick; each level a doubly linked list of orders; a hash map `order_id → node` for O(1) cancel. Best bid/ask cached.
5. **Invariants** (test them): the book is never crossed after processing (best bid < best ask); quantity conservation `submitted = filled + resting + cancelled`; FIFO within a level; trade price = resting price; no order both resting and fully filled.
6. **Sequencing and determinism.** A single sequencer assigns order to all inputs and journals them before the engine applies them. The engine must not use wall-clock time, randomness, map iteration order or floating point in decisions — use integer ticks/lots and timestamps from the input log.
7. **Fault tolerance.** Hot standby replays the same journal; on primary failure, it takes over at the last sequence number. Snapshots + journal shorten recovery. Output events carry sequence numbers so downstream consumers detect gaps and request retransmission.
8. **Risk before matching.** Pre-trade checks (balance/margin, max order size, price bands, self-trade prevention) happen before the sequencer or as the first stage of the engine. Price bands also protect market orders: a market order in a thin book would otherwise sweep to absurd prices, so exchanges cap how far it may execute from a reference price (a collar, for example a few percent or N ticks from the last trade) and cancel the remainder, or convert market orders into limit orders at the collar price. Volatility halts pause a symbol when prices move too far too fast; post-trade, fills go to the ledger/clearing as events.
9. **Scale-out** is by instrument: each symbol's book is independent, so shard symbols across engine processes. One hot symbol is a vertical-scaling problem (single thread, cache-friendly structures, no allocation in the hot path — the LMAX Disruptor style).

## Trade-offs

| Choice | Pros | Cons |
|---|---|---|
| Single-threaded engine per instrument | Deterministic, no locks, fast | One hot symbol bounded by one core |
| Multi-threaded with locks | Uses more cores for one book | Non-determinism, lock contention, hard replay |
| Tree of price levels | Any price range | Pointer chasing |
| Array indexed by tick | O(1) level access, cache-friendly | Bounded range, memory |
| Price-time (FIFO) | Simple, fair to early | Encourages speed race |
| Pro-rata | Rewards size | Complex, gaming |
| Continuous matching | Low latency | Latency arbitrage |
| Frequent batch auctions | Removes speed race | Higher latency, novel |

## Failure modes in production

1. **Replica diverges from primary after failover** → non-deterministic input (wall clock, map iteration, floats) → all inputs from the log; integer arithmetic; replay-hash comparison in CI.
2. **Crossed book shown to market data** → partial update published mid-match → publish deltas atomically per input sequence.
3. **Cancel arrives "before" a fill but client got filled** → client expectation vs sequencer order → sequencer order is the truth; execution reports explain it.
4. **Latency spikes every few seconds** → GC/allocation in hot path → object pools, preallocated structures, or a non-GC language for the core.
5. **Downstream missing fills** → output event lost without gap detection → sequenced outputs + retransmission requests + reconciliation.
6. **Self-trade (same account both sides)** → missing self-trade prevention → cancel-newest/cancel-oldest policy.

## Worked interview answer

"Design the matching engine for a crypto exchange."

"Core idea: a deterministic, single-threaded state machine per instrument, fed by a sequenced log. Orders come through gateways, pass pre-trade risk — balance reservation, price bands, size limits — then hit a sequencer that assigns a sequence number, journals the order durably and replicates it. The engine applies inputs in sequence order against an in-memory book: sorted price levels, FIFO queue per level, hash map for cancels. Matching is price-time priority; trades execute at the resting order's price. Every output — fills, book deltas — carries the input sequence, so market data, the ledger and client reports can detect gaps. Fault tolerance is replay: a hot standby consumes the same journal and is bit-for-bit identical; I'd verify that continuously by hashing state. Determinism rules: integer prices and quantities, no wall clock or randomness inside the engine. I scale out by sharding symbols; a single hot symbol scales vertically — no allocation and no locks on the hot path. Invariants I test with property tests: never crossed, quantity conserved, FIFO respected."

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

## Node.js angle

- A matching engine is a single-threaded, deterministic state machine — Node's event loop fits the shape (LMAX-style single writer), but GC pauses and JIT deopts set the latency floor; keep the hot loop monomorphic and allocation-light (reuse objects, preallocated arrays).
- Never use floats for prices or quantities: `0.1 + 0.2 !== 0.3`. Use integer ticks/lots as `number` (exact below 2^53) or `BigInt` for notional values that can exceed that.
- Keep matching synchronous: no `await` inside the match loop, or other inputs interleave and sequencing becomes I/O-dependent. Persist the input log first, then apply in order.
- `Array.prototype.splice` on a level is O(n); a cancel-heavy book wants an intrusive linked list per level plus a `Map` from id to node.
- Market data fan-out (WebSockets) belongs on other processes/threads; the engine publishes sequenced events and never blocks on slow subscribers.

## Further reading

- Martin Fowler, "The LMAX Architecture" (2011) and the LMAX Disruptor technical paper.
- Budish, Cramton, Shim, "The High-Frequency Trading Arms Race: Frequent Batch Auctions as a Market Design Response", QJE 2015.
- Larry Harris, *Trading and Exchanges: Market Microstructure for Practitioners* (2003).
- Nasdaq ITCH / OUCH protocol specifications (sequenced market data and order entry).
