// Runs db.ts against a real SQLite (Node's built-in node:sqlite) bound through the store's
// five-method handle, so the SQL and the transaction logic are exercised for real.

import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { openNodeDb } from './nodeSqlite';
import { bind } from '../src/sqlite';
import { dayXp, outline, replay, schedule, settleXp as settledXp, type Bundle, type Card } from 'core';
import {
  UUID_SQL,
  addTrack,
  answer,
  completeOnboarding,
  dayRecords,
  getActiveTracks,
  getCardStates,
  getReviews,
  getSession,
  getKv,
  getTrackEvents,
  hasLocalData,
  heldXp,
  localSummary,
  markAllUnsynced,
  markCaptured,
  markInstallSynced,
  wipeLocal,
  markSynced,
  openDb,
  pendingBatch,
  pendingInstallBatch,
  recordFakeDoorTap,
  recordInvite,
  recordWorkDomain,
  replaceAll,
  setKv,
  type ExportData,
  overrule,
  removeTrack,
  saveSession,
  setGoal,
  settleXp,
  uncapturedDoneDays,
  xpRows,
  xpShown,
} from '../src/db';

const TZ = 'Europe/Berlin';
const DAY = '2026-09-27';
const noon = new Date('2026-09-27T10:00:00Z'); // 12:00 in Berlin (CEST)
const base = { track: 'go', localDay: DAY, selfGraded: false, msTaken: 1500, timeZone: TZ, bundleVersion: 'b1' } as const;
const raw = openNodeDb();
bind(raw);
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

beforeAll(() => openDb());

describe('db', () => {
  it('localSummary has no last day before any answer (014 FR-051)', () => {
    expect(localSummary()).toEqual({ daysDone: 0, activeTracks: [], lastDay: null });
  });

  it('starts with no active track and returns one once written', () => {
    expect(getActiveTracks()).toEqual([]);
    raw.execSync(`INSERT INTO active_track VALUES ('go', 'refresh', 0)`);
    expect(getActiveTracks()).toEqual([{ track: 'go', goal: 'refresh', position: 0 }]);
  });

  it('saves and reads back a session', () => {
    expect(getSession(DAY)).toBeNull();
    saveSession(DAY, ['a', 'b'], TZ);
    expect(getSession(DAY)).toMatchObject({ localDay: DAY, cardIds: ['a', 'b'], doneAt: null });
  });

  it('records a first answer with a null card_before and creates card_state', () => {
    const r = answer({ ...base, cardId: 'a', verdict: 'fail', now: noon });
    expect(r).toEqual({ reviewId: 1, done: false });

    const reviews = getReviews(DAY);
    expect(reviews).toHaveLength(1);
    expect(reviews[0]).toMatchObject({ cardId: 'a', verdict: 'fail', overruled: false, selfGraded: false, cardBefore: null });

    const state = getCardStates().get('a')!;
    expect(state.due).toBeGreaterThan(noon.getTime());
    expect(JSON.parse(state.fsrs).due).toBe(new Date(state.due).toISOString());
    expect(getSession(DAY)!.doneAt).toBeNull();
  });

  it('ignores a second submit for the same card and day (double submit)', () => {
    const state = getCardStates().get('a')!;
    expect(answer({ ...base, cardId: 'a', verdict: 'pass', now: new Date(noon.getTime() + 1000) })).toBeNull();
    expect(getReviews(DAY)).toHaveLength(1);
    expect(getCardStates().get('a')).toEqual(state);
  });

  it('sets done_at only after the last card, and card_before on a re-answer', () => {
    const r = answer({ ...base, cardId: 'b', verdict: 'pass', now: noon });
    expect(r).toEqual({ reviewId: 2, done: true });
    expect(getSession(DAY)!.doneAt).toBe(noon.getTime());

    // A later day: the card's stored state is what the new review starts from.
    const nextDay = '2026-09-28';
    const stateA = getCardStates().get('a')!;
    saveSession(nextDay, ['a'], TZ);
    const later = new Date('2026-09-28T10:00:00Z');
    expect(answer({ ...base, cardId: 'a', localDay: nextDay, verdict: 'pass', now: later })).toEqual({ reviewId: 3, done: true });
    expect(getReviews(nextDay)[0].cardBefore).toBe(stateA.fsrs);
    expect(getCardStates().get('a')!.due).toBeGreaterThan(stateA.due);
  });

  it('leaves done_at null when the last answer lands after the learner day turned', () => {
    const day = '2026-09-29';
    saveSession(day, ['c'], TZ);
    // 04:30 Berlin on the 30th: the session's learner day has rolled over.
    const afterTurn = new Date('2026-09-30T02:30:00Z');
    expect(answer({ ...base, cardId: 'c', localDay: day, verdict: 'pass', now: afterTurn })).toEqual({ reviewId: 4, done: false });
    expect(getReviews(day)).toHaveLength(1);
    expect(getSession(day)!.doneAt).toBeNull();
  });

  describe('overrule', () => {
    const day = '2026-10-01';
    const at = new Date('2026-10-01T10:00:00Z');
    const later = new Date('2026-10-01T10:05:00Z');

    it('turns a typed fail into a pass and re-derives card_state from card_before', () => {
      saveSession(day, ['a', 'd'], TZ);
      // 'a' has been answered before, so this review carries a non-null card_before.
      const { reviewId } = answer({ ...base, cardId: 'a', localDay: day, verdict: 'fail', now: at })!;
      const cardBefore = getReviews(day)[0].cardBefore!;
      expect(cardBefore).not.toBeNull();

      expect(overrule(reviewId, 'typed', later)).toBe(true);

      expect(getReviews(day)[0]).toMatchObject({ id: reviewId, verdict: 'pass', overruled: true });
      const expected = schedule(JSON.parse(cardBefore), 'pass', later);
      const state = getCardStates().get('a')!;
      expect(state.fsrs).toBe(JSON.stringify(expected));
      expect(state.due).toBe(expected.due.getTime());
    });

    it('is a no-op the second time', () => {
      const before = { review: getReviews(day)[0], state: getCardStates().get('a') };
      expect(overrule(before.review.id, 'typed', new Date(later.getTime() + 60_000))).toBe(false);
      expect(getReviews(day)[0]).toEqual(before.review);
      expect(getCardStates().get('a')).toEqual(before.state);
    });

    it('writes nothing for a pass, a non-typed input, or an unknown id', () => {
      const { reviewId } = answer({ ...base, cardId: 'd', localDay: day, verdict: 'pass', now: at })!;
      const passed = { review: getReviews(day)[1], state: getCardStates().get('d') };
      expect(overrule(reviewId, 'typed', later)).toBe(false);
      expect(getReviews(day)[1]).toEqual(passed.review);
      expect(getCardStates().get('d')).toEqual(passed.state);

      const failDay = '2026-10-02';
      saveSession(failDay, ['e'], TZ);
      const optionsFail = answer({ ...base, cardId: 'e', localDay: failDay, verdict: 'fail', now: new Date('2026-10-02T10:00:00Z') })!;
      const failed = { review: getReviews(failDay)[0], state: getCardStates().get('e') };
      expect(overrule(optionsFail.reviewId, 'options', later)).toBe(false);
      expect(getReviews(failDay)[0]).toEqual(failed.review);
      expect(getCardStates().get('e')).toEqual(failed.state);

      expect(overrule(9999, 'typed', later)).toBe(false);
    });
  });
});

