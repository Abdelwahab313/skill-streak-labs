import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openNodeDb } from '../nodeSqlite';

const opened = vi.hoisted(() => ({ fail: null as Error | null }));
vi.mock('../../src/storage/sqlite', async () => {
  const { openNodeDb: open } = await import('../nodeSqlite');
  class OtherTabError extends Error {}
  return {
    OtherTabError,
    openSqlite: vi.fn(async () => {
      if (opened.fail) throw opened.fail;
      return open();
    }),
  };
});

import { OtherTabError } from '../../src/storage/sqlite';
import { openStore, storage } from '../../src/storage/db';

const persist = vi.fn(async () => true);

function browser(isolated: boolean, opfs = true) {
  vi.stubGlobal('crossOriginIsolated', isolated);
  vi.stubGlobal('navigator', { storage: { persist, ...(opfs ? { getDirectory: async () => ({}) } : {}) } });
}

beforeEach(() => {
  opened.fail = null;
  persist.mockClear();
});
afterEach(() => vi.unstubAllGlobals());

describe('openStore (FR-012)', () => {
  it('returns headers when the page is not cross-origin isolated, before opening anything', async () => {
    browser(false);
    expect(await openStore()).toBe('headers');
    expect(persist).not.toHaveBeenCalled();
  });

  it('returns browser without OPFS', async () => {
    browser(true, false);
    expect(await openStore()).toBe('browser');
  });

  it('returns otherTab when another tab holds the pool', async () => {
    browser(true);
    opened.fail = new OtherTabError('NoModificationAllowedError');
    expect(await openStore()).toBe('otherTab');
  });

  it('binds the store, migrates to 4, keeps an install id and asks for persistence', async () => {
    browser(true);
    expect(await openStore()).toBe('ok');
    expect(persist).toHaveBeenCalledTimes(1);
    expect(storage.getKv('install_id')).toMatch(/^[0-9a-f-]{36}$/);
    const now = new Date('2026-09-30T10:00:00Z');
    storage.completeOnboarding([{ track: 'go', goal: 'refresh' }], now, 'UTC');
    storage.saveSession('2026-09-30', ['go-a'], 'UTC');
    const r = storage.answer({ cardId: 'go-a', track: 'go', localDay: '2026-09-30', verdict: 'pass', selfGraded: false, msTaken: 900, now, timeZone: 'UTC', bundleVersion: 'v1' });
    expect(r?.done).toBe(true);
    expect(storage.getReviews('2026-09-30')).toHaveLength(1);
  });
});

it('the node handle is the five-method SqlDb', () => {
  const db = openNodeDb();
  db.execSync('CREATE TABLE t (x)');
  expect(db.runSync('INSERT INTO t VALUES (?)', 1).changes).toBe(1);
});
