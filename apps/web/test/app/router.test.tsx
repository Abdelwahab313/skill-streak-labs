import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RouterProvider, createMemoryRouter } from 'react-router';
import type { AppView } from 'app';
import { makePorts, type FakePorts } from '../../../../packages/app/test/fakes';
import { AppContext, type AppCtx } from '../../src/app/context';
import { routes, setGuards } from '../../src/app/router';

beforeEach(() => vi.stubGlobal('scrollTo', () => {}));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// A day with nothing due, so `/` renders NothingDue without a session.
const today = { session: { localDay: '2026-09-30', cardIds: [], createdAt: 1, doneAt: null }, timeZone: 'UTC' };
const view = { updateRequired: false, today, doneDay: null, playable: (s: unknown) => s, pauseSync: () => {}, reloadToday: () => {}, sync: () => {} } as unknown as AppView;

function ctx(ports: FakePorts, email: string | null = null): AppCtx {
  return {
    ports,
    bundle: { version: 'v1', tracks: ['go', 'linux'], cards: [] },
    content: { state: 'ready', pending: [] },
    view,
    email,
    reloadContent: async () => {},
    sizes: null,
    trackBundle: async () => 'offline',
    dots: null,
    setDots: () => {},
  };
}

async function at(path: string, opts: { tracks?: readonly string[]; signedIn?: boolean; keepPending?: boolean } = {}) {
  const ports = makePorts();
  if (opts.tracks?.length) ports.storage.completeOnboarding(opts.tracks.map((track) => ({ track, goal: 'refresh' as const })));
  if (opts.keepPending) ports.storage.setKv('keep_which_pending', JSON.stringify({ learner_id: 'l', summary: { days_done: 1, active_tracks: [] } }));
  setGuards({ storage: ports.storage, tracks: () => ['go', 'linux'], signedIn: async () => opts.signedIn ?? false });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <AppContext.Provider value={ctx(ports, opts.signedIn ? 'a@b.co' : null)}>
      <RouterProvider router={router} />
    </AppContext.Provider>,
  );
  await act(async () => {});
  return router;
}

const path = (r: Awaited<ReturnType<typeof at>>) => r.state.location.pathname + r.state.location.search;

describe('router (FR-002)', () => {
  it.each([
    ['/', 'nothing-due', { tracks: ['go'] }],
    ['/onboarding', 'screen-onboarding', {}],
    ['/profile', 'screen-profile', {}],
    ['/profile/tracks', 'screen-tracks', { tracks: ['go'] }],
    ['/tracks', 'screen-track-catalogue', { tracks: ['go'] }],
    ['/tracks/linux', 'screen-track-map', { tracks: ['go'] }],
    ['/profile/account', 'screen-account', { signedIn: true }],
    ['/profile/account/work-email', 'screen-workemail', { signedIn: true }],
    ['/sign-in?from=/profile', 'screen-signin', {}],
    ['/sign-in/keep-which', 'screen-keepwhich', { keepPending: true }],
    ['/work-email', 'screen-workemail', { signedIn: true, tracks: ['go'] }],
  ] as const)('%s resolves to its screen', async (p, testid, opts) => {
    const r = await at(p, opts);
    expect(path(r)).toBe(p);
    expect(screen.getByTestId(testid)).toBeTruthy();
    expect(screen.getByTestId('avatar')).toBeTruthy();
  });

  it('/auth/callback redirects to / (FR-050)', async () => {
    expect(path(await at('/auth/callback', { tracks: ['go'] }))).toBe('/');
  });

  it('the header is the shared anchor with the brand mark and the avatar (FR-028)', async () => {
    await at('/profile');
    const anchor = document.querySelector('[data-anchor="header"]')!;
    expect(anchor.querySelector('header')).not.toBeNull();
    expect(anchor.querySelector('.brand')).not.toBeNull();
    expect(anchor.querySelector('[data-testid="avatar"]')).not.toBeNull();
  });

  it.each([
    ['/', 'card', { tracks: ['go'] }],
    ['/profile', 'card', {}],
    ['/profile/tracks', 'card', { tracks: ['go'] }],
    ['/tracks', 'card', { tracks: ['go'] }],
    ['/tracks/go', 'card', { tracks: ['go'] }],
    ['/profile/account', 'form', { signedIn: true }],
    ['/profile/account/work-email', 'form', { signedIn: true }],
    ['/sign-in?from=/profile', 'form', {}],
    ['/sign-in/keep-which', 'form', { keepPending: true }],
    ['/work-email', 'form', { signedIn: true, tracks: ['go'] }],
  ] as const)('%s sits in the %s column (FR-028)', async (p, column, opts) => {
    await at(p, opts);
    const columns = document.querySelectorAll('[data-layout="column"]');
    expect(columns).toHaveLength(1);
    expect(columns[0]!.getAttribute('data-column')).toBe(column);
    expect(columns[0]!.querySelector('main')).not.toBeNull();
  });

  it('an unknown path redirects to /', async () => {
    const r = await at('/nope', { tracks: ['go'] });
    expect(path(r)).toBe('/');
  });

  it('no effective tracks: /, /profile/tracks, /tracks and /tracks/:slug (016 AC-40) redirect to /onboarding', async () => {
    expect(path(await at('/'))).toBe('/onboarding');
    cleanup();
    expect(path(await at('/profile/tracks'))).toBe('/onboarding');
    cleanup();
    expect(path(await at('/tracks'))).toBe('/onboarding');
    cleanup();
    expect(path(await at('/tracks/go'))).toBe('/onboarding');
    cleanup();
    expect(path(await at('/tracks', { tracks: ['cobol'] }))).toBe('/onboarding');
    cleanup();
    // a retired track (not in the manifest) does not count
    expect(path(await at('/', { tracks: ['cobol'] }))).toBe('/onboarding');
  });

  it('a slug the manifest does not list redirects to /tracks (016 AC-23)', async () => {
    expect(path(await at('/tracks/nope', { tracks: ['go'] }))).toBe('/tracks');
  });

  it('the goals step without picks returns to /onboarding', async () => {
    expect(path(await at('/onboarding?step=goals'))).toBe('/onboarding');
  });

  it('onboarding with tracks redirects to /', async () => {
    expect(path(await at('/onboarding', { tracks: ['go'] }))).toBe('/');
  });

  it('signed out: /profile/account and its work-email route redirect to /profile', async () => {
    expect(path(await at('/profile/account'))).toBe('/profile');
    cleanup();
    expect(path(await at('/profile/account/work-email'))).toBe('/profile');
  });

  it('/sign-in/keep-which without a pending choice redirects to /', async () => {
    expect(path(await at('/sign-in/keep-which', { tracks: ['go'] }))).toBe('/');
  });

  it('the avatar opens /profile', async () => {
    const r = await at('/', { tracks: ['go'] });
    await act(async () => screen.getByTestId('avatar').click());
    expect(path(r)).toBe('/profile');
  });
});
