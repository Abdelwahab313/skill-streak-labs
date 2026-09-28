import { openDatabaseSync } from 'expo-sqlite';
import { localDay as localDayOf, schedule, type Input, type Verdict } from 'core';

/** SQL expression for a random version-4 UUID; evaluated per row, so usable in `UPDATE` and `INSERT`. */
export const UUID_SQL = `(lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' ||
  substr(lower(hex(randomblob(2))), 2) || '-' || substr('89ab', 1 + (abs(random()) % 4), 1) ||
  substr(lower(hex(randomblob(2))), 2) || '-' || lower(hex(randomblob(6))))`;

// Schema migrations, applied in order past `PRAGMA user_version`. Append-only: a shipped
// entry is never edited; a fix is a new entry. Tables per specs/1-mvp/002-goal-picker/data-model.md.
export const MIGRATIONS: string[] = [
  // 1: the 001 tables. `IF NOT EXISTS` because installs from before versioning have them at version 0.
  `
CREATE TABLE IF NOT EXISTS card_state (
  card_id TEXT PRIMARY KEY,
  track TEXT NOT NULL,
  due INTEGER NOT NULL,
  fsrs TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS card_state_due ON card_state (due);

CREATE TABLE IF NOT EXISTS review (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  card_id TEXT NOT NULL,
  local_day TEXT NOT NULL,
  answered_at INTEGER NOT NULL,
  verdict TEXT NOT NULL CHECK (verdict IN ('pass', 'fail')),
  overruled INTEGER NOT NULL DEFAULT 0 CHECK (overruled IN (0, 1)),
  self_graded INTEGER NOT NULL CHECK (self_graded IN (0, 1)),
  ms_taken INTEGER NOT NULL,
  card_before TEXT
);

CREATE TABLE IF NOT EXISTS session (
  local_day TEXT PRIMARY KEY,
  card_ids TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  done_at INTEGER
);

CREATE TABLE IF NOT EXISTS active_track (
  track TEXT PRIMARY KEY,
  goal TEXT NOT NULL CHECK (goal IN ('learn', 'refresh', 'polish')),
  position INTEGER NOT NULL
);
`,
  // 2: the track choice log; clear the 001 dev-default track, the only row that can exist before 002.
  `
CREATE TABLE track_event (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL CHECK (kind IN ('onboarding_complete', 'goal_change', 'track_add', 'track_remove')),
  track TEXT NOT NULL,
  old_goal TEXT CHECK (old_goal IN ('learn', 'refresh', 'polish')),
  new_goal TEXT CHECK (new_goal IN ('learn', 'refresh', 'polish')),
  at INTEGER NOT NULL,
  local_day TEXT NOT NULL
);

DELETE FROM active_track;
`,
  // 3: global ids, sync flags and the install id (specs/1-mvp/003-api-sync/data-model.md "Migration 3").
  // SQLite rejects an expression default on ADD COLUMN, so uid is added nullable, backfilled, then indexed.
  `
ALTER TABLE review ADD COLUMN uid TEXT;
ALTER TABLE review ADD COLUMN bundle_version TEXT;
ALTER TABLE review ADD COLUMN overruled_at INTEGER;
ALTER TABLE review ADD COLUMN synced INTEGER NOT NULL DEFAULT 0;
ALTER TABLE session ADD COLUMN uid TEXT;
ALTER TABLE session ADD COLUMN time_zone TEXT;
ALTER TABLE session ADD COLUMN synced INTEGER NOT NULL DEFAULT 0;
ALTER TABLE track_event ADD COLUMN uid TEXT;
ALTER TABLE track_event ADD COLUMN synced INTEGER NOT NULL DEFAULT 0;

UPDATE review SET uid = ${UUID_SQL};
UPDATE session SET uid = ${UUID_SQL};
UPDATE track_event SET uid = ${UUID_SQL};
CREATE UNIQUE INDEX review_uid ON review (uid);
CREATE UNIQUE INDEX session_uid ON session (uid);
CREATE UNIQUE INDEX track_event_uid ON track_event (uid);

CREATE TABLE kv (key TEXT PRIMARY KEY, value TEXT NOT NULL);
INSERT INTO kv (key, value) VALUES ('install_id', ${UUID_SQL});
`,
];

