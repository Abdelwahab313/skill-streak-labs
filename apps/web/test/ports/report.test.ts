import { describe, expect, it, vi } from 'vitest';
import { postReport, type ReportBody } from '../../src/ports/report';

const API = 'http://api.test';
const body: ReportBody = { card_id: 'go-L2-03-slices-q04', bundle_version: 'v1', note: 'C is right too', install_id: '3b0b8a8e-6f9e-4d0e-9a59-6a2a1f6c1d2e' };

function fetchReturning(status: number) {
  return vi.fn(async (_url: string, _init: RequestInit) => ({ ok: status >= 200 && status < 300, status }) as Response);
}

describe('postReport (014 FR-057, contracts/problem-api.md)', () => {
  it('posts the four fields as JSON with the bearer token when signed in', async () => {
    const fetch = fetchReturning(202);
    await postReport(body, { fetch, apiUrl: API, accessToken: async () => 'tok' });
    expect(fetch).toHaveBeenCalledTimes(1);
    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe(`${API}/v1/report`);
    expect(init.method).toBe('POST');
    expect(init.headers).toEqual({ 'Content-Type': 'application/json', Authorization: 'Bearer tok' });
    expect(JSON.parse(init.body as string)).toEqual(body);
  });

  it('sends no Authorization header when signed out', async () => {
    const fetch = fetchReturning(202);
    await postReport(body, { fetch, apiUrl: API, accessToken: async () => null });
    expect(fetch.mock.calls[0]![1].headers).toEqual({ 'Content-Type': 'application/json' });
  });

  it('still sends anonymously when reading the token fails', async () => {
    const fetch = fetchReturning(202);
    await postReport(body, {
      fetch,
      apiUrl: API,
      accessToken: async () => {
        throw new Error('expired');
      },
    });
    expect(fetch.mock.calls[0]![1].headers).toEqual({ 'Content-Type': 'application/json' });
  });

  it.each([400, 422, 429, 500])('rejects on %i so the sheet shows its error', async (status) => {
    await expect(postReport(body, { fetch: fetchReturning(status), apiUrl: API, accessToken: async () => null })).rejects.toThrow(String(status));
  });
});
