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

Go, `go test -race`, with a seeded `math/rand` loop for the property test. The prices here are bounded ([9900, 10100]), so the stdlib version is an array of 201 levels indexed by `price - 9900`, each a `container/list` FIFO, plus `map[int64]*list.Element` for O(1) cancel. For unbounded prices, use a sorted tree of levels in a scratch module (`github.com/google/btree` generics shown below; the labs module is stdlib-only).

```go
type Order struct{ ID int64; Side Side; Price, Qty int64; Kind Kind }   // integer ticks/lots
type Book struct {
    bids, asks *btree.BTreeG[*Level]            // github.com/google/btree generics
    byID map[int64]*list.Element
}
func (b *Book) Apply(in Input) []Trade        // limit, market, cancel
```

Property test, 100k random ops (70% limit, 10% market, 20% cancel of a random live id), prices in [9900, 10100]. Add modify (reduce quantity, change price) once the rest holds, and assert that a reduce keeps the order's position while a price change moves it to the back:
- after every op: `bestBid < bestAsk` (or a side empty);
- quantity conservation, tracked per order: `submitted == filled + resting + cancelled`;
- every trade price equals the resting order's limit price;
- within each level, order ids appear in arrival order;
- determinism: run the same seed twice, `sha256` of the serialized trade list is identical.

Expected: all hold. Then plant bugs to see the tests catch them: execute at the incoming price instead of the resting price (trade price check fails), or use `map` iteration to pick the level (determinism hash fails across runs).

Benchmark: `go test -bench . -benchmem` on 1M ops; target zero allocations per op in the matching loop after pooling.

## Further reading

- Martin Fowler, "The LMAX Architecture" (2011) and the LMAX Disruptor technical paper.
- Budish, Cramton, Shim, "The High-Frequency Trading Arms Race: Frequent Batch Auctions as a Market Design Response", QJE 2015.
- Larry Harris, *Trading and Exchanges: Market Microstructure for Practitioners* (2003).
- Nasdaq ITCH / OUCH protocol specifications (sequenced market data and order entry).
