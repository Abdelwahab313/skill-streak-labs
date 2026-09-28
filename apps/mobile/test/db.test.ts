// Runs db.ts against a real SQLite (Node's built-in node:sqlite) behind a fake of the
// expo-sqlite sync API, so the SQL and the transaction logic are exercised for real.
// The on-device check (tasks.md T014 Verify) still needs the simulator.
/// <reference types="node" />

jest.mock('expo-sqlite', () => {
  // `node:sqlite` is not in `module.builtinModules` on Node 22, so jest's resolver cannot
  // import it; `process.getBuiltinModule` bypasses the resolver.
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

import { openDatabaseSync } from 'expo-sqlite';
import { schedule } from 'core';
import {
  addTrack,
  answer,
  completeOnboarding,
  getActiveTracks,
  getCardStates,
  getReviews,
  getSession,
  getTrackEvents,
  openDb,
  overrule,
  removeTrack,
  saveSession,
  setGoal,
} from '../src/db';

const TZ = 'Europe/Berlin';
const DAY = '2026-09-27';
const noon = new Date('2026-09-27T10:00:00Z'); // 12:00 in Berlin (CEST)
const base = { track: 'go', localDay: DAY, selfGraded: false, msTaken: 1500, timeZone: TZ, bundleVersion: 'b1' } as const;
const raw = openDatabaseSync('skillstreak.db');
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

beforeAll(() => openDb());

describe('db', () => {
  it('starts with no active track and returns one once written', () => {
    expect(getActiveTracks()).toEqual([]);
    openDatabaseSync('skillstreak.db').execSync(`INSERT INTO active_track VALUES ('go', 'refresh', 0)`);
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

  it('leaves done_at null when the last answer lands after local midnight', () => {
    const day = '2026-09-29';
    saveSession(day, ['c'], TZ);
    // 00:30 Berlin on the 30th: the session day has rolled over.
    const afterMidnight = new Date('2026-09-29T22:30:00Z');
    expect(answer({ ...base, cardId: 'c', localDay: day, verdict: 'pass', now: afterMidnight })).toEqual({ reviewId: 4, done: false });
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