describe('track choices', () => {
  const events = () => getTrackEvents().map(({ kind, track, oldGoal, newGoal }) => [kind, track, oldGoal, newGoal]);

  it('completeOnboarding replaces the active tracks in pick order and logs one event per pick', () => {
    completeOnboarding([{ track: 'kubernetes', goal: 'learn' }, { track: 'go', goal: 'polish' }], noon, TZ);
    expect(getActiveTracks()).toEqual([
      { track: 'kubernetes', goal: 'learn', position: 0 },
      { track: 'go', goal: 'polish', position: 1 },
    ]);
    expect(events()).toEqual([
      ['onboarding_complete', 'kubernetes', null, 'learn'],
      ['onboarding_complete', 'go', null, 'polish'],
    ]);
    expect(getTrackEvents()[0]).toMatchObject({ at: noon.getTime(), localDay: DAY });
  });

  it('setGoal changes the goal and logs old and new goal', () => {
    setGoal('go', 'refresh', noon, TZ);
    expect(getActiveTracks()[1]).toEqual({ track: 'go', goal: 'refresh', position: 1 });
    expect(events().at(-1)).toEqual(['goal_change', 'go', 'polish', 'refresh']);
  });

  it('addTrack appends after the last position and logs track_add', () => {
    addTrack('postgres', 'learn', noon, TZ);
    expect(getActiveTracks()[2]).toEqual({ track: 'postgres', goal: 'learn', position: 2 });
    expect(events().at(-1)).toEqual(['track_add', 'postgres', null, 'learn']);
  });

  it('removeTrack deletes the track, logs its old goal and keeps its card_state', () => {
    const goCards = [...getCardStates().keys()];
    expect(goCards.length).toBeGreaterThan(0);
    removeTrack('go', noon, TZ);
    expect(getActiveTracks().map((t) => t.track)).toEqual(['kubernetes', 'postgres']);
    expect(events().at(-1)).toEqual(['track_remove', 'go', 'refresh', null]);
    expect([...getCardStates().keys()]).toEqual(goCards);
  });

  it('rolls back the active_track write when a later write in the same action throws', () => {
    const tracks = getActiveTracks();
    const count = getTrackEvents().length;
    // The duplicate pick fails on the second active_track insert, after the first insert and its event.
    expect(() => completeOnboarding([{ track: 'rust', goal: 'learn' }, { track: 'rust', goal: 'polish' }], noon, TZ)).toThrow();
    expect(getActiveTracks()).toEqual(tracks);
    expect(getTrackEvents()).toHaveLength(count);
  });
});

