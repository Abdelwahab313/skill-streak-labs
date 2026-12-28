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
  /** Schedules one reload when the pool looks taken; false when this tab already tried one just now. */
  reloadForLock(): boolean;
}

// A reload or typed URL can start this page before the page it replaces lets go of the pool, and a page
// whose open failed cannot reopen it in place, so the first failure reloads; a second one is a real tab.
const LOCK_RELOAD_KEY = 'ss.lockReloadAt';
const LOCK_RELOAD_WINDOW_MS = 5000;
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
    openStore,
    createPorts,
    openCache: openContentCache,
    fetch: (input, init) => window.fetch(input, init),
    apiUrl: import.meta.env.VITE_API_URL ?? '',
    reloadForLock: () => {
      const last = Number(sessionStorage.getItem(LOCK_RELOAD_KEY) ?? 0);
      if (Date.now() - last < LOCK_RELOAD_WINDOW_MS) return false;
      sessionStorage.setItem(LOCK_RELOAD_KEY, String(Date.now()));
      setTimeout(() => location.reload(), LOCK_RELOAD_DELAY_MS);
      return true;
    },
  };
}
