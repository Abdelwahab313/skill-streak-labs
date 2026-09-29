// analytics.ts against the manual posthog-react-native mock (apps/mobile/__mocks__), with
// kv.install_id coming from the real db.ts on node:sqlite, as sync.test.ts does. Each case that
// needs a fresh client loads the module in an isolated registry, so the mock's `calls` and
// `violations` are read from that registry's copy.
/// <reference types="node" />

jest.mock('expo-sqlite', () => {
  const { DatabaseSync } = process.getBuiltinModule('node:sqlite');
  // One database for every module registry this file creates.
  const g = globalThis as { mockSqlite?: InstanceType<typeof DatabaseSync> };
  const sqlite = (g.mockSqlite ??= new DatabaseSync(':memory:'));
  return {
    openDatabaseSync: () => ({
      execSync: (sql: string) => sqlite.exec(sql),
      runSync: (sql: string, ...params: (string | number | null)[]) => {
        const r = sqlite.prepare(sql).run(...params);
        return { lastInsertRowId: Number(r.lastInsertRowid), changes: Number(r.changes) };
      },
      getFirstSync: (sql: string, ...params: (string | number | null)[]) => sqlite.prepare(sql).get(...params) ?? null,
      getAllSync: (sql: string, ...params: (string | number | null)[]) => sqlite.prepare(sql).all(...params),
      withTransactionSync: (task: () => void) => {
        sqlite.exec('BEGIN');
        try {
          task();
          sqlite.exec('COMMIT');
        } catch (e) {
          sqlite.exec('ROLLBACK');
          throw e;
        }
      },
    }),
  };
});

import { getKv, openDb } from '../src/db';

type Analytics = typeof import('../src/analytics');
type Mock = typeof import('../__mocks__/posthog-react-native');

const loaded: Mock[] = [];

/** A fresh analytics module and the mock it sees, with the project key set or unset. */
function load(key: string | undefined): { analytics: Analytics; mock: Mock } {
  if (key === undefined) delete process.env.EXPO_PUBLIC_POSTHOG_KEY;
  else process.env.EXPO_PUBLIC_POSTHOG_KEY = key;
  let analytics!: Analytics;
  let mock!: Mock;
  jest.isolateModules(() => {
    mock = require('posthog-react-native');
    analytics = require('../src/analytics');
  });
  loaded.push(mock);
  return { analytics, mock };
}

const ctorCalls = (mock: Mock) => mock.calls.filter((c) => c.method === 'constructor');
const captures = (mock: Mock) => mock.calls.filter((c) => c.method === 'capture').map((c) => c.args);

const EXPECTED_OPTIONS = {
  host: 'https://eu.i.posthog.com',
  bootstrap: { distinctId: expect.any(String), isIdentifiedId: false },
  personProfiles: 'always',
  captureAppLifecycleEvents: false,
  disableGeoip: true,
  preloadFeatureFlags: false,
  disableRemoteFeatureFlags: true,
  disableSurveys: true,
};

beforeAll(() => openDb());

afterAll(() => {
  // SC-005: analytics.ts swallows SDK errors, so a rule broken in the mock shows up only here.
  for (const mock of loaded) expect(mock.violations).toEqual([]);
});

describe('client construction (FR-016, FR-017, FR-018)', () => {
  it('is created once, lazily, disabled without a key, with the install id as distinct id', () => {
    const { analytics, mock } = load(undefined);
    expect(ctorCalls(mock)).toHaveLength(0);

    analytics.captureDayDone({ local_day: '2026-12-21', done_at: 1, time_zone: 'Europe/Berlin' });
    analytics.captureInstallLinked('L1');

    expect(ctorCalls(mock)).toHaveLength(1);
    const [apiKey, options] = ctorCalls(mock)[0].args as [string, Record<string, unknown>];
    expect(apiKey).toBe('disabled');
    expect(options).toEqual({ ...EXPECTED_OPTIONS, disabled: true });
    expect((options.bootstrap as { distinctId: string }).distinctId).toBe(getKv('install_id'));
    expect(Object.keys(options).sort()).toEqual([...Object.keys(EXPECTED_OPTIONS), 'disabled'].sort());
  });

  it('is enabled with the project key', () => {
    const { analytics, mock } = load('phc_test');
    analytics.captureInstallLinked('L1');
    const [apiKey, options] = ctorCalls(mock)[0].args as [string, Record<string, unknown>];
    expect(apiKey).toBe('phc_test');
    expect(options).toEqual({ ...EXPECTED_OPTIONS, disabled: false });
  });
});

describe('the four exports', () => {
  it('captureDayDone captures daily_session_done with exactly local_day, done_at and time_zone', () => {
    const { analytics, mock } = load(undefined);
    analytics.captureDayDone({ local_day: '2026-12-21', done_at: 1797840000000, time_zone: 'Europe/Berlin' });
    analytics.captureDayDone({ local_day: '2026-09-20', done_at: 1789891200000, time_zone: null });
    expect(captures(mock)).toEqual([
      ['daily_session_done', { local_day: '2026-12-21', done_at: 1797840000000, time_zone: 'Europe/Berlin' }],
      ['daily_session_done', { local_day: '2026-09-20', done_at: 1789891200000, time_zone: null }],
    ]);
  });

  it('captureInstallLinked captures install_linked with the learner id only', () => {
    const { analytics, mock } = load(undefined);
    analytics.captureInstallLinked('6f1c0b5e-2d7a-4c1e-9b0a-3f4e5d6c7b8a');
    expect(captures(mock)).toEqual([['install_linked', { learner_id: '6f1c0b5e-2d7a-4c1e-9b0a-3f4e5d6c7b8a' }]]);
  });

  it('flushAnalytics flushes and dropQueuedEvents clears the persisted queue', async () => {
    const { analytics, mock } = load(undefined);
    await analytics.flushAnalytics();
    analytics.dropQueuedEvents();
    expect(mock.calls.filter((c) => c.method !== 'constructor')).toEqual([
      { method: 'flush', args: [] },
      { method: 'setPersistedProperty', args: ['queue', null] },
    ]);
  });
});

describe('never throws (FR-019)', () => {
  it('swallows a throwing capture, flush and setPersistedProperty', async () => {
    const { analytics, mock } = load(undefined);
    const boom = () => {
      throw new Error('posthog down');
    };
    jest.spyOn(mock.default.prototype, 'capture').mockImplementation(boom);
    jest.spyOn(mock.default.prototype, 'flush').mockImplementation(async () => boom());
    jest.spyOn(mock.default.prototype, 'setPersistedProperty').mockImplementation(boom);
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});

    expect(() => analytics.captureDayDone({ local_day: '2026-12-21', done_at: 1, time_zone: null })).not.toThrow();
    expect(() => analytics.captureInstallLinked('L1')).not.toThrow();
    await expect(analytics.flushAnalytics()).resolves.toBeUndefined();
    expect(() => analytics.dropQueuedEvents()).not.toThrow();

    warn.mockRestore();
    jest.restoreAllMocks();
  });

  it('swallows a failing constructor', () => {
    const { analytics, mock } = load(undefined);
    // The client is built on first use; a constructor that throws must not reach the caller.
    const original = mock.default;
    const Throwing = function () {
      throw new Error('no storage available');
    } as unknown as typeof original;
    Object.defineProperty(mock, 'default', { value: Throwing, configurable: true });
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    expect(() => analytics.captureInstallLinked('L1')).not.toThrow();
    Object.defineProperty(mock, 'default', { value: original, configurable: true });
    warn.mockRestore();
  });
});
