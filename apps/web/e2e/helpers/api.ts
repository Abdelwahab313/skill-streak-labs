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

interface Fixture {
  install_id: string;
  zones: { zone: string; since: number }[];
  active_tracks: { track: string; goal: string; position: number }[];
  track_events: Record<string, unknown>[];
  sessions: Record<string, unknown>[];
  reviews: Record<string, unknown>[];
  expected: { card_states: Record<string, { track: string; due: number; fsrs: string }>; done_days: string[] };
}

/**
 * Uploads the 003 30-day fixture (api/testdata/history-30d.json) for the learner behind `token`, with
 * fresh row ids so the spec can run again; the same wire mapping as api/sync_test.go `batches`.
 */
export async function uploadHistory(token: string): Promise<Fixture> {
  const { readFileSync } = await import('node:fs');
  const { randomUUID } = await import('node:crypto');
  const f = JSON.parse(readFileSync(new URL('../../../../api/testdata/history-30d.json', import.meta.url), 'utf8')) as Fixture;
  const install = randomUUID();
  await putMe(token, install);
  const bool = (v: unknown) => v === true || v === 1;
  const body = {
    install_id: install,
    active_tracks: f.active_tracks,
    time_zone: f.zones[f.zones.length - 1],
    reviews: f.reviews.map((r) => ({
      id: randomUUID(), card_id: r.card_id, track: r.track, local_day: r.local_day, answered_at: r.answered_at, verdict: r.verdict,
      overruled: bool(r.overruled), overruled_at: r.overruled_at, self_graded: bool(r.self_graded), ms_taken: r.ms_taken, bundle_version: r.bundle_version,
    })),
    sessions: f.sessions.map((s) => ({
      id: randomUUID(), local_day: s.local_day, card_ids: JSON.parse(s.card_ids as string), created_at: s.created_at, done_at: s.done_at, time_zone: s.time_zone,
    })),
    track_events: f.track_events.map((e) => ({
      id: randomUUID(), kind: e.kind, track: e.track, old_goal: e.old_goal, new_goal: e.new_goal, at: e.at, local_day: e.local_day,
    })),
  };
  const res = await fetch(`${API}/v1/sync`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'X-Platform': 'web', 'X-App-Version': '1.0.0', 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`POST /v1/sync ${res.status} ${await res.text()}`);
  return f;
}
