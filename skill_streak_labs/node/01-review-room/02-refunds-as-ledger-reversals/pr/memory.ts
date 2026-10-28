import type { Charge, Charges, Ledger, LedgerEntry } from './refund.ts';

export class NotFoundError extends Error {
  constructor() {
    super('not found');
    this.name = 'NotFoundError';
  }
}

// MemCharges and MemLedger back local dev and tests; prod uses the
// Postgres implementations in src/store.
export class MemCharges implements Charges {
  private readonly rows = new Map<string, Charge>();

  constructor(...charges: Charge[]) {
    for (const c of charges) this.rows.set(c.id, { ...c });
  }

  async get(id: string): Promise<Charge> {
    const c = this.rows.get(id);
    if (!c) throw new NotFoundError();
    return { ...c };
  }

  async setRefunded(id: string, refunded: number): Promise<void> {
    const c = this.rows.get(id);
    if (!c) throw new NotFoundError();
    c.refunded = refunded;
  }
}

export class MemLedger implements Ledger {
  readonly entries: LedgerEntry[] = [];

  async insert(entry: LedgerEntry): Promise<void> {
    this.entries.push(entry);
  }
}
