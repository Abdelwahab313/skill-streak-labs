// "Report a problem" (014 FR-057): one POST to the API, which stores the report and emails the
// owner (contracts/problem-api.md). Anonymous works; a token, when there is one, ties it to the learner.

export interface ReportBody {
  card_id: string;
  bundle_version: string;
  note: string;
  install_id: string;
}

export interface ReportDeps {
  accessToken(): Promise<string | null>;
  fetch?: (url: string, init: RequestInit) => Promise<Response>;
  apiUrl?: string;
}

export async function postReport(body: ReportBody, deps: ReportDeps): Promise<void> {
  const token = await deps.accessToken().catch(() => null);
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const send = deps.fetch ?? ((url, init) => window.fetch(url, init));
  const res = await send(`${deps.apiUrl ?? import.meta.env.VITE_API_URL ?? ''}/v1/report`, { method: 'POST', headers, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(`report: ${res.status}`);
}
