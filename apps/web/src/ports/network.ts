// The web's NetworkPort: the shared sync engine (packages/store) as the `web` platform, retrying
// only while the page is visible, and `online` as the reachability signal (spec FR-013, FR-016).
import type { NetworkPort } from 'app';
import { createSync, noteTimeZone, type SyncDeps } from 'store';
import pkg from '../../package.json';

/** Sent as `X-App-Version`; the API compares it with `MIN_WEB_VERSION` (spec FR-017). */
export const APP_VERSION = pkg.version;

type NetworkDeps = Pick<SyncDeps, 'auth' | 'captureDayDone'> & Partial<Pick<SyncDeps, 'apiUrl' | 'fetch'>>;

export function createNetwork(deps: NetworkDeps): NetworkPort {
  const engine = createSync({
    // Unbound on purpose: `window.fetch` throws "Illegal invocation" when called as another object's method.
    fetch: deps.fetch ?? ((url, init) => window.fetch(url, init)),
    apiUrl: deps.apiUrl ?? import.meta.env.VITE_API_URL ?? '',
    auth: deps.auth,
    version: APP_VERSION,
    platform: 'web',
    isForeground: () => document.visibilityState === 'visible',
    captureDayDone: deps.captureDayDone,
    warn: (message, ...rest) => console.warn(message, ...rest),
  });
  return {
    ...engine,
    noteTimeZone,
    onReachable(listener) {
      window.addEventListener('online', listener);
      return () => window.removeEventListener('online', listener);
    },
  };
}
