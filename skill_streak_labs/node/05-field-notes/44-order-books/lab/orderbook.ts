// Run: node lab/orderbook.ts [--bug=incoming-price|lifo]
import { createHash } from 'node:crypto';

type Side = 'buy' | 'sell';
type Order = { id: number; side: Side; price: number; qty: number; submitted: number; filled: number; cancelled: number };
type Trade = { maker: number; taker: number; price: number; qty: number };
type Input =
  | { kind: 'limit'; side: Side; price: number; qty: number }
  | { kind: 'market'; side: Side; qty: number }
  | { kind: 'cancel'; id: number };

const MIN = 9900;
const MAX = 10100;
const bug = process.argv.find((a) => a.startsWith('--bug='))?.slice(6);

class Book {
  // Price ladder: one FIFO array per integer tick. Prices are integer ticks, never floats.
  bids: Order[][] = Array.from({ length: MAX - MIN + 1 }, () => []);
  asks: Order[][] = Array.from({ length: MAX - MIN + 1 }, () => []);
  byId = new Map<number, Order>();
  trades: Trade[] = [];
  private nextId = 1;

  bestBid(): number | undefined {
    for (let p = MAX; p >= MIN; p--) if (this.bids[p - MIN]!.length) return p;
    return undefined;
  }
  bestAsk(): number | undefined {
    for (let p = MIN; p <= MAX; p++) if (this.asks[p - MIN]!.length) return p;
    return undefined;
  }

  apply(input: Input): number | undefined {
    if (input.kind === 'cancel') {
      const o = this.byId.get(input.id);
      if (!o) return undefined;
      const level = (o.side === 'buy' ? this.bids : this.asks)[o.price - MIN]!;
      level.splice(level.indexOf(o), 1);
      o.cancelled += o.qty;
      o.qty = 0;
      this.byId.delete(o.id);
      return undefined;
    }
    const id = this.nextId++;
    const limit = input.kind === 'limit' ? input.price : input.side === 'buy' ? MAX : MIN;
    const taker: Order = { id, side: input.side, price: limit, qty: input.qty, submitted: input.qty, filled: 0, cancelled: 0 };
    allOrders.push(taker);
    const opposite = input.side === 'buy' ? this.asks : this.bids;

    while (taker.qty > 0) {
      const best = input.side === 'buy' ? this.bestAsk() : this.bestBid();
      if (best === undefined || (input.side === 'buy' ? best > limit : best < limit)) break;
      const level = opposite[best - MIN]!;
      const maker = bug === 'lifo' ? level[level.length - 1]! : level[0]!;
      const qty = Math.min(maker.qty, taker.qty);
      const price = bug === 'incoming-price' ? limit : maker.price;
      this.trades.push({ maker: maker.id, taker: id, price, qty });
      if (price !== maker.price) violations.add('trade price != resting price');
      if (maker !== level[0]) violations.add('maker was not the oldest order at its level (time priority)');
      maker.qty -= qty;
      maker.filled += qty;
      taker.qty -= qty;
      taker.filled += qty;
      if (maker.qty === 0) {
        level.splice(level.indexOf(maker), 1);
        this.byId.delete(maker.id);
      }
    }
    if (taker.qty > 0) {
      if (input.kind === 'limit') {
        (input.side === 'buy' ? this.bids : this.asks)[limit - MIN]!.push(taker);
        this.byId.set(id, taker);
      } else {
        taker.cancelled += taker.qty; // market remainder is cancelled, never rests
        taker.qty = 0;
      }
    }
    return id;
  }
}

let allOrders: Order[] = [];
const violations = new Set<string>();

function run(seed: number, ops: number): { hash: string; book: Book; ms: number } {
  allOrders = [];
  let x = seed;
  const rand = () => ((x = (x * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  const book = new Book();
  const live: number[] = [];
  const t0 = performance.now();
  for (let i = 0; i < ops; i++) {
    const r = rand();
    const side: Side = rand() < 0.5 ? 'buy' : 'sell';
    const qty = 1 + Math.floor(rand() * 100);
    let input: Input;
    if (r < 0.7) input = { kind: 'limit', side, price: 9950 + Math.floor(rand() * 101), qty };
    else if (r < 0.8) input = { kind: 'market', side, qty };
    else {
      const id = live.length ? live[Math.floor(rand() * live.length)]! : 0;
      input = { kind: 'cancel', id };
    }
    const id = book.apply(input);
    if (id !== undefined && book.byId.has(id)) live.push(id);
    const bb = book.bestBid();
    const ba = book.bestAsk();
    if (bb !== undefined && ba !== undefined && bb >= ba) violations.add('book crossed');
  }
  const ms = performance.now() - t0;

  for (const o of allOrders) {
    if (o.submitted !== o.filled + o.qty + o.cancelled) violations.add('quantity not conserved');
  }
  for (const levels of [book.bids, book.asks]) {
    for (const level of levels) {
      for (let i = 1; i < level.length; i++) if (level[i]!.id < level[i - 1]!.id) violations.add('level not in arrival order');
    }
  }
  const hash = createHash('sha256').update(JSON.stringify(book.trades)).digest('hex').slice(0, 16);
  return { hash, book, ms };
}

const a = run(1, 100_000);
const b = run(1, 100_000);
console.log(`bug=${bug ?? 'none'} ops=100000 trades=${a.book.trades.length} resting=${a.book.byId.size} time=${a.ms.toFixed(0)} ms`);
console.log(`deterministic replay (same seed -> same trade hash): ${a.hash === b.hash} (${a.hash})`);
console.log(`violations: ${violations.size ? [...violations].join('; ') : 'none'}`);
