// The web's StoragePort: the shared store (packages/store) bound to expo-sqlite on OPFS, opened
// after the browser guard (spec FR-012, edge cases "Headers missing", "Browser without OPFS", "Two tabs").
import type { StoragePort } from 'app';
import * as store from 'store';
import { guard } from '../boot/guard';
import type { GuardResult } from '../boot/types';
import { OtherTabError, openSqlite } from './sqlite';

export const DB_NAME = 'skillstreak.db';

export async function openStore(): Promise<GuardResult | 'ok'> {
  const blocked = guard();
  if (blocked) return blocked;
  try {
    store.bind(await openSqlite(DB_NAME));
  } catch (e) {
    if (e instanceof OtherTabError) return 'otherTab';
    throw e;
  }
  store.openDb();
  // Asks the browser not to evict the database under storage pressure; refusal changes nothing.
  void navigator.storage.persist?.();
  return 'ok';
}

export * from 'store';
export const storage = store satisfies StoragePort;
