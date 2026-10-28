import { setTimeout as sleep } from 'node:timers/promises';
import { PaymentProcessor } from './payments.ts';
import { type ChargeRequest, DeclinedError, type Payment, type PaymentEvent, type PSP, type PSPCharge } from './types.ts';

export type Outcome =
  | 'ok'
  | 'decline' // definitive decline, nothing charged
  | 'lostResponse' // card charged, but the response never arrives
  | 'failNoCharge'; // timeout before the PSP charged anything

export const pspTimeout = () => new Error('psp: read timeout');

// Does NOT deduplicate by idempotency key: every successful charge() call
// charges the card again, so processor bugs show up as double charges.
export class FakePSP implements PSP {
  delayMs = 0;
  calls = 0;
  lookups = 0;
  #next = 0;
  #charges = new Map<string, string[]>(); // `${merchant}/${key}` -> charge IDs
  #script: ((call: number, req: PSPCharge) => Outcome) | undefined;

  // hold(key): charge() calls for that key resolve `entered`, then wait for release().
  heldKey: string | undefined;
  entered: Promise<void> = Promise.resolve();
  release: () => void = () => {};
  #onEnter: () => void = () => {};
  #gate: Promise<void> = Promise.resolve();

  constructor(script?: (call: number, req: PSPCharge) => Outcome) { this.#script = script; }

  hold(key: string): void {
    this.heldKey = key;
    this.entered = new Promise((r) => { this.#onEnter = r; });
    this.#gate = new Promise((r) => { this.release = r; });
  }

  async charge(req: PSPCharge): Promise<string> {
    const n = ++this.calls;
    if (req.idempotencyKey === this.heldKey) {
      this.#onEnter();
      await this.#gate;
    }
    if (this.delayMs > 0) await sleep(this.delayMs);
    const o = this.#script?.(n, req) ?? 'ok';
    if (o === 'decline') throw new DeclinedError('insufficient funds');
    if (o === 'failNoCharge') throw pspTimeout();
    const id = `ch_${++this.#next}`;
    const k = `${req.merchantId}/${req.idempotencyKey}`;
    this.#charges.set(k, [...(this.#charges.get(k) ?? []), id]);
    if (o === 'lostResponse') throw pspTimeout();
    return id;
  }

  async lookup(merchantId: string, key: string): Promise<string | null> {
    this.lookups++;
    return this.#charges.get(`${merchantId}/${key}`)?.[0] ?? null;
  }

  chargesFor(merchant: string, key: string): number { return this.#charges.get(`${merchant}/${key}`)?.length ?? 0; }
  totalCharges(): number { let n = 0; for (const ids of this.#charges.values()) n += ids.length; return n; }
}

export const req = (merchantId: string, idempotencyKey: string, amount: number, currency = 'USD'): ChargeRequest =>
  ({ merchantId, idempotencyKey, amount, currency });

export const create = (p: PaymentProcessor, amount: number): Promise<Payment> => p.create('m1', amount, 'USD');

export const eventTypes = (evs: PaymentEvent[]): string[] => evs.map((e) => e.type);

export const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);

export async function within<T>(p: Promise<T>, ms: number, what: string): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${what} did not finish in ${ms} ms`)), ms);
  });
  try {
    return await Promise.race([p, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

// Resolves once the held charge is in flight at the PSP; fails if `held` settles first.
export async function waitEntered(psp: FakePSP, held: Promise<unknown>): Promise<void> {
  const early = held.then(() => {
    throw new Error(`charge for ${psp.heldKey} returned before reaching the PSP`);
  });
  await within(Promise.race([psp.entered, early]), 5_000, `charge for ${psp.heldKey} reaching the PSP`);
}
