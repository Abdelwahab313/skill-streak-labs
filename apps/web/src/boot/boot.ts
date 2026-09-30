// The boot sequence (plan.md "apps/web layout"): guard → store → content → ports. On a guard failure
// nothing else starts, so the page shows one sentence and holds no half-open state.
import type { Me, Ports } from 'app';
import { openContentCache, type ContentCache } from '../content/cache';
import { loadContent, type ContentDeps } from '../content/load';
import { APP_VERSION } from '../ports/network';
import type { BootResult } from './types';

export interface BootDeps {
  openStore(): Promise<'ok' | 'headers' | 'browser' | 'otherTab'>;
  createPorts(): Ports;
  openCache(): Promise<ContentCache>;
  fetch: ContentDeps['fetch'];
  apiUrl: string;
}

export async function boot(deps: BootDeps): Promise<BootResult> {
  const opened = await deps.openStore();
  if (opened !== 'ok') return { guard: opened };
  const ports = deps.createPorts();
  const { storage } = ports;
  const cache = await deps.openCache();
  const load = async () => {
    const loaded = await loadContent({ fetch: deps.fetch, apiUrl: deps.apiUrl, version: APP_VERSION, cache, storage });
    return { bundle: loaded.bundle, content: loaded.state };
  };
  const first = await load();
  const pending = storage.getKv('keep_which_pending');
  return {
    ports,
    bundle: first.bundle,
    content: first.content,
    version: APP_VERSION,
    keepWhich: pending ? (JSON.parse(pending) as Me) : null,
    loadContent: load,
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
  };
}
