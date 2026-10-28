# Order Books and Matching

Full notes: [NOTES.md](NOTES.md)

_Field Note · Fintech, Distributed Systems · ~40 min_

## What it covers
The core of every exchange: FX, crypto, equities. Orders stream in, and the engine keeps a price-time priority book and matches each incoming order against the best price on the other side.

## Core ideas to own
- Book per instrument:
  - Bids sorted high → low, asks sorted low → high.
  - Each price level is a FIFO queue (time priority).
- Data structures:
  - Sorted map or tree of price levels (or an array indexed by tick if the range is bounded).
  - Per-level linked list.
  - Order ID → node map, so cancel is O(1).
- Matching:
  - An incoming limit order matches while it crosses the best opposite price.
  - Trades execute at the resting order's price. Partial fills are allowed, and the remainder rests.
  - Market orders sweep the book, but only within a price collar (a band around a reference price); the rest is cancelled. Know IOC, FOK and post-only.
- Modify: reducing quantity keeps time priority; a price change or a quantity increase loses it (cancel + new order at the back).
- Prices and quantities are integers (ticks and lots). Never floats.
- Single-threaded per instrument: deterministic and lock-free. Scale by sharding instruments.
- Determinism and HA:
  - A sequencer writes inputs to a journal, and the engine is a pure state machine over that sequence.
  - Replicas replay the same sequence and get identical state. Recovery is snapshot plus replay (LMAX-style).
- Pre-trade risk checks (balance holds, limits) and self-trade prevention.
- Market data: incremental updates with sequence numbers. A client that sees a gap requests a snapshot.
- Latency: avoid allocation and GC in the hot loop, use ring buffers, journal before acking.

## Classic traps interviewers probe
- Float prices.
- Multi-threaded book with locks.
- Cancel by scanning the level.
- Non-determinism (wall clock, map iteration order) breaking replica replay.
- Matching at the incoming order's price instead of the resting price.
- Letting a quantity increase keep its queue position.
- Unprotected market orders sweeping a thin book.

## How to test your understanding here
1. Self-quiz
   1. Buy limit 101 × 10 arrives. Asks: 100 × 4, 101 × 3, 102 × 5. What happens?
   2. How do you cancel in O(1)?
   3. Why single-threaded per instrument?
   4. How does a hot standby take over without diverging?
   5. What invariant must always hold for the resting book?
   6. A resting bid at 101 is amended from 10 lots to 6, then to 12. Where is it in the queue each time?
   <details><summary>Answers</summary>

   1. Fill 4 @100 and 3 @101. The remaining 3 rest as a bid at 101.
   2. Order ID → list node map, with a doubly-linked list per level.
   3. Determinism and no lock contention. Throughput comes from sharding instruments.
   4. It replays the same sequenced input journal, so its state is identical. Fail over at a known sequence number.
   5. Best bid < best ask (the book never rests crossed), and quantities are conserved.
   6. 10 → 6 keeps its place. 6 → 12 loses priority and goes to the back of the 101 level, as if newly entered.
   </details>
2. Hands-on: implement the book in Go, stdlib only: the lab's prices are bounded, so use an array of levels indexed by tick, each a `container/list`, plus an id → element map (a tree of levels such as `github.com/google/btree` in a scratch module for unbounded prices). Write property tests with 100k random limit, market and cancel ops:
   - after every op, best bid < best ask;
   - submitted = filled + resting + cancelled;
   - running the same input twice gives the same SHA-256 of the trade list.

## Links to practice items
- Workbench: Concurrent Wallet; Stock Holds and Releases
- Field Notes: Separate Reads, Stored Events (31); Double-Entry Books and Reconciliation (29)
