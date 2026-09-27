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
import { answer, getActiveTracks, getCardStates, getReviews, getSession, openDb, overrule, saveSession } from '../src/db';

const TZ = 'Europe/Berlin';
const DAY = '2026-09-27';
const noon = new Date('2026-09-27T10:00:00Z'); // 12:00 in Berlin (CEST)
const base = { track: 'go', localDay: DAY, selfGraded: false, msTaken: 1500, timeZone: TZ } as const;

beforeAll(() => openDb());

describe('db', () => {
  it('starts with no active track and returns one once written', () => {
    expect(getActiveTracks()).toEqual([]);
    openDatabaseSync('skillstreak.db').execSync(`INSERT INTO active_track VALUES ('go', 'refresh', 0)`);
    expect(getActiveTracks()).toEqual([{ track: 'go', goal: 'refresh', position: 0 }]);
  });

  it('saves and reads back a session', () => {
    expect(getSession(DAY)).toBeNull();
    saveSession(DAY, ['a', 'b']);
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
    saveSession(nextDay, ['a']);
    const later = new Date('2026-09-28T10:00:00Z');
    expect(answer({ ...base, cardId: 'a', localDay: nextDay, verdict: 'pass', now: later })).toEqual({ reviewId: 3, done: true });
    expect(getReviews(nextDay)[0].cardBefore).toBe(stateA.fsrs);
    expect(getCardStates().get('a')!.due).toBeGreaterThan(stateA.due);
  });

  it('leaves done_at null when the last answer lands after local midnight', () => {
    const day = '2026-09-29';
    saveSession(day, ['c']);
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
      saveSession(day, ['a', 'd']);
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
      saveSession(failDay, ['e']);
      const optionsFail = answer({ ...base, cardId: 'e', localDay: failDay, verdict: 'fail', now: new Date('2026-10-02T10:00:00Z') })!;
      const failed = { review: getReviews(failDay)[0], state: getCardStates().get('e') };
      expect(overrule(optionsFail.reviewId, 'options', later)).toBe(false);
      expect(getReviews(failDay)[0]).toEqual(failed.review);
      expect(getCardStates().get('e')).toEqual(failed.state);

      expect(overrule(9999, 'typed', later)).toBe(false);
    });
  });
});
