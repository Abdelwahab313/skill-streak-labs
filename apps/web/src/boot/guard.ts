// The browser guard, run before the store opens (spec FR-012; edge cases "Headers missing" and
// "Browser without OPFS or SharedArrayBuffer"). The third case, another tab holding the OPFS pool,
// surfaces from `openSqlite` as `OtherTabError` and is mapped by `openStore` (T011).
import type { GuardResult } from './types';

export function guard(): Exclude<GuardResult, 'otherTab'> | null {
  if (!crossOriginIsolated) return 'headers';
  if (typeof SharedArrayBuffer === 'undefined') return 'browser';
  if (typeof navigator.storage?.getDirectory !== 'function') return 'browser';
  return null;
}