describe('sync state (003)', () => {
  const day = '2026-10-05';
  const at = new Date('2026-10-05T10:00:00Z');
  type Row = Record<string, string | number | null>;
  const reviewRow = (id: number) => raw.getFirstSync<Row>('SELECT uid, bundle_version, overruled_at, synced FROM review WHERE id = ?', id)!;
  const sessionRow = (d: string) => raw.getFirstSync<Row>('SELECT uid, time_zone, synced, done_at FROM session WHERE local_day = ?', d)!;

  it('saveSession stores a uid, the zone and synced = 0', () => {
    saveSession(day, ['s1', 's2'], TZ);
    expect(sessionRow(day)).toMatchObject({ time_zone: TZ, synced: 0 });
    expect(sessionRow(day).uid).toMatch(UUID_V4);
  });

  it('answer stores uid, bundle_version and synced = 0, and a done flips the session back to unsynced', () => {
    const { reviewId } = answer({ ...base, cardId: 's1', localDay: day, verdict: 'fail', now: at })!;
    expect(reviewRow(reviewId)).toMatchObject({ bundle_version: 'b1', overruled_at: null, synced: 0 });
    expect(reviewRow(reviewId).uid).toMatch(UUID_V4);

    raw.runSync('UPDATE session SET synced = 1 WHERE local_day = ?', day);
    expect(answer({ ...base, cardId: 's2', localDay: day, verdict: 'pass', now: at })!.done).toBe(true);
    expect(sessionRow(day)).toMatchObject({ synced: 0, done_at: at.getTime() });
  });

  it('overrule of a synced review sets overruled_at and synced = 0', () => {
    const id = getReviews(day)[0].id;
    raw.runSync('UPDATE review SET synced = 1 WHERE id = ?', id);
    const later = new Date(at.getTime() + 30_000);
    expect(overrule(id, 'typed', later)).toBe(true);
    expect(reviewRow(id)).toMatchObject({ overruled_at: later.getTime(), synced: 0 });
  });

  it('track functions insert a uid on every event', () => {
    addTrack('rust', 'learn', at, TZ);
    setGoal('rust', 'polish', at, TZ);
    removeTrack('rust', at, TZ);
    completeOnboarding([{ track: 'go', goal: 'learn' }], at, TZ);
    const rows = raw.getAllSync<{ uid: string | null; synced: number }>('SELECT uid, synced FROM track_event');
    expect(rows.length).toBeGreaterThan(0);
    rows.forEach((r) => {
      expect(r.uid).toMatch(UUID_V4);
      expect(r.synced).toBe(0);
    });
    expect(new Set(rows.map((r) => r.uid)).size).toBe(rows.length);
  });
});

