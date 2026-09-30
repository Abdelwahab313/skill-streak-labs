// Mobile's binding of the store's sync engine: the deps it passes (API URL, version and platform
// headers, auth, the analytics hand-off, AppState) and onReachable over expo-network. The engine's
// own cases live in packages/store/test/sync.test.ts.
/// <reference types="node" />

jest.mock('expo-sqlite', () => {
  const { DatabaseSync } = process.getBuiltinModule('node:sqlite');
  const sqlite = new DatabaseSync(':memory:');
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

jest.mock('../src/auth', () => ({
  accessToken: jest.fn(async () => 'tok'),
  refresh: jest.fn(async () => false),
  signOut: jest.fn(async () => {}),
}));

// 005: the SDK never runs here; sync.ts only has to call these at the right moments.
jest.mock('../src/analytics', () => ({
  captureDayDone: jest.fn(),
  captureInstallLinked: jest.fn(),
  flushAnalytics: jest.fn(async () => {}),
  dropQueuedEvents: jest.fn(),
}));

const mockRemove = jest.fn();
jest.mock('expo-network', () => ({ addNetworkStateListener: jest.fn(() => ({ remove: mockRemove })) }));

import { AppState } from 'react-native';
import { addNetworkStateListener } from 'expo-network';
import { openDatabaseSync } from 'expo-sqlite';
import * as analytics from '../src/analytics';
import * as auth from '../src/auth';
import {
  UUID_SQL,
  answer,
  completeOnboarding,
  getActiveTracks,
  getKv,
  openDb,
  overrule,
  pendingBatch,
  recordFakeDoorTap,
  recordInvite,
  recordWorkDomain,
  replaceAll,
  saveSession,
  type ExportData,
} from '../src/db';
import { getSyncStatus, onReachable, stopSync, syncNow } from '../src/sync';
import app from '../app.json';

// The manual SDK mock (apps/mobile/__mocks__), the instance the registry hands to any importer.
const { violations } = jest.requireMock('posthog-react-native') as typeof import('../__mocks__/posthog-react-native');

const TZ = 'Europe/Berlin';
const DAY = '2026-09-28';
const noon = new Date('2026-09-28T10:00:00Z');
const raw = openDatabaseSync('skillstreak.db');
const API = 'http://api.test';

type Call = { url: string; method: string; headers: Record<string, string>; body: any };
let calls: Call[];
let replies: ((c: Call) => { status: number; body?: unknown })[];

function reply(status: number, body: unknown = {}) {
  return () => ({ status, body });
}

const fetchMock = jest.fn(async (url: string, init: { method?: string; headers: Record<string, string>; body?: string }) => {
  const call: Call = { url, method: init.method ?? 'GET', headers: init.headers, body: init.body ? JSON.parse(init.body) : undefined };
  calls.push(call);
  const next = replies.length > 1 ? replies.shift()! : replies[0];
  const { status, body } = next(call);
  return { ok: status >= 200 && status < 300, status, json: async () => body };
});

function setAppState(state: string) {
  Object.defineProperty(AppState, 'currentState', { value: state, writable: true, configurable: true });
}

function seed() {
  completeOnboarding([{ track: 'go', goal: 'refresh' }], noon, TZ);
  saveSession(DAY, ['go-a', 'go-b'], TZ);
  answer({ cardId: 'go-a', track: 'go', localDay: DAY, verdict: 'fail', selfGraded: false, msTaken: 1000, now: noon, timeZone: TZ, bundleVersion: 'b1' });
}

function unsynced() {
  const n = (t: string) => raw.getFirstSync<{ n: number }>(`SELECT count(*) AS n FROM ${t} WHERE synced = 0`)!.n;
  return { review: n('review'), session: n('session'), track_event: n('track_event') };
}

/** seed() plus the second answer, so the day is done at `noon`. */
function seedDone() {
  seed();
  expect(answer({ cardId: 'go-b', track: 'go', localDay: DAY, verdict: 'pass', selfGraded: false, msTaken: 1000, now: noon, timeZone: TZ, bundleVersion: 'b1' })!.done).toBe(true);
}

/** A done session written directly, as a day done before 005 (`event_captured` is set by migration 4 only for rows that predate it, so this one is uncaptured). */
function doneDay(day: string, doneAt: number, zone: string | null) {
  raw.runSync(
    `INSERT INTO session (uid, local_day, card_ids, created_at, done_at, time_zone, synced) VALUES (${UUID_SQL}, ?, '[]', ?, ?, ?, 0)`,
    day,
    doneAt,
    doneAt,
    zone,
  );
}

function installUnsynced() {
  return {
    days: raw.getFirstSync<{ n: number }>('SELECT count(*) AS n FROM session WHERE done_at IS NOT NULL AND install_synced = 0')!.n,
    signals: raw.getFirstSync<{ n: number }>('SELECT count(*) AS n FROM payer_signal WHERE synced = 0')!.n,
  };
}

const uncaptured = () => raw.getFirstSync<{ n: number }>('SELECT count(*) AS n FROM session WHERE done_at IS NOT NULL AND event_captured = 0')!.n;
const urls = () => calls.map((c) => c.url.slice(API.length));

beforeAll(() => {
  openDb();
  process.env.EXPO_PUBLIC_API_URL = API;
  global.fetch = fetchMock as unknown as typeof fetch;
});

afterAll(() => {
  // SC-005: nothing in this file may reach the SDK mock, let alone break its rules.
  expect(violations).toEqual([]);
});

beforeEach(() => {
  ['review', 'session', 'card_state', 'active_track', 'track_event', 'payer_signal'].forEach((t) => raw.runSync(`DELETE FROM ${t}`));
  raw.runSync(`DELETE FROM kv WHERE key <> 'install_id'`);
  raw.runSync(`INSERT INTO kv (key, value) VALUES ('learner_id', 'L1')`);
  calls = [];
  replies = [reply(200)];
  jest.clearAllMocks();
  (auth.accessToken as jest.Mock).mockResolvedValue('tok');
  setAppState('active');
});

afterEach(() => {
  stopSync();
  jest.useRealTimers();
});

describe('mobile sync adapter', () => {
  it('sends the contract batch with install id and headers, then marks rows synced', async () => {
    seed();
    await syncNow();

    expect(calls).toHaveLength(1);
    const c = calls[0];
    expect(c.url).toBe(`${API}/v1/sync`);
    expect(c.method).toBe('POST');
    expect(c.headers).toMatchObject({
      Authorization: 'Bearer tok',
      'Content-Type': 'application/json',
      'X-App-Version': app.expo.version,
      'X-Platform': 'ios',
    });
    expect(c.body.install_id).toBe(getKv('install_id'));
    expect(c.body.active_tracks).toEqual(getActiveTracks());
    expect(c.body.reviews).toHaveLength(1);
    expect(c.body.reviews[0]).toMatchObject({ card_id: 'go-a', track: 'go', local_day: DAY, verdict: 'fail', overruled: false, bundle_version: 'b1' });
    expect(c.body.sessions).toHaveLength(1);
    expect(c.body.track_events).toHaveLength(1);
    expect(c.body.time_zone).toBeUndefined();
    expect(unsynced()).toEqual({ review: 0, session: 0, track_event: 0 });
    expect(getSyncStatus()).toBe('ok');
  });

  it('does not retry while the app is in the background', async () => {
    jest.useFakeTimers();
    seed();
    replies = [reply(500)];
    await syncNow();
    setAppState('background');
    await jest.advanceTimersByTimeAsync(120_000);
    expect(calls).toHaveLength(1);
  });

  it('refreshes once on 401 unauthenticated, then asks to sign in again', async () => {
    seed();
    replies = [reply(401, { error: 'unauthenticated' })];
    await syncNow();
    expect(auth.refresh).toHaveBeenCalledTimes(1);
    expect(calls).toHaveLength(1);
    expect(getSyncStatus()).toBe('signin_again');

    (auth.refresh as jest.Mock).mockResolvedValueOnce(true);
    replies = [reply(401, { error: 'unauthenticated' }), reply(200)];
    calls = [];
    await syncNow();
    expect(calls).toHaveLength(2);
    expect(getSyncStatus()).toBe('ok');
  });

  it('captures each uncaptured done day once, then posts the install batch without a token, then the learner batch', async () => {
    seedDone();
    recordFakeDoorTap('pro');
    recordInvite('team', 'a@b.example');
    recordWorkDomain('acme.example');
    await syncNow();

    expect(analytics.captureDayDone).toHaveBeenCalledTimes(1);
    expect(analytics.captureDayDone).toHaveBeenCalledWith({ local_day: DAY, done_at: noon.getTime(), time_zone: TZ });
    expect(uncaptured()).toBe(0);

    expect(urls()).toEqual(['/v1/install/sync', '/v1/sync']);
    const c = calls[0];
    expect(c.method).toBe('POST');
    expect(c.headers).toEqual({ 'Content-Type': 'application/json', 'X-App-Version': app.expo.version, 'X-Platform': 'ios' });
    expect(c.body).toEqual({
      install_id: getKv('install_id'),
      days: [{ local_day: DAY, done_at: noon.getTime(), time_zone: TZ }],
      signals: [
        { id: expect.any(String), kind: 'fake_door_tap', door: 'pro', at: expect.any(Number) },
        { id: expect.any(String), kind: 'fake_door_invite', door: 'team', email: 'a@b.example', at: expect.any(Number) },
        { id: expect.any(String), kind: 'work_domain', domain: 'acme.example', at: expect.any(Number) },
      ],
    });
    expect(calls[1].headers.Authorization).toBe('Bearer tok');
    expect(installUnsynced()).toEqual({ days: 0, signals: 0 });
    expect(unsynced()).toEqual({ review: 0, session: 0, track_event: 0 });
    expect(getSyncStatus()).toBe('ok');
    expect(analytics.captureInstallLinked).not.toHaveBeenCalled();
  });

  it('onReachable fires when the internet comes back, and unsubscribes', () => {
    const listener = jest.fn();
    const off = onReachable(listener);
    const emit = (addNetworkStateListener as jest.Mock).mock.calls[0][0] as (e: { isInternetReachable?: boolean }) => void;
    emit({ isInternetReachable: true });
    emit({ isInternetReachable: false });
    emit({ isInternetReachable: true });
    expect(listener).toHaveBeenCalledTimes(1);
    off();
    expect(mockRemove).toHaveBeenCalledTimes(1);
  });
});
