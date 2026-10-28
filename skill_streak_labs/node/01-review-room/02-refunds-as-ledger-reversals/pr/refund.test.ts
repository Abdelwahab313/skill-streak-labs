import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ExceedsRefundableError, RefundService } from './refund.ts';
import type { PSP, RefundResult } from './refund.ts';
import { MemCharges, MemLedger } from './memory.ts';

class FakePSP implements PSP {
  calls = 0;
  async refund(_chargeRef: string, amount: number): Promise<RefundResult> {
    this.calls++;
    return { id: 're_123', settledAmount: amount, fee: 0 };
  }
}

const fixedNow = () => new Date(1_700_000_000_000);

test('refund writes reversing entry', async () => {
  const charges = new MemCharges({ id: 'ch_1', pspRef: 'psp_ch_1', customer: 'cus_9', currency: 'EUR', captured: 100, refunded: 0 });
  const ledger = new MemLedger();
  const psp = new FakePSP();

  const id = await new RefundService({ psp, charges, ledger, now: fixedNow }).refund('ch_1', 40);

  assert.equal(id, 're_123');
  assert.equal(psp.calls, 1);
  assert.equal(ledger.entries.length, 1);
  assert.equal(ledger.entries[0]?.amount, -40);
  assert.equal((await charges.get('ch_1')).refunded, 40);
});

test('refund rejects over-refund', async () => {
  const charges = new MemCharges({ id: 'ch_1', pspRef: 'psp_ch_1', customer: 'cus_9', currency: 'EUR', captured: 100, refunded: 80 });
  const svc = new RefundService({ psp: new FakePSP(), charges, ledger: new MemLedger(), now: fixedNow });
  await assert.rejects(svc.refund('ch_1', 30), ExceedsRefundableError);
});
