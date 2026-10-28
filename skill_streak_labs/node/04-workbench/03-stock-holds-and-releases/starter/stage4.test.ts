import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assertInvariant, MINUTE, newService, range, wantState, wantStock } from './testkit.ts';
import { ExpiredError } from './types.ts';

test('stage 4: sweeper expires at the TTL (inclusive)', async () => {
  const { s, clock } = newService(10 * MINUTE);
  await s.addStock('A', 10);
  const id = await s.reserve('A', 4);
  clock.advance(9 * MINUTE);
  assert.equal(await s.expireDue(), 0, 'before TTL');
  clock.advance(MINUTE);
  assert.equal(await s.expireDue(), 1, 'at TTL (expiry is inclusive)');
  await wantState(s, id, 'expired');
  await wantStock(s, 'A', { supplied: 10, available: 10 });
  assert.equal(await s.expireDue(), 0, 'second sweep');
});

test('stage 4: lazy expiry on access', async () => {
  const { s, clock } = newService(MINUTE);
  await s.addStock('A', 10);
  const id = await s.reserve('A', 4);
  clock.advance(2 * MINUTE);
  await assert.rejects(s.confirm(id), ExpiredError);
  await wantState(s, id, 'expired');
  await wantStock(s, 'A', { supplied: 10, available: 10 });
});

test('stage 4: cancel after expiry does not release twice', async () => {
  const { s, clock } = newService(MINUTE);
  await s.addStock('A', 10);
  const id = await s.reserve('A', 4);
  clock.advance(MINUTE);
  await s.expireDue();
  await s.cancel(id);
  await wantStock(s, 'A', { supplied: 10, available: 10 });
});

test('stage 4: confirmed reservations never expire', async () => {
  const { s, clock } = newService(MINUTE);
  await s.addStock('A', 10);
  const id = await s.reserve('A', 4);
  await s.confirm(id);
  clock.advance(60 * MINUTE);
  assert.equal(await s.expireDue(), 0);
  await wantState(s, id, 'confirmed');
  await wantStock(s, 'A', { supplied: 10, available: 6, sold: 4 });
});

test('stage 4: ttl 0 never expires', async () => {
  const { s, clock } = newService(0);
  await s.addStock('A', 10);
  const id = await s.reserve('A', 4);
  clock.advance(365 * 24 * 60 * MINUTE);
  assert.equal(await s.expireDue(), 0);
  await s.confirm(id);
});

test('stage 4: confirm racing the sweeper across the TTL boundary', async () => {
  const { s, clock } = newService(MINUTE);
  await s.addStock('A', 500);
  const ids: string[] = [];
  for (let i = 0; i < 500; i++) ids.push(await s.reserve('A', 1));

  // 100 workers confirm while a sweeper loops. After 250 confirms return, the
  // clock jumps past the TTL: at most 99 confirms are in flight then, so at
  // least 150 must observe the expiry.
  const outcome = new Array<'confirmed' | 'expired' | undefined>(ids.length);
  const unexpected: unknown[] = [];
  let finished = 0;
  let stop = false;
  const sweeper = (async () => { while (!stop) await s.expireDue(); })();
  await Promise.all(range(100).map(async (w) => {
    for (let i = w; i < ids.length; i += 100) {
      try {
        await s.confirm(ids[i]!);
        outcome[i] = 'confirmed';
      } catch (e) {
        if (e instanceof ExpiredError) outcome[i] = 'expired';
        else unexpected.push(e);
      }
      if (++finished === 250) clock.advance(MINUTE);
    }
  }));
  stop = true;
  await sweeper;
  await s.expireDue();

  assert.equal(unexpected.length, 0, `unexpected error: ${unexpected[0]}`);
  let confirmed = 0, expired = 0;
  for (const [i, id] of ids.entries()) {
    if (outcome[i] === 'confirmed') { confirmed++; await wantState(s, id, 'confirmed'); }
    if (outcome[i] === 'expired') { expired++; await wantState(s, id, 'expired'); }
  }
  assert.ok(confirmed >= 250 && expired >= 150 && confirmed + expired === 500,
    `confirmed=${confirmed} expired=${expired}, want confirmed>=250, expired>=150, total 500`);
  const st = await assertInvariant(s, 'A');
  assert.deepEqual({ sold: st.sold, reserved: st.reserved, available: st.available },
    { sold: confirmed, reserved: 0, available: expired });
});
