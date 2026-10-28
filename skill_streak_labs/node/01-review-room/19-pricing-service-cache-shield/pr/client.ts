import { CachedPricer } from './cache.ts';

export interface PriceRequest {
  sku: string;
  currency: string; // USD, EUR, GBP
  region: string; // us, eu, uk
  segment: string; // retail, member, b2b
}

export interface Price {
  amount_minor: number;
  currency: string;
  price_book: string; // e.g. "flash-2026-11-27"
}

export interface Pricer {
  price(req: PriceRequest): Promise<Price>;
}

/** Talks to pricing-service. */
export class HttpPricingClient implements Pricer {
  private readonly baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
  }

  async price(req: PriceRequest): Promise<Price> {
    const q = new URLSearchParams({ sku: req.sku, currency: req.currency, region: req.region, segment: req.segment });
    const res = await fetch(`${this.baseUrl}/v1/price?${q}`, { signal: AbortSignal.timeout(2000) });
    if (res.status !== 200) throw new Error(`pricing: status ${res.status}`);
    return (await res.json()) as Price;
  }
}

/** What main wires into the catalog, cart and checkout handlers. */
export function newPricer(baseUrl: string): Pricer {
  return new CachedPricer(new HttpPricingClient(baseUrl));
}
