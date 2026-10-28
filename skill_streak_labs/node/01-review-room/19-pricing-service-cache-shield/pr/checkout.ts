import type { Pricer } from './client.ts';

export interface CartLine {
  sku: string;
  quantity: number;
}

export interface Cart {
  currency: string;
  region: string;
  segment: string;
  lines: CartLine[];
}

/** Computes the amount we authorize on the customer's card. */
export class Checkout {
  private readonly prices: Pricer;

  constructor(prices: Pricer) {
    this.prices = prices;
  }

  async total(cart: Cart): Promise<number> {
    let total = 0;
    for (const l of cart.lines) {
      const p = await this.prices.price({ sku: l.sku, currency: cart.currency, region: cart.region, segment: cart.segment });
      total += p.amount_minor * l.quantity;
    }
    return total;
  }
}
