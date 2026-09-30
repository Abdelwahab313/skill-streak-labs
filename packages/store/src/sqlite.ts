// The five synchronous calls the store makes, satisfied by expo-sqlite's handle on mobile and on the
// web (plan.md "Storage on the web") and by node:sqlite in tests.
export type SqlParam = string | number | null;

export interface SqlDb {
  execSync(sql: string): void;
  runSync(sql: string, ...params: SqlParam[]): { lastInsertRowId: number; changes: number };
  getFirstSync<T>(sql: string, ...params: SqlParam[]): T | null;
  getAllSync<T>(sql: string, ...params: SqlParam[]): T[];
  withTransactionSync(task: () => void): void;
}

let bound: SqlDb | null = null;

/** Each client binds its database handle once, before `openDb()`. */
export function bind(handle: SqlDb): void {
  bound = handle;
}

function current(): SqlDb {
  if (!bound) throw new Error('store not bound');
  return bound;
}

/** Forwards every call to the bound handle, so modules can hold `db` before a client binds one. */
export const db: SqlDb = {
  execSync: (sql) => current().execSync(sql),
  runSync: (sql, ...params) => current().runSync(sql, ...params),
  getFirstSync: <T>(sql: string, ...params: SqlParam[]) => current().getFirstSync<T>(sql, ...params),
  getAllSync: <T>(sql: string, ...params: SqlParam[]) => current().getAllSync<T>(sql, ...params),
  withTransactionSync: (task) => current().withTransactionSync(task),
};
