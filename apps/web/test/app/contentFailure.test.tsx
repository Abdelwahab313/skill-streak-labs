// A track download that fails: the real App, routes, content loader and session flow.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Bundle, Card } from 'core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makePorts } from '../../../../packages/app/test/fakes';
import { App } from '../../src/app/App';
import { t } from '../../src/app/copy';
import { boot } from '../../src/boot/boot';

beforeEach(() => {
  window.history.replaceState(null, '', '/');
  vi.stubGlobal('scrollTo', () => {});
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const p = (text: string) => [{ p: [{ t: text }] }];
const card = (track: string, q: number): Card => ({
  id: `${track}-L1-01-q0${q}`, track, level: 'L1', lesson: 1, q, format: 'mcq', input: 'options', stem: p(`${track} ${q}`),
  options: [p('a'), p('b'), p('c'), p('d')], answer: { key: 'B' }, why: p('because'), difficulty: 2,
});
const flush = () => act(() => new Promise<void>((r) => setTimeout(r, 20)));
const START = Date.parse('2026-12-30T10:00:00Z');
const DAY_MS = 86_400_000;

function install(tracks: string[]) {
  const ports = makePorts();
  ports.clock.at = START;
  ports.clock.zone = 'UTC';
  ports.auth.token = 'tok'; // no sign-in prompt over Done
  ports.storage.completeOnboarding(tracks.map((track) => ({ track, goal: 'learn' as const })));
  const api = { version: 'v1', online: true, fail: {} as Record<string, 'status' | 'drop' | 'html'>, asked: [] as string[] };
  const rows = new Map<string, Response>();
  const cache = {
    match: async (url: string) => rows.get(url)?.clone(),
    put: async (url: string, res: Response) => void rows.set(url, res),
    keys: async () => [...rows.keys()].map((url) => ({ url })),
    delete: async (req: { url: string }) => rows.delete(req.url),
  };
  const fetch = async (input: RequestInfo | URL) => {
    const path = String(input);
    if (!api.online) throw new TypeError('Failed to fetch');
    if (path.endsWith('/manifest')) return Response.json({ bank_version: api.version, tracks: ['go', 'sql'].map((slug) => ({ slug, cards: 3, bytes: 1, sha256: 'x' })) });
    const [, version, slug] = /content\/([^/]+)\/tracks\/(.+)$/.exec(path)!;
    api.asked.push(`${version}/${slug}`);
    const fail = api.fail[slug!];
    if (fail === 'status') return new Response(null, { status: 500 });
    if (fail === 'drop') throw new TypeError('Failed to fetch');
    if (fail === 'html') return new Response('<html>');
    const body: Bundle = { version: version!, tracks: [slug!], cards: [1, 2, 3].map((q) => card(slug!, q)), lessons: [{ track: slug!, level: 'L1', lesson: 1, title: 't', domain: 'd' }] };
    return Response.json(body);
  };
  /** A page load. */
  const open = async () => {
    cleanup();
    const booted = await boot({
      openStore: async () => 'ok', createPorts: () => ports, openCache: async () => cache as never, fetch, apiUrl: 'http://api.test', reloadForLock: () => false,
    });
    render(<App boot={booted} />);
    await flush();
  };
  const answer = async (n: number) => {
    const user = userEvent.setup();
    for (let i = 0; i < n; i++) {
      await user.click(screen.getByTestId('option-B'));
      await user.click(screen.getByTestId('check'));
      await user.click(screen.getByTestId('next'));
    }
    await flush();
  };
  return { ports, api, open, answer, cached: () => [...rows.keys()].map((u) => u.replace('http://api.test/v1/content/', '')).sort(), sessions: () => [...ports.storage.sessions.values()], forget: () => rows.clear() };
}

const notice = () => {
  expect(screen.getByTestId('content-notice').textContent).toContain(t('content.err'));
  expect(screen.getByTestId('content-notice').textContent).toContain(t('content.errSub'));
  expect(screen.queryByTestId('nothing-due')).toBeNull();
};

describe('no cards could be fetched', () => {
  it.each(['status', 'drop', 'html'] as const)('first visit, %s: the notice, no session saved, and `online` brings the session', async (how) => {
    const i = install(['go']);
    i.api.fail = { go: how };
    await i.open();
    notice();
    expect(i.sessions()).toEqual([]);
    expect(i.ports.storage.dayRecords()).toEqual([]);
    expect(i.cached()).toEqual([]);
    i.api.fail = {};
    act(() => i.ports.network.fireReachable());
    await flush();
    expect(screen.getByTestId('card')).toBeTruthy();
    expect(i.sessions()[0]!.cardIds).toHaveLength(3);
  });

  it('Try again: focus stays on the same main through loading and a second failure, then the card shows', async () => {
    const i = install(['go']);
    i.api.fail = { go: 'status' };
    await i.open();
    const main = screen.getByRole('main');
    const user = userEvent.setup();
    screen.getByTestId('content-retry').focus();
    await user.keyboard('{Enter}');
    await flush();
    notice();
    expect(screen.getByRole('main')).toBe(main);
    expect(document.activeElement).toBe(main);
    i.api.fail = {};
    await user.click(screen.getByTestId('content-retry'));
    await flush();
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('a press that does not focus the button: focus goes to main', async () => {
    const i = install(['go']);
    i.api.fail = { go: 'status' };
    await i.open();
    expect(document.activeElement).toBe(document.body);
    fireEvent.click(screen.getByTestId('content-retry')); // no focus, unlike userEvent
    expect(document.activeElement).toBe(screen.getByRole('main'));
    await flush();
    notice();
    expect(document.activeElement).toBe(screen.getByRole('main'));
  });

  it('an automatic retry with focus on Try again: focus goes to main, and a focus elsewhere stays', async () => {
    const i = install(['go']);
    i.api.fail = { go: 'status' };
    await i.open();
    const main = screen.getByRole('main');
    screen.getByTestId('content-retry').focus();
    act(() => i.ports.network.fireReachable());
    expect(screen.getByTestId('content-loading')).toBe(main);
    expect(document.activeElement).toBe(main);
    await flush();
    notice();
    expect(document.activeElement).toBe(main);
    screen.getByTestId('avatar').focus();
    act(() => i.ports.network.fireReachable());
    await flush();
    notice();
    expect(document.activeElement).toBe(screen.getByTestId('avatar'));
  });

  it('through onboarding: loading, then the notice, and Try again brings the session', async () => {
    const i = install([]);
    i.api.fail = { go: 'status' };
    await i.open();
    const user = userEvent.setup();
    await user.click(await screen.findByTestId('track-go'));
    await user.click(screen.getByTestId('continue'));
    await user.click(within(await screen.findByTestId('goals-go')).getByTestId('goal-learn'));
    await user.click(screen.getByTestId('confirm'));
    await flush();
    notice();
    expect(i.sessions()).toEqual([]);
    i.api.fail = {};
    await user.click(screen.getByTestId('content-retry'));
    await flush();
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('a done day that turns on foreground: the notice, no session saved for the new day', async () => {
    const i = install(['go']);
    await i.open();
    await i.answer(3);
    i.forget();
    i.api.fail = { go: 'status' };
    await i.open();
    expect(screen.getByTestId('done')).toBeTruthy();
    i.ports.clock.at = START + DAY_MS;
    act(() => i.ports.lifecycle.fireForeground());
    await flush();
    notice();
    expect(i.sessions().map((s) => s.localDay)).toEqual(['2026-12-30']);
  });

  it('no manifest and no cached bundle, with a version known from before: the notice, no session saved', async () => {
    const i = install(['go']);
    i.ports.storage.setKv('content_bank_version', 'v1');
    i.ports.storage.setKv('content_tracks', '["go","sql"]');
    i.api.online = false;
    await i.open();
    notice();
    expect(i.sessions()).toEqual([]);
  });

  it("a session started today is not shown as nothing due, and comes back where it was", async () => {
    const i = install(['go']);
    await i.open();
    await i.answer(1);
    i.forget();
    i.api.fail = { go: 'status' };
    await i.open();
    notice();
    i.api.fail = {};
    act(() => i.ports.network.fireReachable());
    await flush();
    expect(screen.getByTestId('resumed').textContent).toBe(t('today.resumed', { done: 1, total: 3 }));
  });

  it('a day already done stays done', async () => {
    const i = install(['go']);
    await i.open();
    await i.answer(3);
    i.forget();
    i.api.fail = { go: 'status' };
    await i.open();
    expect(screen.getByTestId('done')).toBeTruthy();
  });
});

describe('some cards could be fetched', () => {
  it('builds and saves today from the tracks that are here', async () => {
    const i = install(['go', 'sql']);
    i.api.fail = { sql: 'status' };
    await i.open();
    expect(screen.getByTestId('card')).toBeTruthy();
    expect(i.sessions()[0]!.cardIds.every((id) => id.startsWith('go-'))).toBe(true);
  });

  // Approved text (012 data-model.md, Content: the error only "when nothing is cached").
  it('go cached with nothing due, sql added offline: nothing due, as approved', async () => {
    const i = install(['go']);
    await i.open();
    i.ports.clock.at = START + DAY_MS;
    for (const q of [1, 2, 3]) i.ports.storage.answer({ cardId: card('go', q).id, track: 'go', localDay: '2026-12-30', verdict: 'pass', selfGraded: false, msTaken: 0, now: new Date(START), timeZone: 'UTC', bundleVersion: 'v1' });
    for (const c of i.ports.storage.cardStates.values()) c.due = START + 30 * DAY_MS;
    i.ports.storage.addTrack('sql', 'learn');
    i.api.online = false;
    await i.open();
    expect(screen.getByTestId('nothing-due')).toBeTruthy();
    expect(screen.queryByTestId('content-notice')).toBeNull();
  });

  it('nothing due with every track here is still a saved, nothing-due day', async () => {
    const i = install(['go']);
    for (const q of [1, 2, 3]) i.ports.storage.answer({ cardId: card('go', q).id, track: 'go', localDay: '2026-12-29', verdict: 'pass', selfGraded: false, msTaken: 0, now: new Date(START), timeZone: 'UTC', bundleVersion: 'v1' });
    for (const s of i.ports.storage.cardStates.values()) s.due = START + 30 * DAY_MS;
    await i.open();
    expect(screen.getByTestId('nothing-due')).toBeTruthy();
    expect(i.sessions()[0]!.cardIds).toEqual([]);
  });
});
