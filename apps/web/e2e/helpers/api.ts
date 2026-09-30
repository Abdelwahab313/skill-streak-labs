// The local API the specs run against (003 quickstart step 1). E2E_API defaults to the one this lane runs.
export const API = process.env.E2E_API ?? 'http://localhost:8090';

export async function manifest(): Promise<{ bank_version: string; tracks: { slug: string; cards: number }[] }> {
  const res = await fetch(`${API}/v1/content/manifest`);
  if (!res.ok) throw new Error(`manifest ${res.status}`);
  return res.json();
}

/** Creates the learner behind `token` (003 `PUT /v1/me`), as the sign-in path does before any sync. */
export async function putMe(token: string, installId: string): Promise<{ learner_id: string }> {
  const res = await fetch(`${API}/v1/me`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token}`, 'X-Platform': 'web', 'X-App-Version': '1.0.0', 'Content-Type': 'application/json' },
    body: JSON.stringify({ install_id: installId }),
  });
  if (!res.ok) throw new Error(`PUT /v1/me ${res.status} ${await res.text()}`);
  return res.json();
}
