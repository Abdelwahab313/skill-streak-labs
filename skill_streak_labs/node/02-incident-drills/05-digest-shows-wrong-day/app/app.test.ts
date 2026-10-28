import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Store, SummaryService } from './summary.ts';

const at = (iso: string) => new Date(iso);

test('UTC user gets yesterday', () => {
  const st = new Store();
  st.add({ userId: 'u1', kind: 'lesson', at: at('2026-10-26T10:00:00Z') });
  st.add({ userId: 'u1', kind: 'lesson', at: at('2026-10-26T23:59:59Z') });
  st.add({ userId: 'u1', kind: 'review', at: at('2026-10-27T01:00:00Z') });
  st.add({ userId: 'u1', kind: 'review', at: at('2026-10-25T23:00:00Z') });

  const svc = new SummaryService(st, () => at('2026-10-27T02:00:00Z'));
  const sum = svc.buildSummary({ id: 'u1', email: 'u1@example.com', tz: 'UTC' });
  assert.equal(sum.date, '2026-10-26');
  assert.equal(sum.total, 2);
  assert.equal(sum.byKind.lesson, 2);
});

test('unknown tz is an error', () => {
  const svc = new SummaryService(new Store());
  assert.throws(() => svc.buildSummary({ id: 'u1', email: 'u1@example.com', tz: 'Mars/Olympus' }), /invalid tz/);
});

test('runDaily sends one summary per user', async () => {
  const svc = new SummaryService(new Store(), () => at('2026-10-27T02:00:00Z'));
  let sent = 0;
  const errors = await svc.runDaily(
    [
      { id: 'a', email: 'a@example.com', tz: 'UTC' },
      { id: 'b', email: 'b@example.com', tz: 'Europe/London' },
    ],
    async () => {
      sent++;
    },
  );
  assert.deepEqual(errors, []);
  assert.equal(sent, 2);
});
