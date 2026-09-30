// The one place the storage engine lives (spec FR-012; plan.md "Storage on the web", Path 1):
// expo-sqlite's web build, a SQLite in the origin's private file system behind a synchronous worker
// bridge. `openSqlite` opens asynchronously so the worker and the wasm are ready before the first
// synchronous call, which would otherwise spin on the bridge until its timeout; every call after
// that is the five-method handle the store binds.
import { openDatabaseAsync } from 'expo-sqlite';

// Until T008 lands `packages/store/src/sqlite.ts`, the handle is declared here with the same shape.
export type SqlParam = string | number | null;
export interface SqlDb {
  execSync(sql: string): void;
  runSync(sql: string, ...params: SqlParam[]): { lastInsertRowId: number; changes: number };
  getFirstSync<T>(sql: string, ...params: SqlParam[]): T | null;
  getAllSync<T>(sql: string, ...params: SqlParam[]): T[];
  withTransactionSync(task: () => void): void;
}

/** Thrown when another tab holds the OPFS access-handle pool (spec edge case "Two tabs at once"). */
export class OtherTabError extends Error {}

export async function openSqlite(name: string): Promise<SqlDb> {
  try {
    return await openDatabaseAsync(name);
  } catch (e) {
    // The pool's `create` fails with NoModificationAllowedError when the handles are taken.
    const message = e instanceof Error ? `${e.name} ${e.message}` : String(e);
    if (/NoModificationAllowedError|access handle|AccessHandlePoolVFS/i.test(message)) throw new OtherTabError(message);
    throw e;
  }
}