describe('sync helpers (003)', () => {
  type Row = Record<string, string | number | null>;

  it('getKv and setKv read and overwrite a key; install_id is set by migration 3', () => {
    expect(getKv('install_id')).toMatch(UUID_V4);
    expect(getKv('learner_id')).toBeNull();
    setKv('learner_id', 'x');
    setKv('learner_id', 'y');
    expect(getKv('learner_id')).toBe('y');
  });

  it('pendingBatch returns unsynced rows in the POST /v1/sync shape, at most `limit` per table', () => {
    const batch = pendingBatch(2);
    expect(batch.reviews).toHaveLength(2);
    expect(batch.sessions).toHaveLength(2);
    expect(batch.track_events).toHaveLength(2);
    const r = batch.reviews[0];
    expect(r).toEqual({
      id: expect.stringMatching(UUID_V4),
      card_id: expect.any(String),
      track: 'go',
      local_day: expect.any(String),
      answered_at: expect.any(Number),
      verdict: expect.stringMatching(/^(pass|fail)$/),
      overruled: expect.any(Boolean),
      overruled_at: null,
      self_graded: expect.any(Boolean),
      ms_taken: expect.any(Number),
      bundle_version: 'b1',
    });
    expect(Array.isArray(batch.sessions[0].card_ids)).toBe(true);
    expect(batch.sessions[0].time_zone).toBe(TZ);
    expect(pendingBatch(500).reviews.length).toBeGreaterThan(2);
  });

  it('markSynced marks sent rows, but not a review overruled or a session done since they were read', () => {
    const day = '2026-10-06';
    const at = new Date('2026-10-06T10:00:00Z');
    saveSession(day, ['m1', 'm2'], TZ);
    answer({ ...base, cardId: 'm1', localDay: day, verdict: 'fail', now: at });
    const batch = pendingBatch(500);
    const failed = getReviews(day)[0];

    overrule(failed.id, 'typed', new Date(at.getTime() + 1000));
    answer({ ...base, cardId: 'm2', localDay: day, verdict: 'pass', now: at });
    markSynced(batch);

    const synced = (sql: string, ...p: (string | number)[]) => raw.getFirstSync<Row>(sql, ...p)!.synced;
    expect(synced('SELECT synced FROM review WHERE id = ?', failed.id)).toBe(0);
    expect(synced('SELECT synced FROM session WHERE local_day = ?', day)).toBe(0);
    const again = pendingBatch(500);
    expect(again.reviews.map((r) => r.card_id).sort()).toEqual(['m1', 'm2']);
    expect(again.sessions.map((x) => x.local_day)).toEqual([day]);
    expect(again.track_events).toEqual([]);
  });

  it('markAllUnsynced queues every review, session and track event again (FR-012 "this phone")', () => {
    markSynced(pendingBatch(100_000));
    expect(pendingBatch(100_000)).toEqual({ reviews: [], sessions: [], track_events: [] });
    markAllUnsynced();
    const count = (t: string) => raw.getFirstSync<{ n: number }>(`SELECT count(*) AS n FROM ${t}`)!.n;
    const again = pendingBatch(100_000);
    expect(again.reviews).toHaveLength(count('review'));
    expect(again.sessions).toHaveLength(count('session'));
    expect(again.track_events).toHaveLength(count('track_event'));
    expect(count('review')).toBeGreaterThan(0);
  });

  it('localSummary and hasLocalData describe what is on the phone', () => {
    expect(hasLocalData()).toBe(true);
    const s = localSummary();
    expect(s.activeTracks).toEqual(getActiveTracks().map((t) => t.track));
    expect(s.daysDone).toBe(raw.getFirstSync<{ n: number }>('SELECT count(*) AS n FROM session WHERE done_at IS NOT NULL')!.n);
    const days = raw.getAllSync<{ local_day: string }>('SELECT local_day FROM review').map((r) => r.local_day).sort();
    expect(s.lastDay).toBe(days.at(-1));
  });

  describe('replaceAll', () => {
    const fs = process.getBuiltinModule('node:fs');
    const fx = JSON.parse(fs.readFileSync(`${__dirname}/../../../api/testdata/history-30d.json`, 'utf8'));
    const toExport = (): ExportData => ({
      time_zone: fx.zones.at(-1).zone,
      active_tracks: fx.active_tracks,
      reviews: fx.reviews.map((r: Row) => ({
        id: r.uid, card_id: r.card_id, track: r.track, local_day: r.local_day, answered_at: r.answered_at,
        verdict: r.verdict, overruled: r.overruled === 1, overruled_at: r.overruled_at, self_graded: r.self_graded === 1,
        ms_taken: r.ms_taken, bundle_version: r.bundle_version,
      })),
      sessions: fx.sessions.map((x: Row) => ({
        id: x.uid, local_day: x.local_day, card_ids: JSON.parse(x.card_ids as string), created_at: x.created_at,
        done_at: x.done_at, time_zone: x.time_zone,
      })),
      track_events: fx.track_events.map(({ uid, ...e }: Row) => ({ id: uid, ...e })),
    });

    it('rolls everything back when a row fails mid-restore', () => {
      const before = { reviews: pendingBatch(10_000), states: getCardStates(), tracks: getActiveTracks(), learner: getKv('learner_id') };
      const bad = toExport();
      // Fails on the CHECK of the active_track insert, after the deletes and the review inserts.
      bad.active_tracks = [{ track: 'go', goal: 'master' as 'learn', position: 0 }];
      expect(() => replaceAll(bad, 'learner-1')).toThrow();
      expect(pendingBatch(10_000)).toEqual(before.reviews);
      expect(getCardStates()).toEqual(before.states);
      expect(getActiveTracks()).toEqual(before.tracks);
      expect(getKv('learner_id')).toBe(before.learner);
    });

    it('restores the fixture: card_state, active tracks and done days match, rows synced, install_id kept', () => {
      const installId = getKv('install_id');
      const exp = toExport();
      // A second, not-done session on a done day, as a second device would upload; the done one is kept.
      const dup = { ...exp.sessions[0], id: '00000000-0000-4000-8000-000000000001', done_at: null, created_at: 0 };
      exp.sessions.push(dup);

      replaceAll(exp, 'learner-1');

      const states = raw.getAllSync<{ card_id: string; track: string; due: number; fsrs: string }>('SELECT * FROM card_state');
      expect(Object.fromEntries(states.map(({ card_id, ...rest }) => [card_id, rest]))).toEqual(fx.expected.card_states);
      expect(getActiveTracks()).toEqual(fx.active_tracks);
      const done = raw.getAllSync<{ local_day: string }>('SELECT local_day FROM session WHERE done_at IS NOT NULL ORDER BY 1');
      expect(done.map((d) => d.local_day)).toEqual(fx.expected.done_days);
      expect(raw.getFirstSync<{ n: number }>('SELECT count(*) AS n FROM session')!.n).toBe(fx.sessions.length);
      expect(pendingBatch(10_000)).toEqual({ reviews: [], sessions: [], track_events: [] });
      expect(raw.getFirstSync<{ n: number }>('SELECT count(*) AS n FROM review')!.n).toBe(fx.reviews.length);
      const befores = raw.getAllSync<{ uid: string; card_before: string | null }>('SELECT uid, card_before FROM review');
      expect(Object.fromEntries(befores.map((r) => [r.uid, r.card_before]))).toEqual(
        Object.fromEntries(fx.reviews.map((r: Row) => [r.uid, r.card_before])),
      );
      expect(getKv('install_id')).toBe(installId);
      expect(getKv('learner_id')).toBe('learner-1');
      expect(localSummary()).toEqual({
        daysDone: fx.expected.done_days.length,
        activeTracks: fx.active_tracks.map((t: Row) => t.track),
        lastDay: fx.reviews.map((r: Row) => r.local_day).sort().at(-1),
      });
      // 005: restored days were reported by the install that did them, so they are neither captured nor uploaded again.
      expect(raw.getFirstSync<{ n: number }>('SELECT count(*) AS n FROM session WHERE install_synced = 0 OR event_captured = 0')!.n).toBe(0);
      expect(pendingInstallBatch(500)).toEqual({ days: [], signals: [], empty_days: [] });
      expect(uncapturedDoneDays()).toEqual([]);
    });
  });
});

