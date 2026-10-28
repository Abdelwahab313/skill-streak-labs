import type { Store } from './orders.ts';

export function seed(s: Store, customer: string, n: number): void {
  const base = Date.UTC(2026, 9, 1, 9, 0, 0);
  for (let i = 1; i <= n; i++) {
    s.insert({
      id: `ord_${String(i).padStart(4, '0')}`,
      customerId: customer,
      totalCents: i * 100,
      createdAt: new Date(base + i * 60_000),
    });
  }
}
