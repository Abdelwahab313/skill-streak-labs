// sync.ts against a real SQLite (node:sqlite behind the expo-sqlite sync API, as in
// db.test.ts), with fetch and the auth module mocked.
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

import { AppState } from 'react-native';
import { openDatabaseSync } from 'expo-sqlite';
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
  saveSession,
  type ExportData,
} from '../src/db';
import {
  decideAfterSignIn,
  deleteAccount,
  deleteData,
  getSyncStatus,
  noteTimeZone,
  putMe,
  restore,
  stopSync,
  syncNow,
} from '../src/sync';
import app from '../app.json';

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

beforeAll(() => {
  openDb();
  process.env.EXPO_PUBLIC_API_URL = API;
  global.fetch = fetchMock as unknown as typeof fetch;
});

beforeEach(() => {
  ['review', 'session', 'card_state', 'active_track', 'track_event'].forEach((t) => raw.runSync(`DELETE FROM ${t}`));
  raw.runSync(`DELETE FROM kv WHERE key <> 'install_id'`);
  calls = [];
  replies = [reply(200)];
  jest.clearAllMocks();
  setAppState('active');
});

afterEach(() => {
  stopSync();
  jest.useRealTimers();
});

describe('syncNow', () => {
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

  it('does nothing when signed out', async () => {
    seed();
    (auth.accessToken as jest.Mock).mockResolvedValueOnce(null);
    await syncNow();
    expect(calls).toHaveLength(0);
    expect(unsynced().review).toBe(1);
  });

  it('keeps rows unsynced when the upload fails', async () => {
    seed();
    replies = [reply(400, { error: 'bad_request' })];
    await syncNow();
    expect(unsynced()).toEqual({ review: 1, session: 1, track_event: 1 });
  });

  it('leaves a review overruled between read and 200 unsynced', async () => {
    seed();
    replies = [
      () => {
        const id = raw.getFirstSync<{ id: number }>('SELECT id FROM review')!.id;
        expect(overrule(id, 'typed', new Date(noon.getTime() + 1000))).toBe(true);
        return { status: 200, body: {} };
      },
    ];
    await syncNow();
    expect(calls[0].body.reviews[0].overruled).toBe(false);
    expect(raw.getFirstSync<{ overruled: number; synced: number }>('SELECT overruled, synced FROM review')).toEqual({ overruled: 1, synced: 0 });
    expect(unsynced().session).toBe(0);
  });

  it('runs one sync at a time', async () => {
    seed();
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    fetchMock.mockImplementationOnce(async (url, init) => {
      calls.push({ url, method: init.method ?? 'GET', headers: init.headers, body: JSON.parse(init.body!) });
      await gate;
      return { ok: true, status: 200, json: async () => ({}) };
    });
    const first = syncNow();
    await syncNow();
    release();
    await first;
    expect(calls).toHaveLength(1);
  });

  it('loops while a full batch of 500 was sent', async () => {
    for (let i = 0; i < 600; i++) {
      raw.runSync(
        `INSERT INTO track_event (uid, kind, track, old_goal, new_goal, at, local_day, synced) VALUES (${UUID_SQL}, 'goal_change', 'go', 'learn', 'refresh', ?, ?, 0)`,
        i,
        DAY,
      );
    }
    await syncNow();
    expect(calls.map((c) => c.body.track_events.length)).toEqual([500, 100]);
    expect(unsynced().track_event).toBe(0);
  });

  it('retries a 5xx with back-off 5 s, 15 s, 60 s, then every 60 s', async () => {
    jest.useFakeTimers();
    seed();
    replies = [reply(503, { error: 'server_error' })];
    await syncNow();
    expect(calls).toHaveLength(1);
    expect(getSyncStatus()).toBe('retrying');

    await jest.advanceTimersByTimeAsync(4_999);
    expect(calls).toHaveLength(1);
    await jest.advanceTimersByTimeAsync(1);
    expect(calls).toHaveLength(2);
    await jest.advanceTimersByTimeAsync(15_000);
    expect(calls).toHaveLength(3);
    await jest.advanceTimersByTimeAsync(60_000);
    expect(calls).toHaveLength(4);
    await jest.advanceTimersByTimeAsync(60_000);
    expect(calls).toHaveLength(5);

    replies = [reply(200)];
    await jest.advanceTimersByTimeAsync(60_000);
    expect(calls).toHaveLength(6);
    expect(unsynced().review).toBe(0);
    await jest.advanceTimersByTimeAsync(600_000);
    expect(calls).toHaveLength(6);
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

  it('halves the batch on 413 and retries', async () => {
    for (let i = 0; i < 300; i++) {
      raw.runSync(
        `INSERT INTO track_event (uid, kind, track, old_goal, new_goal, at, local_day, synced) VALUES (${UUID_SQL}, 'goal_change', 'go', 'learn', 'refresh', ?, ?, 0)`,
        i,
        DAY,
      );
    }
    replies = [reply(413, { error: 'too_large' }), reply(200)];
    await syncNow();
    expect(calls.map((c) => c.body.track_events.length)).toEqual([300, 250, 50]);
    expect(unsynced().track_event).toBe(0);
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

  it('signs out and keeps local data on 401 account_gone', async () => {
    seed();
    replies = [reply(401, { error: 'account_gone' })];
    await syncNow();
    expect(auth.signOut).toHaveBeenCalledTimes(1);
    expect(unsynced()).toEqual({ review: 1, session: 1, track_event: 1 });
    expect(raw.getFirstSync<{ n: number }>('SELECT count(*) AS n FROM review')!.n).toBe(1);
  });

  it('stops syncing on 426 and flags "update the app"', async () => {
    seed();
    replies = [reply(426, { error: 'app_too_old' })];
    await syncNow();
    expect(getSyncStatus()).toBe('update_required');
    await syncNow();
    expect(calls).toHaveLength(1);
  });

  it('sends time_zone only while kv.tz differs from kv.tz_sent, and records it after 200', async () => {
    seed();
    noteTimeZone('Europe/Berlin', noon);
    expect(getKv('tz')).toBe('Europe/Berlin');
    expect(getKv('tz_since')).toBe(String(noon.getTime()));
    await syncNow();
    expect(calls[0].body.time_zone).toEqual({ zone: 'Europe/Berlin', since: noon.getTime() });
    expect(getKv('tz_sent')).toBe('Europe/Berlin');

    noteTimeZone('Europe/Berlin', new Date(noon.getTime() + 1000));
    expect(getKv('tz_since')).toBe(String(noon.getTime()));
    raw.runSync('UPDATE review SET synced = 0');
    await syncNow();
    expect(calls[1].body.time_zone).toBeUndefined();

    const later = new Date(noon.getTime() + 86_400_000);
    noteTimeZone('America/New_York', later);
    replies = [reply(500)];
    await syncNow();
    expect(calls[2].body.time_zone).toEqual({ zone: 'America/New_York', since: later.getTime() });
    expect(getKv('tz_sent')).toBe('Europe/Berlin');
  });
});

describe('decideAfterSignIn (plan.md "After sign-in")', () => {
  const me = (days: number, tracks: string[]) => ({ learner_id: 'L1', summary: { days_done: days, active_tracks: tracks } });

  it('uploads when the server holds nothing', () => {
    expect(decideAfterSignIn(true, me(0, []), null)).toBe('upload');
    expect(decideAfterSignIn(false, me(0, []), 'L2')).toBe('upload');
  });

  it('uploads when the server has data and the phone last signed in as this learner', () => {
    expect(decideAfterSignIn(true, me(3, ['go']), 'L1')).toBe('upload');
  });

  it('restores when the phone has nothing and the server has data', () => {
    expect(decideAfterSignIn(false, me(3, ['go']), null)).toBe('restore');
  });

  it('asks which to keep when both hold data from different or unknown learners', () => {
    expect(decideAfterSignIn(true, me(3, ['go']), 'L2')).toBe('keep_which');
    expect(decideAfterSignIn(true, me(0, ['go']), null)).toBe('keep_which');
  });
});

describe('account calls', () => {
  it('putMe sends the install id and returns the learner and summary', async () => {
    replies = [reply(200, { learner_id: 'L1', summary: { days_done: 2, active_tracks: ['go'] } })];
    const me = await putMe();
    expect(calls[0]).toMatchObject({ url: `${API}/v1/me`, method: 'PUT', body: { install_id: getKv('install_id') } });
    expect(me).toEqual({ learner_id: 'L1', summary: { days_done: 2, active_tracks: ['go'] } });
  });

  it('restore of the fixture export gives its card states, tracks and done days', async () => {
    const fs = process.getBuiltinModule('node:fs');
    const fx = JSON.parse(fs.readFileSync(`${__dirname}/../../../api/testdata/history-30d.json`, 'utf8'));
    type Row = Record<string, any>;
    const exp: ExportData = {
      time_zone: fx.zones.at(-1).zone,
      active_tracks: fx.active_tracks,
      reviews: fx.reviews.map((r: Row) => ({
        id: r.uid, card_id: r.card_id, track: r.track, local_day: r.local_day, answered_at: r.answered_at,
        verdict: r.verdict, overruled: r.overruled === 1, overruled_at: r.overruled_at, self_graded: r.self_graded === 1,
        ms_taken: r.ms_taken, bundle_version: r.bundle_version,
      })),
      sessions: fx.sessions.map((x: Row) => ({
        id: x.uid, local_day: x.local_day, card_ids: JSON.parse(x.card_ids), created_at: x.created_at, done_at: x.done_at, time_zone: x.time_zone,
      })),
      track_events: fx.track_events.map(({ uid, ...e }: Row) => ({ id: uid, ...e })),
    };
    seed();
    replies = [reply(200, exp)];
    await restore('L1');

    expect(calls[0]).toMatchObject({ url: `${API}/v1/me/export`, method: 'GET' });
    const states = raw.getAllSync<{ card_id: string; track: string; due: number; fsrs: string }>('SELECT * FROM card_state');
    expect(Object.fromEntries(states.map(({ card_id, ...rest }) => [card_id, rest]))).toEqual(fx.expected.card_states);
    expect(getActiveTracks()).toEqual(fx.active_tracks);
    const done = raw.getAllSync<{ local_day: string }>('SELECT local_day FROM session WHERE done_at IS NOT NULL ORDER BY 1');
    expect(done.map((d) => d.local_day)).toEqual(fx.expected.done_days);
    expect(pendingBatch(10_000)).toEqual({ reviews: [], sessions: [], track_events: [] });
    expect(getKv('learner_id')).toBe('L1');
  });

  it('deleteData calls DELETE /v1/me/data', async () => {
    replies = [reply(204)];
    await deleteData();
    expect(calls[0]).toMatchObject({ url: `${API}/v1/me/data`, method: 'DELETE' });
  });

  it('deleteAccount calls DELETE /v1/me and throws on 502 so the caller can retry', async () => {
    replies = [reply(502, { error: 'server_error' })];
    await expect(deleteAccount()).rejects.toThrow();
    replies = [reply(204)];
    await deleteAccount();
    expect(calls.map((c) => [c.method, c.url])).toEqual([
      ['DELETE', `${API}/v1/me`],
      ['DELETE', `${API}/v1/me`],
    ]);
  });
});