describe('install outbox (005)', () => {
  type Row = Record<string, string | number | null>;
  const D1 = '2027-01-01';
  const D2 = '2027-01-02';
  const D3 = '2027-01-03';
  const D4 = '2027-01-04';
  const insertSession = (day: string, doneAt: number | null, zone: string | null) =>
    raw.runSync(
      `INSERT INTO session (uid, local_day, card_ids, created_at, done_at, time_zone, synced) VALUES (${UUID_SQL}, ?, '["c"]', ?, ?, ?, 0)`,
      day,
      doneAt ?? 1,
      doneAt,
      zone,
    );
  const signals = () => raw.getAllSync<Row>('SELECT kind, synced FROM payer_signal ORDER BY at, rowid');

  it('pendingInstallBatch returns done days not yet sent, a pre-003 session with time_zone null, at most limit', () => {
    insertSession(D1, 1000, TZ);
    insertSession(D2, 2000, null); // saved before 003
    insertSession(D3, 3000, 'America/New_York');
    insertSession(D4, null, TZ); // not done
    const b = pendingInstallBatch(500);
    expect(b.days).toEqual([
      { local_day: D1, done_at: 1000, time_zone: TZ },
      { local_day: D2, done_at: 2000, time_zone: null },
      { local_day: D3, done_at: 3000, time_zone: 'America/New_York' },
    ]);
    expect(b.signals).toEqual([]);
    expect(pendingInstallBatch(2).days.map((d) => d.local_day)).toEqual([D1, D2]);
  });

  it('the FR-022 functions each insert one payer_signal row with a v4 uid, synced = 0 and only the columns of its kind', () => {
    recordFakeDoorTap('pro');
    recordInvite('team', 'A@B.example');
    recordWorkDomain('acme.example');
    const rows = raw.getAllSync<Row>('SELECT * FROM payer_signal ORDER BY at, rowid');
    expect(rows).toHaveLength(3);
    for (const r of rows) {
      expect(r.uid).toMatch(UUID_V4);
      expect(r.synced).toBe(0);
      expect(r.at).toBeGreaterThan(0);
    }
    expect(new Set(rows.map((r) => r.uid)).size).toBe(3);
    expect(rows.map(({ uid: _u, at: _a, synced: _s, ...r }) => r)).toEqual([
      { kind: 'fake_door_tap', door: 'pro', email: null, domain: null },
      { kind: 'fake_door_invite', door: 'team', email: 'A@B.example', domain: null },
      { kind: 'work_domain', door: null, email: null, domain: 'acme.example' },
    ]);
  });

  it('pendingInstallBatch carries unsent signals in the contract shape without null fields, at most limit', () => {
    const b = pendingInstallBatch(500);
    expect(b.signals).toEqual([
      { id: expect.stringMatching(UUID_V4), kind: 'fake_door_tap', door: 'pro', at: expect.any(Number) },
      { id: expect.stringMatching(UUID_V4), kind: 'fake_door_invite', door: 'team', email: 'A@B.example', at: expect.any(Number) },
      { id: expect.stringMatching(UUID_V4), kind: 'work_domain', domain: 'acme.example', at: expect.any(Number) },
    ]);
    expect(pendingInstallBatch(1).signals.map((s) => s.kind)).toEqual(['fake_door_tap']);
  });

  it('markInstallSynced marks only the days and signals it was given, and never an undone day', () => {
    const sent = pendingInstallBatch(2);
    expect(sent.days.map((d) => d.local_day)).toEqual([D1, D2]);
    expect(sent.signals).toHaveLength(2);
    // A day not done cannot be marked even if it is named.
    sent.days.push({ local_day: D4, done_at: 0, time_zone: TZ });
    markInstallSynced(sent);

    expect(raw.getAllSync<Row>('SELECT local_day, install_synced FROM session WHERE local_day >= ? ORDER BY local_day', D1)).toEqual([
      { local_day: D1, install_synced: 1 },
      { local_day: D2, install_synced: 1 },
      { local_day: D3, install_synced: 0 },
      { local_day: D4, install_synced: 0 },
    ]);
    expect(signals()).toEqual([
      { kind: 'fake_door_tap', synced: 1 },
      { kind: 'fake_door_invite', synced: 1 },
      { kind: 'work_domain', synced: 0 },
    ]);
    const again = pendingInstallBatch(500);
    expect(again.days.map((d) => d.local_day)).toEqual([D3]);
    expect(again.signals.map((s) => s.kind)).toEqual(['work_domain']);
  });

  it('uncapturedDoneDays lists done days with event_captured = 0 and markCaptured clears one', () => {
    expect(uncapturedDoneDays()).toEqual([
      { local_day: D1, done_at: 1000, time_zone: TZ },
      { local_day: D2, done_at: 2000, time_zone: null },
      { local_day: D3, done_at: 3000, time_zone: 'America/New_York' },
    ]);
    markCaptured(D2);
    expect(uncapturedDoneDays().map((d) => d.local_day)).toEqual([D1, D3]);
    expect(raw.getFirstSync<Row>('SELECT event_captured, install_synced FROM session WHERE local_day = ?', D2)).toEqual({ event_captured: 1, install_synced: 1 });
  });

  it('a session done through answer() is uncaptured and unsent until marked', () => {
    const day = '2027-02-01';
    const at = new Date('2027-02-01T10:00:00Z');
    saveSession(day, ['x1'], TZ);
    expect(uncapturedDoneDays().map((d) => d.local_day)).not.toContain(day);
    expect(answer({ ...base, cardId: 'x1', localDay: day, verdict: 'pass', now: at })!.done).toBe(true);
    expect(uncapturedDoneDays().at(-1)).toEqual({ local_day: day, done_at: at.getTime(), time_zone: TZ });
    expect(pendingInstallBatch(500).days.at(-1)).toEqual({ local_day: day, done_at: at.getTime(), time_zone: TZ });
  });
});

