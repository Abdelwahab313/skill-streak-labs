// The local API the specs run against (003 quickstart step 1). E2E_API defaults to the one this lane runs.
export const API = process.env.E2E_API ?? 'http://localhost:8090';

export async function manifest(): Promise<{ bank_version: string; tracks: { slug: string; cards: number }[] }> {
  const res = await fetch(`${API}/v1/content/manifest`);
  if (!res.ok) throw new Error(`manifest ${res.status}`);
  return res.json();
}
