import type { Price, PriceRequest, Pricer } from './client.ts';

const DEFAULT_TTL_MS = 60_000;

interface Entry {
  price: Promise<Price>;
  expires: number;
}

/**
 * Keeps prices in memory for a short TTL so a traffic spike doesn't turn into
 * a spike on pricing-service. The pending promise is cached, so concurrent
 * lookups for the same SKU share one upstream call.
 */
export class CachedPricer implements Pricer {
  now: () => number = Date.now;
  private readonly next: Pricer;
  private readonly ttlMs: number;
  private readonly items = new Map<string, Entry>();

  constructor(next: Pricer, ttlMs = DEFAULT_TTL_MS) {
    this.next = next;
    this.ttlMs = ttlMs;
  }

  price(req: PriceRequest): Promise<Price> {
    const e = this.items.get(req.sku);
    if (e && this.now() < e.expires) {
      return e.price;
    }
    const price = this.next.price(req);
    this.items.set(req.sku, { price, expires: this.now() + this.ttlMs });
    return price;
  }
}
