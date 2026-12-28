// The sync engine against a real SQLite (node:sqlite through the store's bound handle), with fetch,
// auth and the analytics hand-off injected through SyncDeps.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { bind } from '../src/sqlite';
import { createSync, noteTimeZone } from '../src/sync';
import { openNodeDb } from './nodeSqlite';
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
  heldXp,
  replaceAll,
  saveSession,
  settleXp,
  xpShown,
  type ExportData,
} from '../src/db';

const raw = openNodeDb();
bind(raw);

const VERSION = '1.0.0';
let foreground = true;
const auth = {
  accessToken: vi.fn(async (): Promise<string | null> => 'tok'),
  refresh: vi.fn(async () => false),
  signOut: vi.fn(async () => {}),
};
const analytics = { captureDayDone: vi.fn(), captureInstallLinked: vi.fn() };

// The manual SDK mock (apps/mobile/__mocks__), the instance the registry hands to any importer.

const TZ = 'Europe/Berlin';
const DAY = '2026-09-28';
const noon = new Date('2026-09-28T10:00:00Z');
const API = 'http://api.test';

type Call = { url: string; method: string; headers: Record<string, string>; body: any };
let calls: Call[];
let replies: ((c: Call) => { status: number; body?: unknown })[];

function reply(status: number, body: unknown = {}) {
  return () => ({ status, body });
}

const fetchMock = vi.fn(async (url: string, init: { method?: string; headers: Record<string, string>; body?: string }) => {
  const call: Call = { url, method: init.method ?? 'GET', headers: init.headers, body: init.body ? JSON.parse(init.body) : undefined };
  calls.push(call);
  const next = replies.length > 1 ? replies.shift()! : replies[0];
  const { status, body } = next(call);
  return { ok: status >= 200 && status < 300, status, json: async () => body };
});

const { syncNow, getSyncStatus, stopSync, onSynced, putMe, restore, deleteData, deleteAccount } = createSync({
  fetch: (url, init) => fetchMock(url, init),
  apiUrl: API,
  auth,
  version: VERSION,
  platform: 'ios',
  isForeground: () => foreground,
  captureDayDone: (day) => analytics.captureDayDone(day),
  warn: (message, ...rest) => console.warn(message, ...rest),
});

function setAppState(state: string) {
  foreground = state === 'active';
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
});

beforeEach(() => {
  ['review', 'session', 'card_state', 'active_track', 'track_event', 'payer_signal'].forEach((t) => raw.runSync(`DELETE FROM ${t}`));
  raw.runSync(`DELETE FROM kv WHERE key <> 'install_id'`);
  // A signed-in install is linked (003 "After sign-in"); the unlinked case has its own test.
  raw.runSync(`INSERT INTO kv (key, value) VALUES ('learner_id', 'L1')`);
  calls = [];
  replies = [reply(200)];
  vi.clearAllMocks();
  (auth.accessToken as Mock).mockResolvedValue('tok');
  setAppState('active');
});

