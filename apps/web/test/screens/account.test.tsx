import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { type AppView } from 'app';
import { makePorts, type FakePorts } from '../../../../packages/app/test/fakes';
import { AppContext, type AppCtx } from '../../src/app/context';
import { t } from '../../src/app/copy';
import { Account } from '../../src/screens/Account';

afterEach(cleanup);

function mount(setup: (p: FakePorts) => void = () => {}) {
  const ports = makePorts();
  setup(ports);
  const view = { pauseSync: vi.fn(), reloadToday: vi.fn(), clear: vi.fn() } as unknown as AppView;
  const router = createMemoryRouter(
    [
      { path: '/profile/account', element: <Account /> },
      { path: '*', element: <p data-testid="elsewhere" /> },
    ],
    { initialEntries: ['/profile/account'] },
  );
  render(
    <AppContext.Provider value={{ ports, view, email: 'ada@example.com' } as unknown as AppCtx}>
      <RouterProvider router={router} />
    </AppContext.Provider>,
  );
  const where = () => router.state.location.pathname;
  return { ports, view, where, user: userEvent.setup() };
}

describe('Account (US3 AS5, US4; 014 FR-050 restyle)', () => {
  it('shows the email, the work email row and the sign-out note; back goes to Profile', async () => {
    const { user, where } = mount((p) => p.storage.setKv('work_domain', 'acme.com'));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(t('account.title'));
    expect(screen.getByTestId('account-email').textContent).toBe('ada@example.com');
    expect(screen.getByTestId('account-work').textContent).toContain(t('account.work'));
    expect(screen.getByTestId('account-work').textContent).toContain('acme.com');
    expect(document.body.textContent).toContain(t('account.signOutNoteWeb'));
    await user.click(screen.getByTestId('account-back'));
    expect(where()).toBe('/profile');
  });

  it('Delete account is a quiet button in pen, apart from Sign out (board § Signed in)', () => {
    mount();
    const del = screen.getByTestId('delete-account');
    expect(del.dataset.variant).toBe('quiet');
    expect(del.dataset.tone).toBe('pen');
    expect(screen.getByTestId('account-back').getAttribute('aria-label')).toBe(t('action.back'));
  });

  it('the work email row reads Not added and opens the work email screen', async () => {
    const { user, where } = mount();
    expect(screen.getByTestId('account-work').textContent).toContain(t('account.workNone'));
    await user.click(screen.getByTestId('account-work'));
    expect(where()).toBe('/profile/account/work-email');
  });

  it('sign-out with unsynced rows asks first; Stay signed in keeps the session', async () => {
    const { user, ports } = mount((p) => {
      p.storage.unsynced = 3;
      p.auth.token = 'tok';
    });
    await user.click(screen.getByTestId('sign-out'));
    const sheet = screen.getByRole('dialog');
    expect(sheet.textContent).toContain(t('account.offline'));
    expect(screen.getByTestId('unsynced').textContent).toBe(t('account.unsyncedWeb', { n: 3, unit: t('account.changesAre') }));
    await user.click(screen.getByTestId('stay-signed-in'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(ports.auth.calls).not.toContain('signOut');
    await user.click(screen.getByTestId('sign-out'));
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('Sign out anyway signs out and returns to Profile', async () => {
    const { user, ports, where } = mount((p) => {
      p.storage.unsynced = 1;
      p.auth.token = 'tok';
    });
    await user.click(screen.getByTestId('sign-out'));
    expect(screen.getByTestId('unsynced').textContent).toBe(t('account.unsyncedWeb', { n: 1, unit: t('account.changeIs') }));
    await user.click(screen.getByTestId('sign-out-anyway'));
    expect(ports.auth.calls).toContain('signOut');
    expect(where()).toBe('/profile');
  });

  it('delete asks in a sheet; Keep my account closes it with nothing sent', async () => {
    const { user, ports } = mount();
    await user.click(screen.getByTestId('delete-account'));
    const sheet = screen.getByRole('dialog');
    expect(sheet.textContent).toContain(t('account.deleteTitle'));
    expect(sheet.textContent).toContain(t('account.deleteWarnWeb'));
    await user.click(screen.getByTestId('delete-account-cancel'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(ports.network.calls).not.toContain('deleteAccount');
  });

  it('delete: flush, delete, drop, sign out, wipe; then / with the install id kept', async () => {
    const { user, ports, view, where } = mount((p) => p.storage.setKv('install_id', 'I1'));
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

  it('a failed delete says nothing changed in this browser', async () => {
    const { user } = mount((p) => {
      p.network.fail.deleteAccount = () => {
        throw new Error('down');
      };
    });
    await user.click(screen.getByTestId('delete-account'));
    await user.click(screen.getByTestId('delete-account-confirm'));
    await act(async () => {});
    expect(screen.getByTestId('account-error').textContent).toContain(t('account.errDeleteWeb'));
  });
});
