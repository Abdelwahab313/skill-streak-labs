import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RouterProvider, createMemoryRouter } from 'react-router';
import type { AppView } from 'app';
import { AppContext, type AppCtx } from '../../src/app/context';
import { t } from '../../src/app/copy';
import { Layout } from '../../src/app/Layout';
import { ContentLoading, ContentNotice } from '../../src/screens/ContentNotice';
import { Guard } from '../../src/screens/Guard';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const wrap = (ui: React.ReactNode) => render(<>{ui}</>);

describe('Guard (FR-012 edge cases; board 5 § Web only)', () => {
  it.each(['headers', 'browser', 'otherTab'] as const)('%s: a title and one line', (g) => {
    wrap(<Guard guard={g} />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(t(`guard.${g}`));
    expect(screen.getByText(t(`guard.${g}Sub`))).toBeTruthy();
    expect(!!screen.queryByTestId('guard-retry')).toBe(g === 'otherTab');
    expect(!!screen.queryByTestId('guard-reload')).toBe(g === 'headers');
    expect(screen.getByText(t('brand.name'))).toBeTruthy();
  });

  it('browser offers no action', () => {
    wrap(<Guard guard="browser" />);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it.each([
    ['otherTab', 'guard-retry', 'guard.useHere'],
    ['headers', 'guard-reload', 'action.reload'],
  ] as const)('%s: its button reloads the page', async (g, id, key) => {
    const reload = vi.fn();
    vi.stubGlobal('location', { reload });
    wrap(<Guard guard={g} />);
    expect(screen.getByTestId(id).textContent).toBe(t(key));
    await userEvent.click(screen.getByTestId(id));
    expect(reload).toHaveBeenCalled();
  });
});

describe('ContentNotice (US2 AS5; FR-008; board 5 § Web only)', () => {
  it('first visit offline: the title, its line and retry', async () => {
    const onRetry = vi.fn();
    wrap(<ContentNotice content={{ state: 'offline_first_visit', pending: [] }} tracks={[]} onRetry={onRetry} />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(t('content.offlineFirst'));
    expect(screen.getByText(t('content.offlineFirstSub'))).toBeTruthy();
    await userEvent.click(screen.getByTestId('content-retry'));
    expect(onRetry).toHaveBeenCalled();
  });

  it('server error: the title, its line and retry', () => {
    wrap(<ContentNotice content={{ state: 'error', pending: [] }} tracks={[]} onRetry={() => {}} />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(t('content.err'));
    expect(screen.getByText(t('content.errSub'))).toBeTruthy();
    expect(screen.getByTestId('content-retry').textContent).toBe(t('action.retry'));
  });

  it('loading names the tracks, each on its way, with the once note and no retry', () => {
    wrap(<ContentNotice content={{ state: 'loading', pending: [] }} tracks={['go', 'linux']} onRetry={() => {}} />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(t('content.loading', { tracks: 'Go, Linux' }));
    for (const track of ['go', 'linux']) expect(screen.getByTestId(`content-track-${track}`).textContent).toContain(t('content.pending'));
    expect(screen.getByText(t('content.onceNote'))).toBeTruthy();
    expect(screen.queryByTestId('content-retry')).toBeNull();
  });

  it('012 T062 after Try again focus stays on the same main: loading, then a second failure', async () => {
    const onRetry = vi.fn();
    const notice = (state: 'error' | 'loading') => <ContentNotice content={{ state, pending: [] }} tracks={['go']} onRetry={onRetry} />;
    const { rerender } = render(notice('error'));
    const main = screen.getByRole('main');
    screen.getByTestId('content-retry').focus();
    await userEvent.keyboard('{Enter}');
    expect(onRetry).toHaveBeenCalledTimes(1);
    for (const state of ['loading', 'error'] as const) {
      rerender(notice(state));
      expect(screen.getByRole('main')).toBe(main);
      expect(document.activeElement).toBe(main);
    }
    await userEvent.tab();
    expect(document.activeElement).toBe(screen.getByTestId('content-retry'));
    expect(screen.getByRole('heading', { level: 1 }).getAttribute('aria-live')).toBe('polite');
  });

  it('ContentLoading: a track in the bundle is ready, the others are on their way', () => {
    const view = { effectiveTracks: () => [{ track: 'go' }, { track: 'linux' }] } as unknown as AppView;
    const ctx = { view, content: { state: 'loading', pending: [] }, bundle: { version: 'v', tracks: ['go', 'linux'], cards: [{ track: 'go' }] } } as unknown as AppCtx;
    wrap(
      <AppContext.Provider value={ctx}>
        <ContentLoading />
      </AppContext.Provider>,
    );
    expect(screen.getByTestId('content-track-go').textContent).toContain(t('content.ready'));
    expect(screen.getByTestId('content-track-linux').textContent).toContain(t('content.pending'));
  });
});

describe('UpdateNotice (FR-017)', () => {
  it('shows notice.reload with a reload button when the API refused this version', async () => {
    const reload = vi.fn();
    vi.stubGlobal('location', { ...window.location, reload });
    const ctx = { view: { updateRequired: true } as AppView, dots: null, email: null } as unknown as AppCtx;
    const router = createMemoryRouter([{ element: <Layout />, children: [{ path: '/', element: <main /> }] }]);
    wrap(
      <AppContext.Provider value={ctx}>
        <RouterProvider router={router} />
      </AppContext.Provider>,
    );
    expect(screen.getByTestId('update-required').textContent).toContain(t('notice.reload'));
    await userEvent.click(screen.getByTestId('reload'));
    expect(reload).toHaveBeenCalled();
  });
});
