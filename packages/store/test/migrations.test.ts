// Schema migrations in db.ts against a real SQLite (node:sqlite). Unlike db.test.ts, every
// case binds a fresh in-memory database, because migrations start from
// a database's initial state.

import type { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import * as dbModule from '../src/db';
import { bind } from '../src/sqlite';
import { openNodeDb } from './nodeSqlite';

type Db = typeof import('../src/db');

// The schema every install before 002 created, dev seed included (db.ts:6-41 at ae8b54b).
const SCHEMA_001 = `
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

INSERT INTO active_track (track, goal, position)
  SELECT 'go', 'refresh', 0 WHERE NOT EXISTS (SELECT 1 FROM active_track);
`;

function load(): { db: Db; sqlite: DatabaseSync } {
  const handle = openNodeDb();
  bind(handle);
  return { db: dbModule, sqlite: handle.raw };
}

const version = (sqlite: DatabaseSync) =>
  (sqlite.prepare('PRAGMA user_version').get() as { user_version: number }).user_version;
const tables = (sqlite: DatabaseSync) =>
  (sqlite.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all() as { name: string }[]).map(
    (r) => r.name,
  );
const installId = (sqlite: DatabaseSync) =>
  (sqlite.prepare("SELECT value FROM kv WHERE key = 'install_id'").get() as { value: string } | undefined)?.value;
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const count = (sqlite: DatabaseSync, table: string) =>
  (sqlite.prepare(`SELECT count(*) AS n FROM ${table}`).get() as { n: number }).n;

describe('migrations', () => {
  it('bring a fresh database to the latest version with no active track', () => {
    const { db, sqlite } = load();
    db.openDb();
    expect(version(sqlite)).toBe(5);
    expect(tables(sqlite)).toEqual(['active_track', 'card_state', 'kv', 'payer_signal', 'review', 'session', 'track_event']);
    expect(count(sqlite, 'active_track')).toBe(0);
    expect(installId(sqlite)).toMatch(UUID_V4);
  });

  it('clear the dev seed on a 001 database and keep its learner data', () => {
    const { db, sqlite } = load();
    sqlite.exec(SCHEMA_001);
    sqlite.exec(`INSERT INTO card_state VALUES ('go-L2-01-q01', 'go', 0, '{}')`);
    sqlite.exec(`INSERT INTO review (card_id, local_day, answered_at, verdict, self_graded, ms_taken)
                 VALUES ('go-L2-01-q01', '2026-09-27', 0, 'pass', 0, 1500)`);
    expect(version(sqlite)).toBe(0);

    db.openDb();

    expect(version(sqlite)).toBe(5);
    expect(count(sqlite, 'active_track')).toBe(0);
    expect(count(sqlite, 'card_state')).toBe(1);
    expect(count(sqlite, 'review')).toBe(1);
  });

  it('are a no-op on a second open', () => {
    const { db, sqlite } = load();
    db.openDb();
    sqlite.exec(`INSERT INTO active_track VALUES ('go', 'learn', 0)`);
    const id = installId(sqlite);
    db.openDb();
    expect(version(sqlite)).toBe(5);
    expect(count(sqlite, 'active_track')).toBe(1);
    expect(count(sqlite, 'kv')).toBe(1);
    expect(installId(sqlite)).toBe(id);
  });

  it('give every 002 row a distinct uid, mark it unsynced and leave its data unchanged', () => {
    const { db, sqlite } = load();
    db.MIGRATIONS.slice(0, 2).forEach((sql) => sqlite.exec(sql));
    sqlite.exec('PRAGMA user_version = 2');
    sqlite.exec(`
      INSERT INTO review (card_id, local_day, answered_at, verdict, overruled, self_graded, ms_taken, card_before) VALUES
        ('a', '2026-09-26', 1, 'pass', 0, 0, 1000, NULL),
        ('b', '2026-09-26', 2, 'pass', 1, 0, 2000, '{}'),
        ('a', '2026-09-27', 3, 'fail', 0, 1, 3000, '{}');
      INSERT INTO session (local_day, card_ids, created_at, done_at) VALUES
        ('2026-09-26', '["a","b"]', 10, 20),
        ('2026-09-27', '["a"]', 30, NULL);
      INSERT INTO track_event (kind, track, old_goal, new_goal, at, local_day) VALUES
        ('onboarding_complete', 'go', NULL, 'learn', 5, '2026-09-26'),
        ('goal_change', 'go', 'learn', 'refresh', 6, '2026-09-27');
    `);
    const dataCols = {
      review: 'id, card_id, local_day, answered_at, verdict, overruled, self_graded, ms_taken, card_before',
      session: 'local_day, card_ids, created_at, done_at',
      track_event: 'id, kind, track, old_goal, new_goal, at, local_day',
    };
    const rows = (table: keyof typeof dataCols) => sqlite.prepare(`SELECT ${dataCols[table]} FROM ${table} ORDER BY 1`).all();
    const before = { review: rows('review'), session: rows('session'), track_event: rows('track_event') };

    db.openDb();

    expect(version(sqlite)).toBe(5);
    const uids: string[] = [];
    for (const table of ['review', 'session', 'track_event'] as const) {
      expect(rows(table)).toEqual(before[table]);
      for (const r of sqlite.prepare(`SELECT uid, synced FROM ${table}`).all() as { uid: string; synced: number }[]) {
        expect(r.uid).toMatch(UUID_V4);
        expect(r.synced).toBe(0);
        uids.push(r.uid);
      }
    }
    expect(uids).toHaveLength(7);
    expect(new Set(uids).size).toBe(7);
    expect(sqlite.prepare('SELECT count(*) AS n FROM review WHERE bundle_version IS NOT NULL OR overruled_at IS NOT NULL').get()).toEqual({ n: 0 });
    expect(sqlite.prepare('SELECT count(*) AS n FROM session WHERE time_zone IS NOT NULL').get()).toEqual({ n: 0 });
    expect(installId(sqlite)).toMatch(UUID_V4);
  });

  it('mark done sessions captured and every session unsent on a 003 database, rows otherwise unchanged (005 migration 4)', () => {
    const { db, sqlite } = load();
    db.MIGRATIONS.slice(0, 3).forEach((sql) => sqlite.exec(sql));
    sqlite.exec('PRAGMA user_version = 3');
    sqlite.exec(`
      INSERT INTO session (uid, local_day, card_ids, created_at, done_at, time_zone, synced) VALUES
        ('u1', '2026-09-26', '["a"]', 10, 20, 'Europe/Berlin', 1),
        ('u2', '2026-09-27', '["b"]', 30, NULL, 'Europe/Berlin', 0),
        ('u3', '2026-09-28', '["c"]', 40, 50, NULL, 0);
    `);
    const cols = 'uid, local_day, card_ids, created_at, done_at, time_zone, synced';
    const before = sqlite.prepare(`SELECT ${cols} FROM session ORDER BY local_day`).all();

    db.openDb();

    expect(version(sqlite)).toBe(5);
    expect(sqlite.prepare(`SELECT ${cols} FROM session ORDER BY local_day`).all()).toEqual(before);
    expect(sqlite.prepare('SELECT local_day, install_synced, event_captured FROM session ORDER BY local_day').all()).toEqual([
      { local_day: '2026-09-26', install_synced: 0, event_captured: 1 },
      { local_day: '2026-09-27', install_synced: 0, event_captured: 0 },
      { local_day: '2026-09-28', install_synced: 0, event_captured: 1 },
    ]);
    expect(tables(sqlite)).toContain('payer_signal');
    expect(count(sqlite, 'payer_signal')).toBe(0);
  });

  it.each([3, 4])('count old wrong answers as 1 and hold old right ones, from version %i (016 migration 5)', (from) => {
    const { db, sqlite } = load();
    db.MIGRATIONS.slice(0, from).forEach((sql) => sqlite.exec(sql));
    sqlite.exec(`PRAGMA user_version = ${from}`);
    sqlite.exec(`
      INSERT INTO card_state VALUES ('a', 'go', 0, '{}'), ('b', 'go', 0, '{}'), ('c', 'sql', 0, '{}');
      INSERT INTO review (uid, card_id, local_day, answered_at, verdict, overruled, overruled_at, self_graded, ms_taken, synced) VALUES
        ('u1', 'a', '2026-11-01', 1, 'pass', 0, NULL, 0, 1000, 1),
        ('u2', 'b', '2026-11-01', 2, 'pass', 1, 3, 0, 1000, 1),
        ('u3', 'c', '2026-11-01', 4, 'fail', 0, NULL, 1, 1000, 0);
    `);
    const cols = 'id, uid, card_id, local_day, answered_at, verdict, overruled, overruled_at, self_graded, ms_taken, synced';
    const before = sqlite.prepare(`SELECT ${cols} FROM review ORDER BY id`).all();

    db.openDb();

    expect(version(sqlite)).toBe(5);
    expect(sqlite.prepare(`SELECT ${cols} FROM review ORDER BY id`).all()).toEqual(before);
    expect(sqlite.prepare('SELECT uid, xp, xp_held FROM review ORDER BY id').all()).toEqual([
      { uid: 'u1', xp: 0, xp_held: 1 },
      { uid: 'u2', xp: 0, xp_held: 1 },
      { uid: 'u3', xp: 1, xp_held: 0 },
    ]);
    expect(db.xpShown()).toEqual({ byTrack: { go: 0, sql: 1 }, total: 1 });
    expect(db.heldXp()).toEqual([
      { id: 1, cardId: 'a', track: 'go' },
      { id: 2, cardId: 'b', track: 'go' },
    ]);
  });

  it('roll back migration 4 together with its version bump when it fails', () => {
    const { db, sqlite } = load();
    db.MIGRATIONS.slice(0, 3).forEach((sql) => sqlite.exec(sql));
    sqlite.exec('PRAGMA user_version = 3');
    // A stray table of that name makes migration 4's CREATE TABLE fail after its ALTERs ran.
    sqlite.exec('CREATE TABLE payer_signal (x TEXT)');
    expect(() => db.openDb()).toThrow();
    expect(version(sqlite)).toBe(3);
    const columns = (sqlite.prepare('PRAGMA table_info(session)').all() as { name: string }[]).map((c) => c.name);
    expect(columns).not.toContain('install_synced');
    expect(columns).not.toContain('event_captured');
  });

  it('roll back a failing migration together with its version bump', () => {
    const { db, sqlite } = load();
    db.openDb();
    db.MIGRATIONS.push('CREATE TABLE partial (a TEXT); INSERT INTO no_such_table VALUES (1);');
    expect(() => db.openDb()).toThrow();
    expect(version(sqlite)).toBe(5);
    expect(tables(sqlite)).not.toContain('partial');
  });
});