const db = openDatabaseSync('skillstreak.db');

export function openDb(): void {
  const from = db.getFirstSync<{ user_version: number }>('PRAGMA user_version')!.user_version;
  MIGRATIONS.slice(from).forEach((sql, i) =>
    db.withTransactionSync(() => {
      db.execSync(sql);
      db.execSync(`PRAGMA user_version = ${from + i + 1}`);
    }),
  );
}

// Row shapes. Structurally the same as core's `ActiveTrack` and `CardState`, so the
// results feed `buildSession` directly.

export type Goal = 'learn' | 'refresh' | 'polish';

/** A row of `active_track`. */
export interface ActiveTrack {
  track: string;
  goal: Goal;
  position: number;
}

/** A row of `card_state` without its key; `due` is epoch ms, `fsrs` the ts-fsrs card as JSON. */
export interface CardState {
  due: number;
  fsrs: string;
}

/** A row of `session`. */
export interface Session {
  localDay: string;
  cardIds: string[];
  createdAt: number;
  doneAt: number | null;
}

/** A row of `review`. */
export interface Review {
  id: number;
  cardId: string;
  localDay: string;
  answeredAt: number;
  verdict: Verdict;
  overruled: boolean;
  selfGraded: boolean;
  msTaken: number;
  cardBefore: string | null;
}

export interface AnswerArgs {
  cardId: string;
  track: string;
  /** The session's day (`YYYY-MM-DD`), not necessarily `localDay(now)` if midnight passed mid-session. */
  localDay: string;
  verdict: Verdict;
  selfGraded: boolean;
  /** From card shown to submit. */
  msTaken: number;
  now: Date;
  /** IANA zone used to decide whether `now` is still on the session's day, e.g. `Intl.DateTimeFormat().resolvedOptions().timeZone`. */
  timeZone: string;
  /** Content bundle version the card came from. */
  bundleVersion: string;
}

export interface AnswerResult {
  reviewId: number;
  /** True when this answer completed the session and set `session.done_at`. */
  done: boolean;
}

type FsrsCard = Parameters<typeof schedule>[0];

// JSON.stringify turns the card's Date fields into ISO strings; `schedule` expects Dates back.
function parseFsrs(json: string): FsrsCard {
  const c = JSON.parse(json);
  return { ...c, due: new Date(c.due), last_review: c.last_review ? new Date(c.last_review) : undefined };
}

/** Active tracks in `position` order. */
export function getActiveTracks(): ActiveTrack[] {
  return db.getAllSync<ActiveTrack>('SELECT track, goal, position FROM active_track ORDER BY position');
}

/** Every card the learner has answered at least once, keyed by card id. */
export function getCardStates(): Map<string, CardState> {
  const rows = db.getAllSync<{ card_id: string } & CardState>('SELECT card_id, due, fsrs FROM card_state');
  return new Map(rows.map((r) => [r.card_id, { due: r.due, fsrs: r.fsrs }]));
}

type SessionRow = { local_day: string; card_ids: string; created_at: number; done_at: number | null };

export function getSession(localDay: string): Session | null {
  const r = db.getFirstSync<SessionRow>('SELECT * FROM session WHERE local_day = ?', localDay);
  return r && { localDay: r.local_day, cardIds: JSON.parse(r.card_ids), createdAt: r.created_at, doneAt: r.done_at };
}

/** Fixes the day's card list, built in `timeZone`. Throws if a session for `localDay` already exists. */
export function saveSession(localDay: string, cardIds: string[], timeZone: string): void {
  db.runSync(
    `INSERT INTO session (uid, local_day, card_ids, created_at, time_zone, synced) VALUES (${UUID_SQL}, ?, ?, ?, ?, 0)`,
    localDay,
    JSON.stringify(cardIds),
    Date.now(),
    timeZone,
  );
}

