import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { SkinContext, type AppView } from 'app';
import { makePorts, type FakePorts } from '../../../../packages/app/test/fakes';
import { AppContext, type AppCtx } from '../../src/app/context';
import { Account } from '../../src/screens/Account';
import { KeepWhich } from '../../src/screens/KeepWhich';

afterEach(cleanup);

function mount(path: string, setup: (p: FakePorts) => void = () => {}) {
  const ports = makePorts();
  setup(ports);
  const view = { pauseSync: vi.fn(), reloadToday: vi.fn(), clear: vi.fn() } as unknown as AppView;
  const reloadContent = vi.fn(async () => {});
  const router = createMemoryRouter(
    [
      { path: '/sign-in/keep-which', element: <KeepWhich /> },
      { path: '/profile/account', element: <Account /> },
      { path: '*', element: <p data-testid="elsewhere" /> },
    ],
    { initialEntries: [path] },
  );
  const r = render(
    <SkinContext.Provider value="terminal">
      <AppContext.Provider value={{ ports, view, reloadContent, email: 'ada@example.com' } as unknown as AppCtx}>
        <RouterProvider router={router} />
      </AppContext.Provider>
    </SkinContext.Provider>,
  );
  const where = () => router.state.location.pathname;
  return { ports, view, reloadContent, where, r, user: userEvent.setup() };
}

const pending = (p: FakePorts) => {
  p.storage.completeOnboarding([{ track: 'go', goal: 'learn' }]);
  p.storage.setKv('keep_which_pending', JSON.stringify({ learner_id: 'L9', summary: { days_done: 4, active_tracks: ['linux'] } }));
  p.storage.setKv('oauth_return', '/profile');
  p.storage.setKv('work_email_asked', '1');
};

describe('KeepWhich (US3 AS4; Decision 7)', () => {
  it('reads the choice from kv, pauses sync while mounted', () => {
    const { view, r } = mount('/sign-in/keep-which', pending);
    expect(screen.getByTestId('keep-account').textContent).toContain('4 days done');
    expect(screen.getByTestId('keep-account').textContent).toContain('linux');
    expect(view.pauseSync).toHaveBeenLastCalledWith(true);
    r.unmount();
    expect(view.pauseSync).toHaveBeenLastCalledWith(false);
  });

  it('keeping the account restores, clears the key and opens the saved route', async () => {
    const { user, ports, reloadContent, where } = mount('/sign-in/keep-which', pending);
    await user.click(screen.getByTestId('keep-account'));
    await act(async () => {});
    expect(ports.network.calls).toContain('restore L9');
    expect(reloadContent).toHaveBeenCalled();
    expect(ports.storage.getKv('keep_which_pending')).toBe('');
    expect(where()).toBe('/profile');
  });

  it('keeping the phone replaces the account data', async () => {
    const { user, ports } = mount('/sign-in/keep-which', pending);
    await user.click(screen.getByTestId('keep-phone'));
    expect(ports.network.calls).toEqual(expect.arrayContaining(['deleteData', 'syncNow']));
    expect(ports.storage.getKv('learner_id')).toBe('L9');
  });
});

describe('Account (US3 AS5, US4)', () => {
  it('shows the email; sign-out with unsynced rows says how many first', async () => {
    const { user, ports, where } = mount('/profile/account', (p) => {
      p.storage.unsynced = 2;
      p.auth.token = 'tok';
    });
    expect(screen.getByTestId('account-email').textContent).toBe('ada@example.com');
    await user.click(screen.getByTestId('sign-out'));
    expect(screen.getByTestId('unsynced').textContent).toMatch(/^2 changes are not backed up yet/);
    expect(ports.auth.calls).not.toContain('signOut');
    await user.click(screen.getByTestId('sign-out-anyway'));
    expect(ports.auth.calls).toContain('signOut');
    expect(where()).toBe('/profile');
  });

  it('delete: flush, delete, drop, sign out, wipe; then / with the install id kept', async () => {
    const { user, ports, view, where } = mount('/profile/account', (p) => {
      p.storage.setKv('install_id', 'I1');
    });
    await user.click(screen.getByTestId('delete-account'));
    await user.click(screen.getByTestId('delete-account-confirm'));
    await act(async () => {});
    expect(ports.network.calls).toContain('deleteAccount');
    expect(ports.analytics.calls.slice(-2)).toEqual(['flushAnalytics', 'dropQueuedEvents']);
    expect(ports.storage.events).toContain('wipeLocal');
    expect(ports.storage.getKv('install_id')).toBe('I1');
    expect(view.clear).toHaveBeenCalled();
    expect(where()).toBe('/');
  });
});
