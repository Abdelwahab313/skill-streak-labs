import { randomBytes } from 'node:crypto';

export class ExceedsRefundableError extends Error {
  constructor() {
    super('refund exceeds refundable amount');
    this.name = 'ExceedsRefundableError';
  }
}

export interface Charge {
  id: string;
  pspRef: string;
  customer: string;
  currency: string;
  captured: number;
  refunded: number;
}

export interface RefundResult {
  id: string;
  settledAmount: number;
  fee: number;
}

export interface PSP {
  refund(chargeRef: string, amount: number): Promise<RefundResult>;
}

export interface Charges {
  get(id: string): Promise<Charge>;
  setRefunded(id: string, refunded: number): Promise<void>;
}

export interface LedgerEntry {
  txnId: string;
  account: string;
  amount: number;
  currency: string;
  memo: string;
  createdAt: Date;
}

export interface Ledger {
  insert(entry: LedgerEntry): Promise<void>;
}

export interface ServiceDeps {
  psp: PSP;
  charges: Charges;
  ledger: Ledger;
  now: () => Date;
}

export class RefundService {
  private readonly deps: ServiceDeps;

  constructor(deps: ServiceDeps) {
    this.deps = deps;
  }

  // refund refunds `amount` of a captured charge and records a reversing
  // ledger entry so reconciliation against the PSP settlement report lines up.
  async refund(chargeId: string, amount: number): Promise<string> {
    const { psp, charges, ledger, now } = this.deps;

    const ch = await charges.get(chargeId);
    if (amount > ch.captured - ch.refunded) {
      throw new ExceedsRefundableError();
    }

    const res = await psp.refund(ch.pspRef, amount);

    await ledger.insert({
      txnId: newId(),
      account: `customer:${ch.customer}`,
      amount: -amount,
      currency: ch.currency,
      memo: `refund ${ch.id}`,
      createdAt: now(),
    });

    await charges.setRefunded(ch.id, ch.refunded + amount);
    return res.id;
  }
}

function newId(): string {
  return randomBytes(16).toString('hex');
}