type ReviewRow = {
  id: number;
  card_id: string;
  local_day: string;
  answered_at: number;
  verdict: Verdict;
  overruled: number;
  self_graded: number;
  ms_taken: number;
  card_before: string | null;
};

/** Reviews recorded on `localDay`, oldest first. */
export function getReviews(localDay: string): Review[] {
  return db
    .getAllSync<ReviewRow>('SELECT * FROM review WHERE local_day = ? ORDER BY id', localDay)
    .map((r) => ({
      id: r.id,
      cardId: r.card_id,
      localDay: r.local_day,
      answeredAt: r.answered_at,
      verdict: r.verdict,
      overruled: r.overruled === 1,
      selfGraded: r.self_graded === 1,
      msTaken: r.ms_taken,
      cardBefore: r.card_before,
    }));
}

/**
 * Records one answer in one transaction (data-model.md "Answering"): the `review` row,
 * the rescheduled `card_state`, and `session.done_at` when this was the session's last
 * unanswered card and `now` is still on the session's day.
 * Returns null without writing when the card was already answered on `localDay`
 * (spec edge case "double submit").
 */
export function answer(a: AnswerArgs): AnswerResult | null {
  let result: AnswerResult | null = null;
  db.withTransactionSync(() => {
    const dup = db.getFirstSync<{ id: number }>(
      'SELECT id FROM review WHERE card_id = ? AND local_day = ?',
      a.cardId,
      a.localDay,
    );
    if (dup) return;

    const before = db.getFirstSync<{ fsrs: string }>('SELECT fsrs FROM card_state WHERE card_id = ?', a.cardId);
    const cardBefore = before ? before.fsrs : null;

    const { lastInsertRowId } = db.runSync(
      `INSERT INTO review (uid, card_id, local_day, answered_at, verdict, self_graded, ms_taken, card_before, bundle_version, synced)
       VALUES (${UUID_SQL}, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
      a.cardId,
      a.localDay,
      a.now.getTime(),
      a.verdict,
      a.selfGraded ? 1 : 0,
      a.msTaken,
      cardBefore,
      a.bundleVersion,
    );

    const after = schedule(cardBefore ? parseFsrs(cardBefore) : null, a.verdict, a.now);
    db.runSync(
      `INSERT INTO card_state (card_id, track, due, fsrs) VALUES (?, ?, ?, ?)
       ON CONFLICT (card_id) DO UPDATE SET due = excluded.due, fsrs = excluded.fsrs`,
      a.cardId,
      a.track,
      after.due.getTime(),
      JSON.stringify(after),
    );

    let done = false;
    const session = getSession(a.localDay);
    if (session && session.doneAt === null && localDayOf(a.now, a.timeZone) === a.localDay) {
      const answered = new Set(
        db.getAllSync<{ card_id: string }>('SELECT card_id FROM review WHERE local_day = ?', a.localDay).map((r) => r.card_id),
      );
      if (session.cardIds.every((id) => answered.has(id))) {
        db.runSync('UPDATE session SET done_at = ?, synced = 0 WHERE local_day = ?', a.now.getTime(), a.localDay);
        done = true;
      }
    }
    result = { reviewId: lastInsertRowId, done };
  });
  return result;
}

/**
 * "I was right" (spec FR-005): in one transaction, turns a typed fail into a pass and
 * re-derives `card_state` from the review's `card_before` (data-model.md "Overrule", the
 * only allowed review update). `input` is the card's input mode; the db does not hold it.
 * Writes nothing and returns false unless the review exists, is a fail, is not yet
 * overruled, and `input` is `typed`. `session.done_at` is untouched: the answer already counted.
 */
export function overrule(reviewId: number, input: Input, now: Date): boolean {
  let written = false;
  db.withTransactionSync(() => {
    const r = db.getFirstSync<ReviewRow>('SELECT * FROM review WHERE id = ?', reviewId);
    if (!r || r.verdict !== 'fail' || r.overruled !== 0 || input !== 'typed') return;

    const after = schedule(r.card_before ? parseFsrs(r.card_before) : null, 'pass', now);
    db.runSync('UPDATE card_state SET due = ?, fsrs = ? WHERE card_id = ?', after.due.getTime(), JSON.stringify(after), r.card_id);
    db.runSync("UPDATE review SET verdict = 'pass', overruled = 1, overruled_at = ?, synced = 0 WHERE id = ?", now.getTime(), reviewId);
    written = true;
  });
  return written;
}

export type TrackEventKind = 'onboarding_complete' | 'goal_change' | 'track_add' | 'track_remove';

/** A row of `track_event` (data-model.md). */
export interface TrackEvent {
  id: number;
  kind: TrackEventKind;
  track: string;
  oldGoal: Goal | null;
  newGoal: Goal | null;
  at: number;
  localDay: string;
}

function logEvent(kind: TrackEventKind, track: string, oldGoal: Goal | null, newGoal: Goal | null, now: Date, timeZone: string): void {
  db.runSync(
    `INSERT INTO track_event (uid, kind, track, old_goal, new_goal, at, local_day, synced) VALUES (${UUID_SQL}, ?, ?, ?, ?, ?, ?, 0)`,
    kind,
    track,
    oldGoal,
    newGoal,
    now.getTime(),
    localDayOf(now, timeZone),
  );
}

function goalOf(track: string): Goal | null {
  return db.getFirstSync<{ goal: Goal }>('SELECT goal FROM active_track WHERE track = ?', track)?.goal ?? null;
}

/** Replaces the active tracks with `picks`, in pick order, and logs one `onboarding_complete` per pick. */
export function completeOnboarding(picks: { track: string; goal: Goal }[], now: Date, timeZone: string): void {
  db.withTransactionSync(() => {
    db.runSync('DELETE FROM active_track');
    picks.forEach(({ track, goal }, position) => {
      db.runSync('INSERT INTO active_track (track, goal, position) VALUES (?, ?, ?)', track, goal, position);
      logEvent('onboarding_complete', track, null, goal, now, timeZone);
    });
  });
}

export function setGoal(track: string, goal: Goal, now: Date, timeZone: string): void {
  db.withTransactionSync(() => {
    const old = goalOf(track);
    db.runSync('UPDATE active_track SET goal = ? WHERE track = ?', goal, track);
    logEvent('goal_change', track, old, goal, now, timeZone);
  });
}

export function addTrack(track: string, goal: Goal, now: Date, timeZone: string): void {
  db.withTransactionSync(() => {
    db.runSync(
      'INSERT INTO active_track (track, goal, position) SELECT ?, ?, COALESCE(MAX(position) + 1, 0) FROM active_track',
      track,
      goal,
    );
    logEvent('track_add', track, null, goal, now, timeZone);
  });
}

/** Deactivates `track`; its `card_state` rows stay so a re-add resumes them (spec Decision 3). */
export function removeTrack(track: string, now: Date, timeZone: string): void {
  db.withTransactionSync(() => {
    const old = goalOf(track);
    db.runSync('DELETE FROM active_track WHERE track = ?', track);
    logEvent('track_remove', track, old, null, now, timeZone);
  });
}

export function getTrackEvents(): TrackEvent[] {
  return db
    .getAllSync<{ id: number; kind: TrackEventKind; track: string; old_goal: Goal | null; new_goal: Goal | null; at: number; local_day: string }>(
      'SELECT * FROM track_event ORDER BY id',
    )
    .map((r) => ({ id: r.id, kind: r.kind, track: r.track, oldGoal: r.old_goal, newGoal: r.new_goal, at: r.at, localDay: r.local_day }));
}
