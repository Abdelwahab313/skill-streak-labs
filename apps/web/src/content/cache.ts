// The browser cache named `content`, keyed by the versioned bundle URL (spec FR-011; data-model.md
// "Browser: content cache"). The subset of `Cache` the loader uses, so tests pass an in-memory fake.
export type ContentCache = Pick<Cache, 'match' | 'put' | 'keys' | 'delete'>;

export const CONTENT_CACHE = 'content';

export function openContentCache(): Promise<ContentCache> {
  return caches.open(CONTENT_CACHE);
}

/** The `bank_version` segment of a cached bundle URL, or null for anything else. */
export function versionOf(url: string): string | null {
  return /\/v1\/content\/([^/]+)\/tracks\//.exec(url)?.[1] ?? null;
}
