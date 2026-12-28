import { db } from './sqlite';
import {
  answerXp, localDay as localDayOf, replay, schedule, totalXp, trackXp,
  type DayRecord, type Input, type Verdict, type XpFloor, type XpRow,
} from 'core';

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
  // 4: the install outbox and the payer-signal outbox (specs/1-mvp/005-instrumentation/data-model.md "Migration 4").
  `
ALTER TABLE session ADD COLUMN install_synced INTEGER NOT NULL DEFAULT 0;
ALTER TABLE session ADD COLUMN event_captured INTEGER NOT NULL DEFAULT 0;
-- No PostHog backfill: days done before 005 are pre-beta (spec edge case).
UPDATE session SET event_captured = 1 WHERE done_at IS NOT NULL;

CREATE TABLE payer_signal (
  uid TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('fake_door_tap', 'fake_door_invite', 'work_domain')),
  door TEXT CHECK (door IN ('pro', 'team')),
  email TEXT,
  domain TEXT,
  at INTEGER NOT NULL,
  synced INTEGER NOT NULL DEFAULT 0
);
`,
  // 5: XP per review (specs/1-mvp/016-track-map/plan.md "Migration 5"). An old wrong answer counts 1 at
  // once; an old right one is held until its card's difficulty arrives.
  `
ALTER TABLE review ADD COLUMN xp INTEGER NOT NULL DEFAULT 0;
ALTER TABLE review ADD COLUMN xp_held INTEGER NOT NULL DEFAULT 0 CHECK (xp_held IN (0, 1));
UPDATE review SET xp = 1 WHERE verdict = 'fail';
UPDATE review SET xp_held = 1 WHERE verdict = 'pass';
`,
];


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
  /** XP counted so far; never goes down. */
  xp: number;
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
  /** Undefined while the loaded bundle does not carry it; a right answer's XP is then held. */
  difficulty?: number;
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
  xp: number;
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
      xp: r.xp,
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

    const { xp, held } = answerXp(a.verdict, a.difficulty);
    const { lastInsertRowId } = db.runSync(
      `INSERT INTO review (uid, card_id, local_day, answered_at, verdict, self_graded, ms_taken, card_before, bundle_version, xp, xp_held, synced)
       VALUES (${UUID_SQL}, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
      a.cardId,
      a.localDay,
      a.now.getTime(),
      a.verdict,
      a.selfGraded ? 1 : 0,
      a.msTaken,
      cardBefore,
      a.bundleVersion,
      xp,
      held ? 1 : 0,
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
export function overrule(reviewId: number, input: Input, now: Date, difficulty?: number): boolean {
  let written = false;
  db.withTransactionSync(() => {
    const r = db.getFirstSync<ReviewRow>('SELECT * FROM review WHERE id = ?', reviewId);
    if (!r || r.verdict !== 'fail' || r.overruled !== 0 || input !== 'typed') return;

    const after = schedule(r.card_before ? parseFsrs(r.card_before) : null, 'pass', now);
    db.runSync('UPDATE card_state SET due = ?, fsrs = ? WHERE card_id = ?', after.due.getTime(), JSON.stringify(after), r.card_id);
    const { xp, held } = answerXp('pass', difficulty);
    db.runSync(
      "UPDATE review SET verdict = 'pass', overruled = 1, overruled_at = ?, xp = max(xp, ?), xp_held = ?, synced = 0 WHERE id = ?",
      now.getTime(),
      xp,
      held ? 1 : 0,
      reviewId,
    );
    written = true;
  });
  return written;
}

/** Every review's XP with its card's home track; rows of removed and retired tracks included. */
export function xpRows(): XpRow[] {
  return db.getAllSync<XpRow>('SELECT r.id, c.track, r.xp FROM review r JOIN card_state c ON c.card_id = r.card_id');
}

/** Right answers whose XP waits for their card's difficulty. */
export function heldXp(): { id: number; cardId: string; track: string }[] {
  return db.getAllSync('SELECT r.id, r.card_id AS cardId, c.track FROM review r JOIN card_state c ON c.card_id = r.card_id WHERE r.xp_held = 1 ORDER BY r.id');
}

export function settleXp(rows: { id: number; xp: number }[]): void {
  db.withTransactionSync(() => {
    rows.forEach((r) => db.runSync('UPDATE review SET xp = max(xp, ?), xp_held = 0 WHERE id = ?', r.xp, r.id));
  });
}

/** Track XP and the total as shown, never below what this install showed before a restore. */
export function xpShown(practice = 0): { byTrack: Record<string, number>; total: number } {
  const floor = getKv('xp_floor');
  const byTrack = trackXp(xpRows(), floor === null ? undefined : (JSON.parse(floor) as XpFloor));
  return { byTrack, total: totalXp(byTrack, practice) };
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

// Sync (specs/1-mvp/003-api-sync/contracts/api.md). Wire shapes are the API's, snake_case.

export interface WireReview {
  id: string;
  card_id: string;
  track: string;
  local_day: string;
  answered_at: number;
  verdict: Verdict;
  overruled: boolean;
  overruled_at: number | null;
  self_graded: boolean;
  ms_taken: number;
  bundle_version: string | null;
}

export interface WireSession {
  id: string;
  local_day: string;
  card_ids: string[];
  created_at: number;
  done_at: number | null;
  time_zone: string | null;
}

export interface WireTrackEvent {
  id: string;
  kind: TrackEventKind;
  track: string;
  old_goal: Goal | null;
  new_goal: Goal | null;
  at: number;
  local_day: string;
}

/** Unsynced rows, as the `reviews`, `sessions` and `track_events` of `POST /v1/sync`. */
export interface Batch {
  reviews: WireReview[];
  sessions: WireSession[];
  track_events: WireTrackEvent[];
}

/** Body of `GET /v1/me/export`. */
export interface ExportData extends Batch {
  active_tracks: ActiveTrack[];
  time_zone: string | null;
}

export function getKv(key: string): string | null {
  return db.getFirstSync<{ value: string }>('SELECT value FROM kv WHERE key = ?', key)?.value ?? null;
}

export function setKv(key: string, value: string): void {
  db.runSync('INSERT INTO kv (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', key, value);
}

/** Up to `limit` unsynced rows per table, oldest first. */
export function pendingBatch(limit: number): Batch {
  const reviews = db
    .getAllSync<{
      uid: string; card_id: string; track: string; local_day: string; answered_at: number; verdict: Verdict;
      overruled: number; overruled_at: number | null; self_graded: number; ms_taken: number; bundle_version: string | null;
    }>(
      `SELECT r.uid, r.card_id, c.track, r.local_day, r.answered_at, r.verdict, r.overruled, r.overruled_at,
              r.self_graded, r.ms_taken, r.bundle_version
       FROM review r JOIN card_state c ON c.card_id = r.card_id
       WHERE r.synced = 0 ORDER BY r.id LIMIT ?`,
      limit,
    )
    .map(({ uid, overruled, self_graded, ...r }) => ({ id: uid, ...r, overruled: overruled === 1, self_graded: self_graded === 1 }));
  const sessions = db
    .getAllSync<{ uid: string; local_day: string; card_ids: string; created_at: number; done_at: number | null; time_zone: string | null }>(
      'SELECT uid, local_day, card_ids, created_at, done_at, time_zone FROM session WHERE synced = 0 ORDER BY created_at LIMIT ?',
      limit,
    )
    .map(({ uid, card_ids, ...x }) => ({ id: uid, ...x, card_ids: JSON.parse(card_ids) }));
  const track_events = db
    .getAllSync<{ uid: string; kind: TrackEventKind; track: string; old_goal: Goal | null; new_goal: Goal | null; at: number; local_day: string }>(
      'SELECT uid, kind, track, old_goal, new_goal, at, local_day FROM track_event WHERE synced = 0 ORDER BY id LIMIT ?',
      limit,
    )
    .map(({ uid, ...e }) => ({ id: uid, ...e }));
  return { reviews, sessions, track_events };
}

/** After a 200 for `batch`: marks its rows synced unless they changed since `pendingBatch` read them. */
export function markSynced(batch: Batch): void {
  db.withTransactionSync(() => {
    batch.reviews.forEach((r) => db.runSync('UPDATE review SET synced = 1 WHERE uid = ? AND overruled = ?', r.id, r.overruled ? 1 : 0));
    batch.sessions.forEach((x) => db.runSync('UPDATE session SET synced = 1 WHERE uid = ? AND done_at IS ?', x.id, x.done_at));
    batch.track_events.forEach((e) => db.runSync('UPDATE track_event SET synced = 1 WHERE uid = ?', e.id));
  });
}

/** Rows not yet uploaded; shown before sign-out (003 US4 AS1). */
export function unsyncedCount(): number {
  const b = pendingBatch(Number.MAX_SAFE_INTEGER);
  return b.reviews.length + b.sessions.length + b.track_events.length;
}

/** FR-012 "this phone": after the account's rows are deleted, every local row is uploaded again. */
export function markAllUnsynced(): void {
  db.withTransactionSync(() => {
    ['review', 'session', 'track_event'].forEach((t) => db.runSync(`UPDATE ${t} SET synced = 0`));
  });
}

/** After account deletion (FR-006): back to a fresh install, except the install id (FR-017). */
export function wipeLocal(): void {
  db.withTransactionSync(() => {
    ['review', 'session', 'card_state', 'active_track', 'track_event', 'payer_signal'].forEach((t) => db.runSync(`DELETE FROM ${t}`));
    db.runSync("DELETE FROM kv WHERE key <> 'install_id'");
  });
}

// Install outbox (specs/1-mvp/005-instrumentation/contracts/api.md "POST /v1/install/sync"). Wire shapes are the API's.

/** One done day as an install-only record; `time_zone` is null for a session saved before 003. */
export interface WireInstallDay {
  local_day: string;
  done_at: number;
  time_zone: string | null;
}

export type Door = 'pro' | 'team';
export type SignalKind = 'fake_door_tap' | 'fake_door_invite' | 'work_domain';

/** A payer signal; only the fields its kind allows are present. */
export interface WireSignal {
  id: string;
  kind: SignalKind;
  door?: Door;
  email?: string;
  domain?: string;
  at: number;
}

/** Body of `POST /v1/install/sync`. */
export interface InstallBatch {
  install_id: string;
  days: WireInstallDay[];
  signals: WireSignal[];
  /** 004: days the install opened with nothing due. */
  empty_days: string[];
}

export type InstallOutbox = Pick<InstallBatch, 'days' | 'signals' | 'empty_days'>;

const DAY_COLUMNS = 'local_day, done_at, time_zone';
/** A session built with nothing due (001: saved with no cards). */
const EMPTY_SESSION = "card_ids = '[]' AND done_at IS NULL";

/** Up to `limit` done days not yet reported for this install, and up to `limit` unsent payer signals. */
export function pendingInstallBatch(limit: number): InstallOutbox {
  const days = db.getAllSync<WireInstallDay>(
    `SELECT ${DAY_COLUMNS} FROM session WHERE done_at IS NOT NULL AND install_synced = 0 ORDER BY local_day LIMIT ?`,
    limit,
  );
  const signals = db
    .getAllSync<{ uid: string; kind: SignalKind; door: Door | null; email: string | null; domain: string | null; at: number }>(
      'SELECT uid, kind, door, email, domain, at FROM payer_signal WHERE synced = 0 ORDER BY at, rowid LIMIT ?',
      limit,
    )
    .map(({ uid, kind, door, email, domain, at }) => ({
      id: uid,
      kind,
      ...(door === null ? {} : { door }),
      ...(email === null ? {} : { email }),
      ...(domain === null ? {} : { domain }),
      at,
    }));
  const empty_days = db
    .getAllSync<{ local_day: string }>(
      `SELECT local_day FROM session WHERE ${EMPTY_SESSION} AND install_synced = 0 ORDER BY local_day LIMIT ?`,
      limit,
    )
    .map((r) => r.local_day);
  return { days, signals, empty_days };
}

/** After a 200 for `batch`: marks exactly the days and signals it held as sent. */
export function markInstallSynced(batch: InstallOutbox): void {
  db.withTransactionSync(() => {
    batch.days.forEach((d) => db.runSync('UPDATE session SET install_synced = 1 WHERE local_day = ? AND done_at IS NOT NULL', d.local_day));
    batch.signals.forEach((s) => db.runSync('UPDATE payer_signal SET synced = 1 WHERE uid = ?', s.id));
    batch.empty_days.forEach((d) => db.runSync(`UPDATE session SET install_synced = 1 WHERE local_day = ? AND ${EMPTY_SESSION}`, d));
  });
}

/** 004: done days and nothing-due days, the input of core `computeStreak`. */
export function dayRecords(): DayRecord[] {
  return db
    .getAllSync<{ local_day: string; done: number }>(
      `SELECT local_day, done_at IS NOT NULL AS done FROM session WHERE done_at IS NOT NULL OR ${EMPTY_SESSION} ORDER BY local_day`,
    )
    .map((r) => ({ day: r.local_day, status: r.done ? 'done' : 'empty' }));
}

/** Done days whose `daily_session_done` event has not been handed to the SDK yet (FR-017). */
export function uncapturedDoneDays(): WireInstallDay[] {
  return db.getAllSync<WireInstallDay>(`SELECT ${DAY_COLUMNS} FROM session WHERE done_at IS NOT NULL AND event_captured = 0 ORDER BY local_day`);
}

export function markCaptured(localDay: string): void {
  db.runSync('UPDATE session SET event_captured = 1 WHERE local_day = ?', localDay);
}

function recordSignal(kind: SignalKind, door: Door | null, email: string | null, domain: string | null): void {
  db.runSync(
    `INSERT INTO payer_signal (uid, kind, door, email, domain, at, synced) VALUES (${UUID_SQL}, ?, ?, ?, ?, ?, 0)`,
    kind,
    door,
    email,
    domain,
    Date.now(),
  );
}

// FR-022: the one function per payer-signal record that 006 calls. Each stores the row and queues it for the next sync.

export function recordFakeDoorTap(door: Door): void {
  recordSignal('fake_door_tap', door, null, null);
}

export function recordInvite(door: Door, email: string): void {
  recordSignal('fake_door_invite', door, email, null);
}

/** The domain only; the work email itself never leaves the device (FR-021). */
export function recordWorkDomain(domain: string): void {
  recordSignal('work_domain', null, null, domain);
}

/** What the phone holds, for the FR-012 "keep which" comparison; `lastDay` is the latest answered learner day. */
export function localSummary(): { daysDone: number; activeTracks: string[]; lastDay: string | null } {
  const daysDone = db.getFirstSync<{ n: number }>('SELECT count(DISTINCT local_day) AS n FROM session WHERE done_at IS NOT NULL')!.n;
  const lastDay = db.getFirstSync<{ d: string | null }>('SELECT max(local_day) AS d FROM review')!.d;
  return { daysDone, activeTracks: getActiveTracks().map((t) => t.track), lastDay };
}

export function hasLocalData(): boolean {
  return db.getFirstSync('SELECT 1 FROM review UNION ALL SELECT 1 FROM active_track LIMIT 1') !== null;
}

/**
 * Restore (data-model.md "Restore"): in one transaction, replaces the learner's rows with
 * `data`, marked synced, rebuilds `card_state` and `card_before` with core `replay`, and
 * records `learnerId`. `install_id` and the timezone keys stay. The track XP shown before
 * becomes the floor of the rebuilt rows (016 AC-46).
 */
export function replaceAll(data: ExportData, learnerId: string): void {
  const { cards, before } = replay(
    data.reviews.map((r) => ({
      uid: r.id, cardId: r.card_id, verdict: r.verdict, answeredAt: r.answered_at, overruled: r.overruled, overruledAt: r.overruled_at,
    })),
  );
  const trackOf = new Map(data.reviews.map((r) => [r.card_id, r.track]));

  // One session per local day: the done one, else the earliest.
  const sessions = new Map<string, WireSession>();
  for (const x of data.sessions) {
    const kept = sessions.get(x.local_day);
    const undone = (y: WireSession) => (y.done_at === null ? 1 : 0);
    if (!kept || undone(x) < undone(kept) || (undone(x) === undone(kept) && x.created_at < kept.created_at)) sessions.set(x.local_day, x);
  }

  db.withTransactionSync(() => {
    const { byTrack } = xpShown();
    ['review', 'session', 'card_state', 'active_track', 'track_event'].forEach((t) => db.runSync(`DELETE FROM ${t}`));
    for (const r of data.reviews) {
      const b = before.get(r.id);
      const { xp, held } = answerXp(r.verdict);
      db.runSync(
        `INSERT INTO review (uid, card_id, local_day, answered_at, verdict, overruled, overruled_at, self_graded, ms_taken, card_before, bundle_version, xp, xp_held, synced)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
        r.id, r.card_id, r.local_day, r.answered_at, r.verdict, r.overruled ? 1 : 0, r.overruled_at, r.self_graded ? 1 : 0,
        r.ms_taken, b ? JSON.stringify(b) : null, r.bundle_version, xp, held ? 1 : 0,
      );
    }
    for (const [cardId, card] of cards) {
      db.runSync('INSERT INTO card_state (card_id, track, due, fsrs) VALUES (?, ?, ?, ?)', cardId, trackOf.get(cardId)!, card.due.getTime(), JSON.stringify(card));
    }
    // Restored days were reported and captured by the install that did them (005 data-model.md "Restore").
    for (const x of sessions.values()) {
      db.runSync(
        'INSERT INTO session (uid, local_day, card_ids, created_at, done_at, time_zone, synced, install_synced, event_captured) VALUES (?, ?, ?, ?, ?, ?, 1, 1, 1)',
        x.id, x.local_day, JSON.stringify(x.card_ids), x.created_at, x.done_at, x.time_zone,
      );
    }
    for (const t of data.active_tracks) {
      db.runSync('INSERT INTO active_track (track, goal, position) VALUES (?, ?, ?)', t.track, t.goal, t.position);
    }
    for (const e of data.track_events) {
      db.runSync(
        'INSERT INTO track_event (uid, kind, track, old_goal, new_goal, at, local_day, synced) VALUES (?, ?, ?, ?, ?, ?, ?, 1)',
        e.id, e.kind, e.track, e.old_goal, e.new_goal, e.at, e.local_day,
      );
    }
    const upTo = db.getFirstSync<{ id: number | null }>('SELECT max(id) AS id FROM review')!.id ?? 0;
    setKv('xp_floor', JSON.stringify({ upTo, byTrack } satisfies XpFloor));
    setKv('learner_id', learnerId);
  });
}
