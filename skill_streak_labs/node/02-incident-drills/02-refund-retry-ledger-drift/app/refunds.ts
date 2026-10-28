export type EntryType = 'deposit' | 'refund';

export class InvalidAmountError extends Error {
  constructor() {
    super('amount must be positive');
    this.name = 'InvalidAmountError';
  }
}

export class PSPUnavailableError extends Error {
  constructor() {
    super('psp unavailable');
    this.name = 'PSPUnavailableError';
  }
}

export class TimeoutError extends Error {
  constructor(what: string) {
    super(`${what}: deadline exceeded`);
    this.name = 'TimeoutError';
  }
}

export interface LedgerEntry {
  id: string;
  accountId: string;
  refundId?: string;
  type: EntryType;
  amountCents: number;
  createdAt: Date;
}

// Stands in for two tables: ledger_entries and wallets.
export class Store {
  private readonly ledger: LedgerEntry[] = [];
  private readonly balances = new Map<string, number>();
  private readonly appliedRefunds = new Set<string>();

  async insertLedgerEntry(e: LedgerEntry): Promise<void> {
    this.ledger.push(e);
  }

  // Safe to call more than once for the same refund.
  async creditWallet(accountId: string, refundId: string, amount: number): Promise<void> {
    if (this.appliedRefunds.has(refundId)) return;
    this.appliedRefunds.add(refundId);
    this.balances.set(accountId, (this.balances.get(accountId) ?? 0) + amount);
  }

  deposit(id: string, accountId: string, amount: number, at: Date): void {
    this.ledger.push({ id, accountId, type: 'deposit', amountCents: amount, createdAt: at });
    this.balances.set(accountId, (this.balances.get(accountId) ?? 0) + amount);
  }

  balance(accountId: string): number {
    return this.balances.get(accountId) ?? 0;
  }

  entries(accountId: string): LedgerEntry[] {
    return this.ledger.filter((e) => e.accountId === accountId);
  }

  // What the nightly reconciliation job reports: SUM(ledger) - wallet balance.
  drift(accountId: string): number {
    const sum = this.entries(accountId).reduce((acc, e) => acc + e.amountCents, 0);
    return sum - this.balance(accountId);
  }
}

export interface PSP {
  confirmRefund(refundId: string, amount: number): Promise<void>;
}

export interface RefundRequest {
  refundId: string;
  accountId: string;
  amountCents: number;
}

export class RefundService {
  private readonly store: Store;
  private readonly psp: PSP;
  private readonly now: () => Date;
  private seq = 0;

  constructor(store: Store, psp: PSP, now: () => Date = () => new Date()) {
    this.store = store;
    this.psp = psp;
    this.now = now;
  }

  private newId(): string {
    this.seq++;
    return `le_${String(this.seq).padStart(6, '0')}`;
  }

  async refund(req: RefundRequest): Promise<void> {
    if (!(req.amountCents > 0)) throw new InvalidAmountError();
    const entry: LedgerEntry = {
      id: this.newId(),
      accountId: req.accountId,
      refundId: req.refundId,
      type: 'refund',
      amountCents: req.amountCents,
      createdAt: this.now(),
    };
    await this.store.insertLedgerEntry(entry);
    await this.store.creditWallet(req.accountId, req.refundId, req.amountCents);
    try {
      await this.psp.confirmRefund(req.refundId, req.amountCents);
    } catch (err) {
      throw new Error('psp confirm failed', { cause: err });
    }
  }

  // What the refund worker calls for each queued refund.
  async refundWithRetry(req: RefundRequest, attempts: number): Promise<void> {
    let last: unknown;
    for (let i = 0; i < attempts; i++) {
      try {
        await this.refund(req);
        return;
      } catch (err) {
        last = err;
        if (!retryable(err)) throw err;
      }
    }
    throw last;
  }
}

function retryable(err: unknown): boolean {
  const root = err instanceof Error && err.cause !== undefined ? err.cause : err;
  return root instanceof PSPUnavailableError || root instanceof TimeoutError;
}
