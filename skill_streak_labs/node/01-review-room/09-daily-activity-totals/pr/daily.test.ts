import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { dailyHandler } from './daily.ts';
import type { ActivityEvent, DailySummary } from './daily.ts';
import { MemStore } from './memory.ts';

const HOUR = 3_600_000;

test('daily aggregates', async () => {
  const now = new Date(Date.UTC(2026, 9, 14, 15, 0, 0));
  const ev = (id: number, userId: number, type: string, hoursAgo: number): ActivityEvent => ({
    id, userId, type, ip: '', userAgent: '', payload: {}, createdAt: new Date(now.getTime() - hoursAgo * HOUR),
  });
  const store = new MemStore([
    ev(1, 5, 'session_start', 3),
    ev(2, 5, 'page_view', 3),
    ev(3, 5, 'page_view', 2),
    ev(4, 5, 'page_view', 30),
    ev(5, 6, 'page_view', 1),
  ]);

  const handler = dailyHandler(store, () => now);
  const server = createServer((req, res) => { void handler(req, res); });
  await new Promise<void>((resolve) => server.listen(0, resolve));
  try {
    const res = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/metrics/users/5/daily`);
    assert.equal(res.status, 200);
    const got = (await res.json()) as DailySummary;
    assert.equal(got.sessions, 1);
    assert.equal(got.totalEvents, 3);
    assert.equal(got.eventsByType['page_view'], 2);
    assert.equal(got.recent.length, 3);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
