// Appearance (014 FR-004, FR-005): kv holds the learner's choice; localStorage mirrors it so
// public/appearance.js can set <html data-appearance> before the first paint. `system` follows the
// OS through tokens.css alone.
import { useCallback, useState } from 'react';
import type { StoragePort } from 'app';

export type Appearance = 'system' | 'dark' | 'light';
export const APPEARANCES: readonly Appearance[] = ['system', 'dark', 'light'];

const KV_KEY = 'appearance';
const LOCAL_KEY = 'ss.appearance';

function isAppearance(value: string | null): value is Appearance {
  return value === 'system' || value === 'dark' || value === 'light';
}

function apply(value: Appearance): void {
  try {
    localStorage.setItem(LOCAL_KEY, value);
  } catch {
    // Storage blocked: the attribute still applies for this page.
  }
  document.documentElement.dataset.appearance = value;
}

export function readAppearance(storage: Pick<StoragePort, 'getKv'>): Appearance {
  const value = storage.getKv(KV_KEY);
  return isAppearance(value) ? value : 'system';
}

export function setAppearance(storage: Pick<StoragePort, 'setKv'>, value: Appearance): void {
  storage.setKv(KV_KEY, value);
  apply(value);
}

/** kv wins over whatever appearance.js painted from localStorage (spec edge case "Appearance flash"). */
export function reconcileAppearance(storage: Pick<StoragePort, 'getKv'>): Appearance {
  const value = readAppearance(storage);
  apply(value);
  return value;
}

export function useAppearance(storage: StoragePort) {
  const [appearance, setValue] = useState(() => reconcileAppearance(storage));
  const set = useCallback(
    (value: Appearance) => {
      setAppearance(storage, value);
      setValue(value);
    },
    [storage],
  );
  return { appearance, setAppearance: set };
}
