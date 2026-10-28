import { NotFoundError } from './handler.ts';
import type { Charge, Refund, Store } from './handler.ts';

export class MemStore implements Store {
  private readonly charges = new Map<string, Charge>();
  readonly refunds: Refund[] = [];

  constructor(...charges: Charge[]) {
    for (const c of charges) this.charges.set(c.id, { ...c });
  }

  async getCharge(id: string): Promise<Charge> {
    const c = this.charges.get(id);
    if (!c) throw new NotFoundError();
    return { ...c };
  }

  async addRefunded(chargeId: string, amount: number): Promise<void> {
    const c = this.charges.get(chargeId);
    if (!c) throw new NotFoundError();
    c.refunded += amount;
  }

  async saveRefund(r: Refund): Promise<void> {
    this.refunds.push({ ...r });
  }
}
