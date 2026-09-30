// The five-method handle over Node's built-in node:sqlite, so the store's SQL and transactions run
// for real in tests. `raw` is the underlying database, for assertions on the schema.
import type { DatabaseSync } from 'node:sqlite';
import type { SqlDb, SqlParam } from '../src/sqlite';

export function openNodeDb(): SqlDb & { raw: DatabaseSync } {
  // Loaded at run time: a static import breaks under jsdom test environments, which bundle for the browser.
  const { DatabaseSync: Database } = process.getBuiltinModule('node:sqlite');
  const sqlite = new Database(':memory:');
  return {
    raw: sqlite,
    execSync: (sql) => sqlite.exec(sql),
    runSync: (sql, ...params: SqlParam[]) => {
      const r = sqlite.prepare(sql).run(...params);
      return { lastInsertRowId: Number(r.lastInsertRowid), changes: Number(r.changes) };
    },
    getFirstSync: <T>(sql: string, ...params: SqlParam[]) => (sqlite.prepare(sql).get(...params) ?? null) as T | null,
    getAllSync: <T>(sql: string, ...params: SqlParam[]) => sqlite.prepare(sql).all(...params) as T[],
    withTransactionSync: (task) => {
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
}
