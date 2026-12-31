// The boot sequence (plan.md "apps/web layout"): guard → store → content → ports. On a guard failure
// nothing else starts, so the page shows one sentence and holds no half-open state.
import type { Me, Ports } from 'app';
import { openContentCache, type ContentCache } from '../content/cache';
import { loadContent, loadTrack, type ContentDeps } from '../content/load';
import { APP_VERSION } from '../ports/network';
import type { BootResult } from './types';

export interface BootDeps {
  openStore(): Promise<'ok' | 'headers' | 'browser' | 'otherTab'>;
  createPorts(): Ports;
  openCache(): Promise<ContentCache>;
  fetch: ContentDeps['fetch'];
  apiUrl: string;
  /** Schedules one reload when the pool looks taken; false after `LOCK_RELOADS` in a row. */
  reloadForLock(): boolean;
}

// The page being replaced can still hold the pool, and a failed open cannot be retried in place, so reload.
const LOCK_RELOADS_KEY = 'ss.lockReloads';
const LOCK_RELOADS = 2;
const LOCK_RELOAD_DELAY_MS = 300;

export async function boot(deps: BootDeps): Promise<BootResult> {
  const opened = await deps.openStore();
  if (opened === 'otherTab' && deps.reloadForLock()) return new Promise<never>(() => {});
  if (opened !== 'ok') return { guard: opened };
  const ports = deps.createPorts();
  const { storage } = ports;
  const cache = await deps.openCache();
  const contentDeps: ContentDeps = { fetch: deps.fetch, apiUrl: deps.apiUrl, version: APP_VERSION, cache, storage };
  const load = async () => {
    const { bundle, state, manifest } = await loadContent(contentDeps);
    return { bundle, content: state, sizes: manifest && Object.fromEntries(manifest.tracks.map((t) => [t.slug, t.cards])) };
  };
  const first = await load();
  const pending = storage.getKv('keep_which_pending');
  return {
    ports,
    bundle: first.bundle,
    content: first.content,
    sizes: first.sizes,
    version: APP_VERSION,
    keepWhich: pending ? (JSON.parse(pending) as Me) : null,
    loadContent: load,
    loadTrack: (slug) => loadTrack(contentDeps, slug),
  };
}

/** The browser's own dependencies; `main.tsx` passes these. */
export async function browserDeps(): Promise<BootDeps> {
  const [{ openStore }, { createPorts }] = await Promise.all([import('../storage/db'), import('../ports')]);
  return {
    openStore: async () => {
      const opened = await openStore();
      try {
        if (opened === 'ok') sessionStorage.removeItem(LOCK_RELOADS_KEY);
      } catch {
        // Blocked storage holds no count to clear.
      }
      return opened;
    },
    createPorts,
    openCache: openContentCache,
    fetch: (input, init) => window.fetch(input, init),
    apiUrl: import.meta.env.VITE_API_URL ?? '',
    reloadForLock: () => {
      try {
        const reloads = Number(sessionStorage.getItem(LOCK_RELOADS_KEY) ?? 0);
        if (!(reloads < LOCK_RELOADS)) {
          sessionStorage.removeItem(LOCK_RELOADS_KEY);
          return false;
        }
        sessionStorage.setItem(LOCK_RELOADS_KEY, String(reloads + 1));
        setTimeout(() => location.reload(), LOCK_RELOAD_DELAY_MS);
        return true;
      } catch {
        return false; // Without a count, reloading could go on forever.
      }
    },
  };
}
