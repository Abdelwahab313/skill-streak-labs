import { test } from 'node:test';
import assert from 'node:assert/strict';
import { InvalidAmountError, RefundService, Store, type PSP } from './refunds.ts';

class OkPSP implements PSP {
  calls = 0;
  async confirmRefund(): Promise<void> {
    this.calls++;
  }
}

function fixture() {
  const store = new Store();
  store.deposit('le_seed', 'acct_1', 10_000, new Date(Date.UTC(2026, 9, 1)));
  const psp = new OkPSP();
  return { store, svc: new RefundService(store, psp), psp };
}

test('refund credits wallet and ledger', async () => {
  const { store, svc, psp } = fixture();
  await svc.refundWithRetry({ refundId: 'rf_1', accountId: 'acct_1', amountCents: 2_500 }, 3);
  assert.equal(store.balance('acct_1'), 12_500);
  assert.equal(store.drift('acct_1'), 0);
  assert.equal(psp.calls, 1);
});

test('rejects non-positive amount', async () => {
  const { svc } = fixture();
  await assert.rejects(
    svc.refund({ refundId: 'rf_2', accountId: 'acct_1', amountCents: 0 }),
    InvalidAmountError,
  );
});

test('two distinct refunds', async () => {
  const { store, svc } = fixture();
  for (const id of ['rf_a', 'rf_b']) {
    await svc.refund({ refundId: id, accountId: 'acct_1', amountCents: 1_000 });
  }
  assert.equal(store.balance('acct_1'), 12_000);
});