describe('streak inputs (004)', () => {
  const E1 = '2027-03-01';
  const E2 = '2027-03-02';
  const E3 = '2027-03-03';
  const insert = (day: string, cardIds: string, doneAt: number | null) =>
    raw.runSync(
      `INSERT INTO session (uid, local_day, card_ids, created_at, done_at, time_zone, synced) VALUES (${UUID_SQL}, ?, ?, 1, ?, ?, 0)`,
      day,
      cardIds,
      doneAt,
      TZ,
    );

  it('dayRecords maps done sessions to done and nothing-due sessions to empty; cards not done give no record', () => {
    insert(E1, '["a"]', 1000);
    insert(E2, '[]', null);
    insert(E3, '["b"]', null);
    const recs = dayRecords().filter((r) => r.day >= E1 && r.day <= E3);
    expect(recs).toEqual([
      { day: E1, status: 'done' },
      { day: E2, status: 'empty' },
    ]);
  });

  it('pendingInstallBatch carries unsent nothing-due days and markInstallSynced marks exactly those', () => {
    const b = pendingInstallBatch(500);
    expect(b.empty_days).toContain(E2);
    expect(b.empty_days).not.toContain(E3);
    expect(b.days.map((d) => d.local_day)).not.toContain(E2);
    markInstallSynced({ days: [], signals: [], empty_days: [E2, E3] });
    expect(raw.getFirstSync<{ n: number }>('SELECT install_synced AS n FROM session WHERE local_day = ?', E2)!.n).toBe(1);
    expect(raw.getFirstSync<{ n: number }>('SELECT install_synced AS n FROM session WHERE local_day = ?', E3)!.n).toBe(0);
    expect(pendingInstallBatch(500).empty_days).not.toContain(E2);
  });

  it('empty_days honours the limit', () => {
    insert('2027-03-10', '[]', null);
    insert('2027-03-11', '[]', null);
    expect(pendingInstallBatch(1).empty_days).toHaveLength(1);
  });
});

describe('wipeLocal (FR-006)', () => {
  it('empties every table and kv except install_id', () => {
    const installId = getKv('install_id');
    setKv('learner_id', 'learner-1');
    recordFakeDoorTap('team');
    expect(hasLocalData()).toBe(true);
    wipeLocal();
    for (const t of ['review', 'session', 'card_state', 'active_track', 'track_event', 'payer_signal']) {
      expect(raw.getFirstSync<{ n: number }>(`SELECT count(*) AS n FROM ${t}`)!.n).toBe(0);
    }
    expect(raw.getAllSync<{ key: string }>('SELECT key FROM kv')).toEqual([{ key: 'install_id' }]);
    expect(getKv('install_id')).toBe(installId);
  });

  // 006 SC-009, FR-015: every 006 kv key (data-model.md) goes with the rest; sign-out never calls this.
  const KEYS_006 = [
    'door_day', 'door_current', 'door_tapped', 'door_pro_shows', 'door_team_shows', 'door_pro_retired', 'door_team_retired',
    'doors_hidden', 'work_email_asked', 'work_domain',
  ];

  it('clears every 006 kv key and the payer_signal rows (006 SC-009)', () => {
    for (const key of KEYS_006) setKv(key, '1');
    recordFakeDoorTap('pro');
    recordInvite('pro', 'a@b.example');
    recordWorkDomain('acme.example');
    expect(raw.getFirstSync<{ n: number }>('SELECT count(*) AS n FROM payer_signal')!.n).toBe(3);
    wipeLocal();
    expect(KEYS_006.filter((key) => getKv(key) !== null)).toEqual([]);
    expect(raw.getFirstSync<{ n: number }>('SELECT count(*) AS n FROM payer_signal')!.n).toBe(0);
  });
});

describe('006 records through pendingInstallBatch (SC-006, FR-013)', () => {
  it('reads back one signal per function with exactly the keys the contract allows', () => {
    recordFakeDoorTap('team');
    recordInvite('pro', 'a@b.example');
    recordWorkDomain('acme.example');
    const signals = pendingInstallBatch(10).signals;
    expect(signals.map((s) => Object.keys(s).sort())).toEqual([
      ['at', 'door', 'id', 'kind'],
      ['at', 'door', 'email', 'id', 'kind'],
      ['at', 'domain', 'id', 'kind'],
    ]);
    const [tap, invite, domain] = signals;
    expect(tap).toMatchObject({ kind: 'fake_door_tap', door: expect.stringMatching(/^(pro|team)$/) });
    expect(invite).toMatchObject({ kind: 'fake_door_invite', door: expect.stringMatching(/^(pro|team)$/) });
    expect(invite.email!.length).toBeGreaterThanOrEqual(3);
    expect(invite.email!.length).toBeLessThanOrEqual(254);
    expect(invite.email!.split('@')).toHaveLength(2);
    expect(domain).toMatchObject({ kind: 'work_domain', domain: 'acme.example' });
    expect(domain.domain).not.toContain('@');
    for (const s of signals) expect(s.id).toMatch(UUID_V4);
  });
});

