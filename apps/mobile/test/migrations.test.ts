// Schema migrations in db.ts against a real SQLite (node:sqlite). Unlike db.test.ts, every
// case reloads db.ts, and so gets a fresh in-memory database, because migrations start from
// a database's initial state.
/// <reference types="node" />

import type { DatabaseSync } from 'node:sqlite';

jest.mock('expo-sqlite', () => ({
  openDatabaseSync: () => {
    const { DatabaseSync } = process.getBuiltinModule('node:sqlite');
    const sqlite = new DatabaseSync(':memory:');
    (globalThis as { mockSqlite?: DatabaseSync }).mockSqlite = sqlite;
    return {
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
    };
  },
}));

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
  let db!: Db;
  jest.isolateModules(() => {
    db = require('../src/db');
  });
  return { db, sqlite: (globalThis as unknown as { mockSqlite: DatabaseSync }).mockSqlite };
}

const version = (sqlite: DatabaseSync) =>
  (sqlite.prepare('PRAGMA user_version').get() as { user_version: number }).user_version;
const tables = (sqlite: DatabaseSync) =>
  (sqlite.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all() as { name: string }[]).map(
    (r) => r.name,
  );
const count = (sqlite: DatabaseSync, table: string) =>
  (sqlite.prepare(`SELECT count(*) AS n FROM ${table}`).get() as { n: number }).n;

describe('migrations', () => {
  it('bring a fresh database to the latest version with no active track', () => {
    const { db, sqlite } = load();
    db.openDb();
    expect(version(sqlite)).toBe(2);
    expect(tables(sqlite)).toEqual(['active_track', 'card_state', 'review', 'session', 'track_event']);
    expect(count(sqlite, 'active_track')).toBe(0);
  });

  it('clear the dev seed on a 001 database and keep its learner data', () => {
    const { db, sqlite } = load();
    sqlite.exec(SCHEMA_001);
    sqlite.exec(`INSERT INTO card_state VALUES ('go-L2-01-q01', 'go', 0, '{}')`);
    sqlite.exec(`INSERT INTO review (card_id, local_day, answered_at, verdict, self_graded, ms_taken)
                 VALUES ('go-L2-01-q01', '2026-09-27', 0, 'pass', 0, 1500)`);
    expect(version(sqlite)).toBe(0);

    db.openDb();

    expect(version(sqlite)).toBe(2);
    expect(count(sqlite, 'active_track')).toBe(0);
    expect(count(sqlite, 'card_state')).toBe(1);
    expect(count(sqlite, 'review')).toBe(1);
  });

  it('are a no-op on a second open', () => {
    const { db, sqlite } = load();
    db.openDb();
    sqlite.exec(`INSERT INTO active_track VALUES ('go', 'learn', 0)`);
    db.openDb();
    expect(version(sqlite)).toBe(2);
    expect(count(sqlite, 'active_track')).toBe(1);
  });

  it('roll back a failing migration together with its version bump', () => {
    const { db, sqlite } = load();
    db.openDb();
    db.MIGRATIONS.push('CREATE TABLE partial (a TEXT); INSERT INTO no_such_table VALUES (1);');
    expect(() => db.openDb()).toThrow();
    expect(version(sqlite)).toBe(2);
    expect(tables(sqlite)).not.toContain('partial');
  });
});