afterEach(() => {
  stopSync();
  vi.useRealTimers();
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
      'X-App-Version': VERSION,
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

  it('uploads the install records but not the learner batch when signed out', async () => {
    seedDone();
    (auth.accessToken as Mock).mockResolvedValue(null);
    await syncNow();
    expect(urls()).toEqual(['/v1/install/sync']);
    expect(calls[0].headers.Authorization).toBeUndefined();
    expect(unsynced().review).toBe(2);
    expect(installUnsynced()).toEqual({ days: 0, signals: 0 });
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
    vi.useFakeTimers();
    seed();
    replies = [reply(503, { error: 'server_error' })];
    await syncNow();
    expect(calls).toHaveLength(1);
    expect(getSyncStatus()).toBe('retrying');

    await vi.advanceTimersByTimeAsync(4_999);
    expect(calls).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(calls).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(15_000);
    expect(calls).toHaveLength(3);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(calls).toHaveLength(4);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(calls).toHaveLength(5);

    replies = [reply(200)];
    await vi.advanceTimersByTimeAsync(60_000);
    expect(calls).toHaveLength(6);
    expect(unsynced().review).toBe(0);
    await vi.advanceTimersByTimeAsync(600_000);
    expect(calls).toHaveLength(6);
  });

  it('does not retry while the app is in the background', async () => {
    vi.useFakeTimers();
    seed();
    replies = [reply(500)];
    await syncNow();
    setAppState('background');
    await vi.advanceTimersByTimeAsync(120_000);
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

    (auth.refresh as Mock).mockResolvedValueOnce(true);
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

describe('linking (003 plan.md "After sign-in")', () => {
  it('a device with a session but no linked learner sends no learner batch, only the install records', async () => {
    raw.runSync(`DELETE FROM kv WHERE key = 'learner_id'`);
    seedDone();
    await syncNow();
    expect(urls()).toEqual(['/v1/install/sync']);
    expect(unsynced().review).toBe(2);
    expect(getSyncStatus()).toBe('ok');
  });

  const jwt = (sub: string) => `h.${Buffer.from(JSON.stringify({ sub })).toString('base64url')}.s`;
  const me = (learner: string) => reply(200, { learner_id: learner, summary: { days_done: 3, active_tracks: ['k8s'] } });

  it('after sign-out and sign-in to another account, nothing reaches that account before putMe links it', async () => {
    (auth.accessToken as Mock).mockResolvedValue(jwt('sub-a'));
    replies = [me('L1')];
    await putMe();
    seedDone();
    (auth.accessToken as Mock).mockResolvedValue(jwt('sub-b'));
    calls = [];
    replies = [reply(200)];
    await syncNow();
    expect(urls()).toEqual(['/v1/install/sync']);
    expect(unsynced().review).toBe(2);
  });

  it('while the learner chooses which data to keep, the new account receives no batch; after the choice it does', async () => {
    seedDone();
    (auth.accessToken as Mock).mockResolvedValue(jwt('sub-b'));
    replies = [me('L2')];
    await putMe();
    calls = [];
    replies = [reply(200)];
    await syncNow();
    expect(urls()).toEqual(['/v1/install/sync']);
    expect(unsynced().review).toBe(2);

    raw.runSync(`UPDATE kv SET value = 'L2' WHERE key = 'learner_id'`);
    calls = [];
    await syncNow();
    expect(urls()).toContain('/v1/sync');
    expect(unsynced().review).toBe(0);
  });

  it('signing in again to the same account keeps syncing', async () => {
    (auth.accessToken as Mock).mockResolvedValue(jwt('sub-a'));
    replies = [me('L1')];
    await putMe();
    seedDone();
    calls = [];
    replies = [reply(200)];
    await syncNow();
    expect(urls()).toEqual(['/v1/install/sync', '/v1/sync']);
  });
});

describe('install upload and events (005 FR-003, FR-017, FR-021)', () => {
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
    expect(c.headers).toEqual({ 'Content-Type': 'application/json', 'X-App-Version': VERSION, 'X-Platform': 'ios' });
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

  it('skips the install call when nothing is pending', async () => {
    seed();
    await syncNow();
    expect(urls()).toEqual(['/v1/sync']);
    expect(analytics.captureDayDone).not.toHaveBeenCalled();
  });

  it('captures a day only once across repeated syncs (FR-017)', async () => {
    seedDone();
    await syncNow();
    await syncNow();
    raw.runSync('UPDATE review SET synced = 0');
    await syncNow();
    expect(analytics.captureDayDone).toHaveBeenCalledTimes(1);
    expect(urls()).toEqual(['/v1/install/sync', '/v1/sync', '/v1/sync', '/v1/sync']);
  });

  it('keeps uploading after sign-out, and a new done day is captured and sent', async () => {
    (auth.accessToken as Mock).mockResolvedValue(null);
    doneDay('2026-09-20', 1000, TZ);
    await syncNow();
    expect(urls()).toEqual(['/v1/install/sync']);
    doneDay('2026-09-21', 2000, TZ);
    await syncNow();
    expect(urls()).toEqual(['/v1/install/sync', '/v1/install/sync']);
    expect(calls[1].body.days).toEqual([{ local_day: '2026-09-21', done_at: 2000, time_zone: TZ }]);
    expect(analytics.captureDayDone).toHaveBeenCalledTimes(2);
    expect(installUnsynced()).toEqual({ days: 0, signals: 0 });
    expect(getSyncStatus()).toBe('ok');
  });

  it('a 200 marks only the rows that were sent', async () => {
    doneDay('2026-09-20', 1000, TZ);
    recordFakeDoorTap('pro');
    replies = [
      (c) => {
        if (c.url.endsWith('/v1/install/sync')) {
          // Done and tapped while the request was in flight.
          doneDay('2026-09-21', 2000, TZ);
          recordFakeDoorTap('team');
        }
        return { status: 200, body: {} };
      },
    ];
    await syncNow();
    expect(calls[0].body.days).toHaveLength(1);
    expect(calls[0].body.signals).toHaveLength(1);
    expect(raw.getAllSync<{ local_day: string; install_synced: number }>('SELECT local_day, install_synced FROM session ORDER BY local_day')).toEqual([
      { local_day: '2026-09-20', install_synced: 1 },
      { local_day: '2026-09-21', install_synced: 0 },
    ]);
    expect(raw.getAllSync<{ door: string; synced: number }>('SELECT door, synced FROM payer_signal ORDER BY at, rowid')).toEqual([
      { door: 'pro', synced: 1 },
      { door: 'team', synced: 0 },
    ]);
  });

  it('halves the install batch on 413 and retries', async () => {
    for (let i = 0; i < 300; i++) doneDay(`2025-${String(1 + Math.floor(i / 28)).padStart(2, '0')}-${String(1 + (i % 28)).padStart(2, '0')}`, 1000 + i, TZ);
    replies = [reply(413, { error: 'too_large' }), reply(200)];
    await syncNow();
    expect(urls()).toEqual(['/v1/install/sync', '/v1/install/sync', '/v1/install/sync', '/v1/sync']);
    expect(calls.slice(0, 3).map((c) => c.body.days.length)).toEqual([300, 250, 50]);
    expect(installUnsynced().days).toBe(0);
    expect(analytics.captureDayDone).toHaveBeenCalledTimes(300);
  });

  it('retries a 5xx on the install upload with the 003 back-off, before the learner batch', async () => {
    vi.useFakeTimers();
    seedDone();
    replies = [reply(503, { error: 'server_error' })];
    await syncNow();
    expect(urls()).toEqual(['/v1/install/sync']);
    expect(getSyncStatus()).toBe('retrying');
    expect(installUnsynced().days).toBe(1);
    expect(unsynced().review).toBe(2);

    await vi.advanceTimersByTimeAsync(5_000);
    expect(urls()).toEqual(['/v1/install/sync', '/v1/install/sync']);

    replies = [reply(200)];
    await vi.advanceTimersByTimeAsync(15_000);
    expect(urls()).toEqual(['/v1/install/sync', '/v1/install/sync', '/v1/install/sync', '/v1/sync']);
    expect(getSyncStatus()).toBe('ok');
    expect(installUnsynced().days).toBe(0);
    expect(unsynced().review).toBe(0);
  });

  it('stops on 426 from the install upload and flags "update the app"', async () => {
    seedDone();
    replies = [reply(426, { error: 'app_too_old' })];
    await syncNow();
    expect(urls()).toEqual(['/v1/install/sync']);
    expect(getSyncStatus()).toBe('update_required');
    await syncNow();
    expect(urls()).toEqual(['/v1/install/sync']);
  });

  it('a 400 on the install upload leaves its rows unsent and still runs the learner batch', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    seedDone();
    replies = [(c) => (c.url.endsWith('/v1/install/sync') ? { status: 400, body: { error: 'bad_request' } } : { status: 200, body: {} })];
    await syncNow();
    expect(urls()).toEqual(['/v1/install/sync', '/v1/sync']);
    expect(installUnsynced().days).toBe(1);
    expect(unsynced()).toEqual({ review: 0, session: 0, track_event: 0 });
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('a network failure on the install upload schedules a retry and skips the learner batch', async () => {
    vi.useFakeTimers();
    seedDone();
    fetchMock.mockRejectedValueOnce(new TypeError('Network request failed'));
    await syncNow();
    expect(calls).toHaveLength(0);
    expect(getSyncStatus()).toBe('retrying');
    await vi.advanceTimersByTimeAsync(5_000);
    expect(urls()).toEqual(['/v1/install/sync', '/v1/sync']);
  });

  it('neither captures nor uploads restored sessions (replaceAll)', async () => {
    const data: ExportData = {
      time_zone: TZ,
      active_tracks: [{ track: 'go', goal: 'refresh', position: 0 }],
      reviews: [],
      sessions: [
        { id: '00000000-0000-4000-8000-000000000001', local_day: '2026-09-20', card_ids: [], created_at: 1, done_at: 1000, time_zone: TZ },
        { id: '00000000-0000-4000-8000-000000000002', local_day: '2026-09-21', card_ids: [], created_at: 2, done_at: 2000, time_zone: null },
      ],
      track_events: [],
    };
    replaceAll(data, 'L1');
    await syncNow();
    expect(analytics.captureDayDone).not.toHaveBeenCalled();
    expect(urls()).toEqual(['/v1/sync']);
  });

  it('sends a pre-003 done session with time_zone null', async () => {
    doneDay('2026-09-20', 1000, null);
    await syncNow();
    expect(analytics.captureDayDone).toHaveBeenCalledWith({ local_day: '2026-09-20', done_at: 1000, time_zone: null });
    expect(calls[0].body.days).toEqual([{ local_day: '2026-09-20', done_at: 1000, time_zone: null }]);
  });

  it('SC-004 device half: 4 unsigned done days are captured once and sent in one batch, and sign-in adds no second capture', async () => {
    (auth.accessToken as Mock).mockResolvedValue(null);
    const days = ['2026-09-21', '2026-09-22', '2026-09-23', '2026-09-24'];
    days.forEach((d, i) => doneDay(d, 1000 + i, TZ));
    await syncNow();
    expect(analytics.captureDayDone).toHaveBeenCalledTimes(4);
    expect(urls()).toEqual(['/v1/install/sync']);
    expect(calls[0].body.days.map((d: { local_day: string }) => d.local_day)).toEqual(days);
    expect(installUnsynced().days).toBe(0);

    (auth.accessToken as Mock).mockResolvedValue('tok');
    await syncNow();
    expect(analytics.captureDayDone).toHaveBeenCalledTimes(4);
    expect(urls()).toEqual(['/v1/install/sync', '/v1/sync']);
    expect(calls[1].body.sessions.map((s: { local_day: string }) => s.local_day)).toEqual(days);
  });
});

describe('streak and reminder (004 FR-002, FR-012)', () => {
  const STREAK = { days: 4, freezes: 1, longest: 9, last_done_day: DAY, extended_today: true };
  const setKvRaw = (key: string, value: string) => raw.runSync('INSERT OR REPLACE INTO kv (key, value) VALUES (?, ?)', key, value);

  it('sends the push token with platform and zone on the install route until the server confirms it', async () => {
    (auth.accessToken as Mock).mockResolvedValue(null);
    setKvRaw('push_token', 'ExponentPushToken[abc]');
    noteTimeZone(TZ, noon);
    await syncNow();
    expect(urls()).toEqual(['/v1/install/sync']);
    expect(calls[0].body).toEqual({ install_id: getKv('install_id'), days: [], signals: [], push: { token: 'ExponentPushToken[abc]', platform: 'ios', time_zone: TZ } });
    expect(getKv('push_token_sent')).toBe('ExponentPushToken[abc]');
    expect(getKv('push_tz_sent')).toBe(TZ);

    await syncNow();
    expect(calls).toHaveLength(1);

    noteTimeZone('America/New_York', new Date(noon.getTime() + 1000));
    await syncNow();
    expect(calls[1].body.push).toEqual({ token: 'ExponentPushToken[abc]', platform: 'ios', time_zone: 'America/New_York' });
  });

  it('keeps the token unconfirmed when the install route fails, and sends no push without a zone', async () => {
    (auth.accessToken as Mock).mockResolvedValue(null);
    setKvRaw('push_token', 'ExponentPushToken[abc]');
    await syncNow();
    expect(calls).toHaveLength(0);
    noteTimeZone(TZ, noon);
    replies = [reply(400, { error: 'bad_request' })];
    await syncNow();
    expect(getKv('push_token_sent')).toBeNull();
  });

  it('sends a reminder change once, stores the server streak, and adopts the server setting when nothing is pending', async () => {
    seed();
    setKvRaw('reminder_on', '0');
    setKvRaw('reminder_minute', '450');
    setKvRaw('reminder_dirty', '1');
    replies = [reply(200, { streak: STREAK, reminder: { on: false, minute: 450 } })];
    await syncNow();
    expect(calls[0].body.reminder).toEqual({ on: false, minute: 450 });
    expect(getKv('reminder_dirty')).toBe('0');
    expect(JSON.parse(getKv('streak_server')!)).toEqual(STREAK);

    raw.runSync('UPDATE review SET synced = 0');
    replies = [reply(200, { streak: { ...STREAK, days: 5 }, reminder: { on: true, minute: 1260 } })];
    await syncNow();
    expect(calls[1].body.reminder).toBeUndefined();
    expect(getKv('reminder_on')).toBe('1');
    expect(getKv('reminder_minute')).toBe('1260');
    expect(JSON.parse(getKv('streak_server')!).days).toBe(5);
  });

  it('keeps a reminder change made while the upload was in flight', async () => {
    seed();
    setKvRaw('reminder_minute', '450');
    setKvRaw('reminder_dirty', '1');
    replies = [
      () => {
        setKvRaw('reminder_minute', '480');
        return { status: 200, body: { streak: STREAK, reminder: { on: true, minute: 450 } } };
      },
    ];
    await syncNow();
    expect(getKv('reminder_minute')).toBe('480');
    expect(getKv('reminder_dirty')).toBe('1');
  });

  it('putMe stores the server streak and the reminder setting', async () => {
    replies = [reply(200, { learner_id: 'L1', summary: { days_done: 2, active_tracks: ['go'], streak: STREAK, reminder: { on: true, minute: 1200 } } })];
    await putMe();
    expect(JSON.parse(getKv('streak_server')!)).toEqual(STREAK);
    expect(getKv('reminder_minute')).toBe('1200');
  });

  it('onSynced listeners run after every sync, and unsubscribe', async () => {
    const listener = vi.fn();
    const off = onSynced(listener);
    await syncNow();
    expect(listener).toHaveBeenCalledTimes(1);
    off();
    await syncNow();
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

// decideAfterSignIn moved to packages/app (011 T016); its cases are in packages/app/test/screens.test.ts.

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

  it('uploads no XP, and a restore keeps the figure already shown while its passes wait (016 AC-46)', async () => {
    completeOnboarding([{ track: 'go', goal: 'refresh' }], noon, TZ);
    saveSession(DAY, ['go-a', 'go-b'], TZ);
    const at = { track: 'go', localDay: DAY, selfGraded: false, msTaken: 1000, now: noon, timeZone: TZ, bundleVersion: 'b1' };
    answer({ ...at, cardId: 'go-a', verdict: 'fail', difficulty: 4 });
    answer({ ...at, cardId: 'go-b', verdict: 'pass', difficulty: 4 });
    const exp: ExportData = { ...pendingBatch(100), active_tracks: getActiveTracks(), time_zone: TZ };
    await syncNow();
    expect(JSON.stringify(calls[0].body)).not.toMatch(/xp/i);

    replies = [reply(200, exp)];
    await restore('L1');
    expect(xpShown()).toEqual({ byTrack: { go: 5 }, total: 5 });
    const held = heldXp();
    expect(held.map((h) => h.cardId)).toEqual(['go-b']);
    settleXp([{ id: held[0].id, xp: 2 }]);
    expect(xpShown()).toEqual({ byTrack: { go: 5 }, total: 5 });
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
