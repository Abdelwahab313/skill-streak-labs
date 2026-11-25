# Order Books and Matching: Go angle

Shared notes: [NOTES.md](NOTES.md)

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

## How to test your understanding here

2. Hands-on: implement the book in Go, stdlib only: the lab's prices are bounded, so use an array of levels indexed by tick, each a `container/list`, plus an id → element map (a tree of levels such as `github.com/google/btree` in a scratch module for unbounded prices). Write property tests with 100k random limit, market and cancel ops:
   - after every op, best bid < best ask;
   - submitted = filled + resting + cancelled;
   - running the same input twice gives the same SHA-256 of the trade list.
