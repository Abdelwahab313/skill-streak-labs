// The boot algorithm of data-model.md "Browser: content cache": read the manifest when the network
// allows, fetch the active tracks' bundles that are missing at the current version, keep them in the
// browser cache, and build one Bundle. A track that cannot be fetched is `pending` and retried at
// the next foreground or `online` event (spec FR-011); a 410 re-reads the manifest once.
import type { StoragePort } from 'app';
import type { Bundle } from 'core';
import type { ContentState } from '../boot/types';
import { versionOf, type ContentCache } from './cache';
import { fetchManifest, trackUrl, contentHeaders, type Manifest } from './manifest';
import { merge, type WebBundle } from './merge';

export interface ContentDeps {
  fetch: typeof fetch;
  apiUrl: string;
  /** The web build's version, for `X-App-Version`. */
  version: string;
  cache: ContentCache;
  storage: Pick<StoragePort, 'getActiveTracks' | 'getKv' | 'setKv'>;
}

export interface Loaded {
  state: ContentState;
  /** Null only on a first visit with no network. */
  bundle: WebBundle | null;
  manifest: Manifest | null;
}

const KV_VERSION = 'content_bank_version';
const KV_TRACKS = 'content_tracks';

export async function loadContent(deps: ContentDeps): Promise<Loaded> {
  const { storage, cache } = deps;
  let manifest = await fetchManifest(deps.fetch, deps.apiUrl, deps.version);
  let retried = false;

  for (;;) {
    const version = manifest?.bank_version ?? storage.getKv(KV_VERSION);
    if (version === null || version === undefined) {
      return { state: { state: 'offline_first_visit', pending: [] }, bundle: null, manifest: null };
    }
    const listed: string[] = manifest ? manifest.tracks.map((t) => t.slug) : JSON.parse(storage.getKv(KV_TRACKS) ?? '[]');
    const active = new Set(storage.getActiveTracks().map((t) => t.track));

    const parts: Bundle[] = [];
    const pending: string[] = [];
    const retired: string[] = []; // answered 404: gone since the manifest was read, so not listed
    let failed = false;
    let gone = false;

    for (const slug of listed) {
      if (!active.has(slug)) continue;
      const url = trackUrl(deps.apiUrl, version, slug);
      const entry = await cache.match(url);
      if (!entry) {
        if (manifest === null) {
          pending.push(slug);
          continue;
        }
        try {
          const res = await deps.fetch(url, { headers: contentHeaders(deps.version) });
          if (res.status === 410 && !retried) {
            gone = true;
            break;
          }
          if (res.status === 404) {
            retired.push(slug);
            continue;
          }
          if (!res.ok) throw new Error(`content ${res.status}`);
          const copy = res.clone();
          const part = (await res.json()) as Bundle; // read before it is kept: a cut or foreign body is a failed fetch
          await cache.put(url, copy);
          parts.push(part);
        } catch {
          pending.push(slug);
          failed = true;
        }
        continue;
      }
      parts.push((await entry.json()) as Bundle);
    }

    if (gone) {
      retried = true;
      manifest = await fetchManifest(deps.fetch, deps.apiUrl, deps.version);
      continue;
    }

    const tracks = listed.filter((slug) => !retired.includes(slug));
    storage.setKv(KV_VERSION, version);
    storage.setKv(KV_TRACKS, JSON.stringify(tracks));
    for (const req of await cache.keys()) {
      const v = versionOf(req.url);
      if (v !== null && v !== version) await cache.delete(req);
    }

    const state: ContentState['state'] = failed && parts.length === 0 && pending.length > 0 ? 'error' : 'ready';
    return { state: { state, pending }, bundle: merge(version, tracks, parts), manifest };
  }
}

/** One track's bundle at the current version, for a page about a track that may not be active (016 FR-004). `stale`: the bank has moved on. */
export async function loadTrack(deps: ContentDeps, slug: string): Promise<Bundle | 'offline' | 'gone' | 'stale'> {
  const version = deps.storage.getKv(KV_VERSION);
  if (version === null) return 'offline';
  const url = trackUrl(deps.apiUrl, version, slug);
  try {
    const hit = await deps.cache.match(url);
    if (hit) return (await hit.json()) as Bundle;
    const res = await deps.fetch(url, { headers: contentHeaders(deps.version) });
    if (res.status === 404) return 'gone';
    if (res.status === 410) return 'stale';
    if (!res.ok) return 'offline';
    const copy = res.clone();
    const bundle = (await res.json()) as Bundle;
    await deps.cache.put(url, copy);
    return bundle;
  } catch {
    return 'offline';
  }
}
