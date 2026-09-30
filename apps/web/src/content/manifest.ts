// The API's content routes (contracts/content-api.md): the mutable manifest and the immutable,
// versioned track bundles. No token; the two 003 headers ride along for the version check.
export interface ManifestTrack {
  slug: string;
  cards: number;
  bytes: number;
  sha256: string;
}

export interface Manifest {
  bank_version: string;
  tracks: ManifestTrack[];
}

export const manifestUrl = (apiUrl: string) => `${apiUrl}/v1/content/manifest`;
export const trackUrl = (apiUrl: string, version: string, slug: string) => `${apiUrl}/v1/content/${version}/tracks/${slug}`;

export const contentHeaders = (version: string) => ({ 'X-App-Version': version, 'X-Platform': 'web' });

/** The current manifest, or null when the network or the API is not there (offline, 503, 5xx). */
export async function fetchManifest(fetchFn: typeof fetch, apiUrl: string, version: string): Promise<Manifest | null> {
  try {
    const res = await fetchFn(manifestUrl(apiUrl), { cache: 'no-cache', headers: contentHeaders(version) });
    if (!res.ok) return null;
    return (await res.json()) as Manifest;
  } catch {
    return null;
  }
}
