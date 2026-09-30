import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { SkinContext, type AppView } from 'app';
import { AppContext, type AppCtx } from '../../src/app/context';
import { Layout } from '../../src/app/Layout';
import { ContentNotice } from '../../src/screens/ContentNotice';
import { Guard } from '../../src/screens/Guard';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const wrap = (ui: React.ReactNode) => render(<SkinContext.Provider value="terminal">{ui}</SkinContext.Provider>);

describe('Guard (FR-012 edge cases)', () => {
  it.each([
    ['headers', 'served without cross-origin isolation headers; storage cannot start'],
    ['browser', 'this browser cannot store your progress; use a current chrome, edge, firefox or safari'],
    ['otherTab', 'already open in another tab'],
  ] as const)('%s: one sentence', (g, text) => {
    wrap(<Guard guard={g} />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(text);
    expect(!!screen.queryByTestId('guard-retry')).toBe(g === 'otherTab');
  });

  it('otherTab retry reloads the page', async () => {
    const reload = vi.fn();
    vi.stubGlobal('location', { reload });
    wrap(<Guard guard="otherTab" />);
    await userEvent.click(screen.getByTestId('guard-retry'));
    expect(reload).toHaveBeenCalled();
  });
});

describe('ContentNotice (US2 AS5; FR-008)', () => {
  it('first visit offline: the sentence and retry', async () => {
    const onRetry = vi.fn();
    wrap(<ContentNotice content={{ state: 'offline_first_visit', pending: [] }} tracks={[]} onRetry={onRetry} />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('first run needs a connection');
    await userEvent.click(screen.getByTestId('content-retry'));
    expect(onRetry).toHaveBeenCalled();
  });

  it('server error and loading lines', () => {
    wrap(<ContentNotice content={{ state: 'error', pending: [] }} tracks={[]} onRetry={() => {}} />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('could not reach the content server');
    cleanup();
    wrap(<ContentNotice content={{ state: 'loading', pending: [] }} tracks={['go', 'linux']} onRetry={() => {}} />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('fetching go, linux');
    expect(screen.queryByTestId('content-retry')).toBeNull();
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
    expect(screen.getByTestId('update-required').textContent).toContain('reload to keep your progress backed up');
    await userEvent.click(screen.getByTestId('reload'));
    expect(reload).toHaveBeenCalled();
  });
});
