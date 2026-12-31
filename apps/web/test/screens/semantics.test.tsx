import { act, cleanup, render } from '@testing-library/react';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import en from '../../../../docs/design/copy/en.json';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Route, RouterProvider, Routes, createMemoryRouter } from 'react-router';
import type { AppView } from 'app';
import type { Bundle, Card } from 'core';
import { makePorts, type FakePorts } from '../../../../packages/app/test/fakes';
import { AppContext, type AppCtx } from '../../src/app/context';
import { t, type EnKey } from '../../src/app/copy';
import { Layout } from '../../src/app/Layout';
import { Account } from '../../src/screens/Account';
import { ContentNotice } from '../../src/screens/ContentNotice';
import { Done, NothingDue } from '../../src/screens/Done';
import { Guard } from '../../src/screens/Guard';
import { KeepWhich } from '../../src/screens/KeepWhich';
import { Onboarding } from '../../src/screens/Onboarding';
import { Profile } from '../../src/screens/Profile';
import { Session } from '../../src/screens/Session';
import { SignIn } from '../../src/screens/SignIn';
import { TrackCatalogue } from '../../src/screens/TrackCatalogue';
import { TrackMap } from '../../src/screens/TrackMap';
import { Tracks } from '../../src/screens/Tracks';
import { WorkEmail } from '../../src/screens/WorkEmail';

const p = (t: string) => [{ p: [{ t }] }];
const base = { track: 'go', level: 'L2', lesson: 1, q: 1, stem: p('stem'), why: p('because') } satisfies Partial<Card>;
const options: Card = { ...base, id: 'go-q01', format: 'mcq', input: 'options', options: [p('a'), p('b')], answer: { key: 'A' } };
const typed: Card = { ...base, id: 'go-q02', format: 'fill-blank', input: 'typed', answer: { accepted: ['x'] } };
const bundle: Bundle = { version: 'v', tracks: ['go', 'linux'], cards: [options, typed] };
const DAY = '2026-09-30';

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal('scrollTo', () => {});
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function ctx(ports: FakePorts): AppCtx {
  const view = { updateRequired: false, pauseSync() {}, reloadToday() {}, sync() {}, clear() {}, effectiveTracks: () => [] } as unknown as AppView;
  return { ports, bundle, content: { state: 'ready', pending: [] }, view, email: 'ada@example.com', reloadContent: async () => {}, sizes: null, trackBundle: async () => 'offline', dots: null, setDots() {} };
}

// App renders these before the router exists (App.tsx), so they bring their own header.
const OUTSIDE_LAYOUT = new Set<React.ReactNode>();

async function screenOf(element: React.ReactNode, path = '/x') {
  if (OUTSIDE_LAYOUT.has(element)) return render(<>{element}</>).container;
  const ports = makePorts();
  ports.storage.completeOnboarding([{ track: 'go', goal: 'learn' }]);
  ports.storage.setKv('keep_which_pending', JSON.stringify({ learner_id: 'L', summary: { days_done: 1, active_tracks: [] } }));
  const router = createMemoryRouter([{ element: <Layout />, children: [{ path: '*', element }] }], { initialEntries: [path] });
  const r = render(
    <AppContext.Provider value={ctx(ports)}>
      <RouterProvider router={router} />
    </AppContext.Provider>,
  );
  await act(async () => {});
  return r.container;
}

const SCREENS: [string, React.ReactNode, string?][] = [
  ['Session (options)', <Session bundle={bundle} session={{ localDay: DAY, cardIds: [options.id] }} onDone={() => {}} />],
  ['Session (typed)', <Session bundle={bundle} session={{ localDay: DAY, cardIds: [typed.id] }} onDone={() => {}} />],
  ['Done', <Done localDay={DAY} timeZone="UTC" />],
  ['NothingDue', <NothingDue localDay={DAY} timeZone="UTC" />],
  ['Onboarding', <Onboarding />],
  ['Profile', <Profile />],
  ['Tracks', <Tracks />],
  ['TrackCatalogue', <TrackCatalogue />],
  ['TrackMap', <Routes><Route path="/tracks/:slug" element={<TrackMap />} /></Routes>, '/tracks/go'],
  ['Account', <Account />],
  ['WorkEmail', <WorkEmail />],
  ['SignIn', <SignIn />],
  ['KeepWhich', <KeepWhich />],
  ['Guard', <Guard guard="otherTab" />],
  ['ContentNotice', <ContentNotice content={{ state: 'error', pending: [] }} tracks={[]} onRetry={() => {}} />],
];
for (const [name, element] of SCREENS) if (name === 'Guard' || name === 'ContentNotice') OUTSIDE_LAYOUT.add(element);

describe('semantics of every screen (FR-003, US4 AS1)', () => {
  it.each(SCREENS)('%s', async (_name, element, path) => {
    const c = await screenOf(element, path);
    expect(c.querySelectorAll('main')).toHaveLength(1);
    expect(c.querySelectorAll('h1')).toHaveLength(1);
    expect(c.querySelectorAll('header')).toHaveLength(1);
    // Every control is a native button, link or input; nothing else is focusable by Tab.
    for (const el of c.querySelectorAll('[role="button"],[role="radio"],[role="checkbox"]')) expect(el.tagName).toBe('BUTTON');
    for (const el of c.querySelectorAll('[tabindex]')) expect(el.getAttribute('tabindex')).toBe('-1');
    for (const el of c.querySelectorAll('[role="radio"]')) expect(el.closest('[role="radiogroup"]')).not.toBeNull();
    for (const el of c.querySelectorAll('input')) expect(['text', 'email', '']).toContain(el.getAttribute('type') ?? '');
    for (const el of c.querySelectorAll<HTMLElement>('*')) expect(getComputedStyle(el).userSelect).not.toBe('none');
  });

  it('the typed answer is an <input type="text"> without autocomplete or spellcheck', async () => {
    const c = await screenOf(SCREENS[1]![1]);
    const input = c.querySelector('input')!;
    expect([input.type, input.getAttribute('autocomplete'), input.getAttribute('spellcheck')]).toEqual(['text', 'off', 'false']);
  });

  it('no screen says "phone" (spec FR-027, SC-015)', async () => {
    for (const [, element, path] of SCREENS) {
      const c = await screenOf(element, path);
      expect(c.textContent).not.toMatch(/phone/i);
      cleanup();
    }
  });

  // A key with a `<key>Web` sibling is only named to be swapped for it (Account's error mapping).
  it('no copy key the web renders says "phone" (spec FR-027)', () => {
    const keys = new Set<string>();
    const walk = (d: string): void => {
      for (const n of readdirSync(d, { withFileTypes: true })) {
        const f = join(d, n.name);
        if (n.isDirectory()) walk(f);
        else if (/\.tsx?$/.test(n.name)) for (const m of readFileSync(f, 'utf8').matchAll(/'([a-z]+\.[A-Za-z.]+)'/g)) keys.add(m[1]!);
      }
    };
    walk(join(__dirname, '../../src'));
    const known = (k: string): k is EnKey => k in en;
    for (const k of keys) if (known(k) && !known(`${k}Web`)) expect(`${k}: ${t(k)}`).not.toMatch(/phone/i);
  });

  it('no stylesheet sets user-select: none', () => {
    const dirs = ['src/styles', 'src/app'];
    for (const d of dirs)
      for (const f of readdirSync(join(__dirname, '../..', d)).filter((n) => n.endsWith('.css')))
        expect(readFileSync(join(__dirname, '../..', d, f), 'utf8')).not.toMatch(/user-select:\s*none/);
  });
});