describe('XP (016)', () => {
  const D = '2026-12-01';
  const at = (day: string) => new Date(`${day}T10:00:00Z`);
  const give = (cardId: string, verdict: 'pass' | 'fail', difficulty?: number, over: { track?: string; localDay?: string; selfGraded?: boolean } = {}) =>
    answer({ ...base, localDay: D, cardId, verdict, difficulty, now: at(over.localDay ?? D), ...over })!.reviewId;
  const row = (id: number) => fresh.getFirstSync<{ xp: number; xp_held: number }>('SELECT xp, xp_held FROM review WHERE id = ?', id);
  const exported = (): ExportData => {
    markAllUnsynced();
    return { ...pendingBatch(100_000), active_tracks: getActiveTracks(), time_zone: TZ };
  };
  const card = (id: string, difficulty?: number, lesson = 1, track = 'go'): Card =>
    ({ id, track, level: 'L1', lesson, q: 1, format: 'mcq', input: 'options', stem: [], answer: {}, why: [], difficulty }) as Card;
  const bundle = (...cards: Card[]): Bundle => ({ version: '1', tracks: ['go', 'sql'], cards });
  /** What a content load does with the held rows. */
  const load = ({ cards }: Bundle) =>
    settleXp(
      heldXp().flatMap(({ id, cardId }) => {
        const found = cards.find((c) => c.id === cardId);
        const xp = settledXp(xpRows().find((r) => r.id === id)!.xp, found?.difficulty, !found);
        return xp === null ? [] : [{ id, xp }];
      }),
    );
  const level = (b: Bundle) => {
    const [l] = outline(b, 'go', 'learn', new Set(getCardStates().keys()));
    return { covered: l.covered, met: l.met, lessons: l.domains.flatMap((d) => d.lessons.map((x) => [x.covered, x.met])) };
  };
  let fresh: ReturnType<typeof openNodeDb>;

  beforeEach(() => {
    fresh = openNodeDb();
    bind(fresh);
    openDb();
  });

  it('starts at nothing', () => {
    expect(xpShown()).toEqual({ byTrack: {}, total: 0 });
    expect(heldXp()).toEqual([]);
  });

  it('a right answer adds its difficulty and a wrong one 1, reveal included (AC-01, AC-02)', () => {
    expect(row(give('a', 'pass', 4))).toEqual({ xp: 4, xp_held: 0 });
    expect(row(give('b', 'fail', 4))).toEqual({ xp: 1, xp_held: 0 });
    expect(row(give('c', 'fail', 5, { selfGraded: true }))).toEqual({ xp: 1, xp_held: 0 });
    expect(xpShown()).toEqual({ byTrack: { go: 6 }, total: 6 });
    expect(getReviews(D).map((r) => r.xp)).toEqual([4, 1, 1]);
  });

  it('a double submit adds nothing', () => {
    give('a', 'fail', 3);
    expect(answer({ ...base, localDay: D, cardId: 'a', verdict: 'pass', difficulty: 3, now: at(D) })).toBeNull();
    expect(xpShown().total).toBe(1);
  });

  it('a wrong answer counts before its difficulty is known; a right one is held until it arrives (AC-45)', () => {
    expect(row(give('a', 'fail'))).toEqual({ xp: 1, xp_held: 0 });
    const held = give('b', 'pass');
    expect(row(held)).toEqual({ xp: 0, xp_held: 1 });
    expect(heldXp()).toEqual([{ id: held, cardId: 'b', track: 'go' }]);

    load(bundle(card('a'), card('b')));
    expect(row(held)).toEqual({ xp: 0, xp_held: 1 });
    load(bundle(card('a', 3), card('b', 3)));
    expect(row(held)).toEqual({ xp: 3, xp_held: 0 });
    expect(heldXp()).toEqual([]);
    expect(xpShown()).toEqual({ byTrack: { go: 4 }, total: 4 });
  });

  it('a held right answer earns 1 at the next settle when its card was retired (AC-45)', () => {
    const held = give('a', 'pass');
    load(bundle(card('b', 3)));
    expect(row(held)).toEqual({ xp: 1, xp_held: 0 });
    expect(xpShown()).toEqual({ byTrack: { go: 1 }, total: 1 });
  });

  it('an overrule raises 1 to the difficulty, or keeps 1 and waits for it (AC-03, AC-45)', () => {
    const known = give('a', 'fail', 4);
    expect(overrule(known, 'typed', at(D), 4)).toBe(true);
    expect(row(known)).toEqual({ xp: 4, xp_held: 0 });

    const late = give('b', 'fail');
    expect(overrule(late, 'typed', at(D))).toBe(true);
    expect(row(late)).toEqual({ xp: 1, xp_held: 1 });
    expect(xpShown().total).toBe(5);
    settleXp([{ id: late, xp: 3 }]);
    expect(row(late)).toEqual({ xp: 3, xp_held: 0 });
  });

  it('a refused overrule leaves the XP alone', () => {
    const id = give('a', 'fail', 4);
    expect(overrule(id, 'options', at(D), 4)).toBe(false);
    expect(row(id)).toEqual({ xp: 1, xp_held: 0 });
  });

  it('settling never lowers a row', () => {
    const id = give('a', 'pass', 4);
    settleXp([{ id, xp: 2 }]);
    expect(row(id)).toEqual({ xp: 4, xp_held: 0 });
  });

  it('a cross-listed card adds only to its home track (AC-04)', () => {
    give('a', 'pass', 2);
    give('x', 'pass', 5, { track: 'sql' });
    expect(xpShown()).toEqual({ byTrack: { go: 2, sql: 5 }, total: 7 });
    // The same card met again from the other track's session: its home track was fixed by the first answer.
    give('x', 'pass', 5, { localDay: '2026-12-02' });
    expect(xpShown()).toEqual({ byTrack: { go: 2, sql: 10 }, total: 12 });
  });

  it('a removed track keeps its XP and continues from it after a re-add; a goal change moves nothing (AC-06, AC-20)', () => {
    addTrack('go', 'learn', at(D), TZ);
    give('a', 'pass', 4);
    setGoal('go', 'polish', at(D), TZ);
    removeTrack('go', at(D), TZ);
    expect(xpShown()).toEqual({ byTrack: { go: 4 }, total: 4 });
    addTrack('go', 'refresh', at(D), TZ);
    expect(xpShown()).toEqual({ byTrack: { go: 4 }, total: 4 });
    give('b', 'pass', 3);
    expect(xpShown()).toEqual({ byTrack: { go: 7 }, total: 7 });
  });

  it('Practice XP raises the total and no track (AC-08)', () => {
    give('a', 'pass', 4);
    expect(xpShown(10)).toEqual({ byTrack: { go: 4 }, total: 14 });
  });

  it('a publish that lowers one card and retires another keeps the XP counted; later answers use the new difficulty (AC-05, AC-22)', () => {
    const v1 = bundle(card('a', 5), card('b', 4), card('c', 3));
    give('a', 'pass', 5);
    give('b', 'pass', 4);
    give('c', 'fail', 3);
    const before = { shown: xpShown(), rows: xpRows() };
    expect(before.shown).toEqual({ byTrack: { go: 10 }, total: 10 });
    expect(level(v1)).toEqual({ covered: 3, met: 3, lessons: [[3, 3]] });

    const v2 = bundle(card('a', 2), card('c', 3));
    load(v2);
    expect({ shown: xpShown(), rows: xpRows() }).toEqual(before);
    expect(level(v2)).toEqual({ covered: 2, met: 2, lessons: [[2, 2]] });

    give('a', 'pass', 2, { localDay: '2026-12-02' });
    expect(xpShown()).toEqual({ byTrack: { go: 12 }, total: 12 });
  });

  it('a publish that adds cards raises the covered counts and leaves met and XP as they were (AC-21)', () => {
    const v1 = bundle(card('a', 3), card('b', 2), card('z', 1, 2));
    give('a', 'pass', 3);
    give('b', 'fail', 2);
    const before = { shown: xpShown(), rows: xpRows() };
    expect(level(v1)).toEqual({ covered: 3, met: 2, lessons: [[2, 2], [1, 0]] });

    const v2 = bundle(...v1.cards, card('n1', 5), card('n2', 4));
    load(v2);
    expect(level(v2)).toEqual({ covered: 5, met: 2, lessons: [[4, 2], [1, 0]] });
    expect({ shown: xpShown(), rows: xpRows() }).toEqual(before);
  });

  it('after a restore with a lowered difficulty no figure drops, and the next answer adds its full XP (AC-46)', () => {
    give('a', 'pass', 5);
    give('b', 'fail', 3);
    give('s', 'pass', 2, { track: 'sql' });
    const shown = xpShown();
    expect(shown).toEqual({ byTrack: { go: 6, sql: 2 }, total: 8 });

    replaceAll(exported(), 'learner-1');
    expect(xpShown()).toEqual(shown);
    expect(heldXp().map((h) => h.cardId)).toEqual(['a', 's']);
    load(bundle(card('a', 1), card('b', 3), card('s', 2, 1, 'sql')));
    expect(xpRows().map((r) => r.xp)).toEqual([1, 1, 2]);
    expect(xpShown()).toEqual(shown);

    give('n', 'pass', 3);
    expect(xpShown()).toEqual({ byTrack: { go: 9, sql: 2 }, total: 11 });

    // A second restore carries the floored figure, not the rebuilt sum.
    replaceAll(exported(), 'learner-1');
    expect(xpShown()).toEqual({ byTrack: { go: 9, sql: 2 }, total: 11 });
  });

  it('keeping an empty account side keeps the figures, and the next answer still adds in full (AC-46)', () => {
    give('a', 'pass', 5);
    replaceAll({ reviews: [], sessions: [], track_events: [], active_tracks: [], time_zone: null }, 'learner-1');
    expect(xpShown()).toEqual({ byTrack: { go: 5 }, total: 5 });
    give('a', 'pass', 2);
    expect(xpShown()).toEqual({ byTrack: { go: 7 }, total: 7 });
  });

  it('a fresh install shows the rebuilt figures, with Progress and the day XP of the kept log (AC-46, AC-11)', () => {
    give('a', 'pass', 5);
    overrule(give('b', 'fail', 3), 'typed', at(D), 3);
    give('a', 'fail', 5, { localDay: '2026-12-02' });
    const log = exported();
    expect(xpShown().total).toBe(9);

    bind(openNodeDb());
    openDb();
    replaceAll(log, 'learner-1');
    expect(xpShown()).toEqual({ byTrack: { go: 1 }, total: 1 });
    load(bundle(card('a', 2), card('b', 3)));
    expect(xpShown()).toEqual({ byTrack: { go: 6 }, total: 6 });
    expect(dayXp(getReviews(D))).toBe(5);
    expect(dayXp(getReviews('2026-12-02'))).toBe(1);

    const rebuilt = replay(
      log.reviews.map((r) => ({
        uid: r.id, cardId: r.card_id, verdict: r.verdict, answeredAt: r.answered_at, overruled: r.overruled, overruledAt: r.overruled_at,
      })),
    );
    expect([...getCardStates()].map(([id, s]) => [id, s.fsrs])).toEqual([...rebuilt.cards].map(([id, c]) => [id, JSON.stringify(c)]));
  });

  it('a failed restore leaves XP and the floor as they were', () => {
    give('a', 'pass', 5);
    const bad = { ...exported(), active_tracks: [{ track: 'go', goal: 'master' as 'learn', position: 0 }] };
    expect(() => replaceAll(bad, 'learner-1')).toThrow();
    expect(xpShown()).toEqual({ byTrack: { go: 5 }, total: 5 });
    expect(getKv('xp_floor')).toBeNull();
  });

  it('wipeLocal clears the XP and its floor', () => {
    give('a', 'pass', 5);
    replaceAll(exported(), 'learner-1');
    expect(getKv('xp_floor')).not.toBeNull();
    wipeLocal();
    expect(xpShown()).toEqual({ byTrack: {}, total: 0 });
  });
});
