import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { type AppView, type Me } from 'app';
import { makePorts, type FakePorts } from '../../../../packages/app/test/fakes';
import { AppContext, type AppCtx } from '../../src/app/context';
import { t, trackName } from '../../src/app/copy';
import { KeepWhich } from '../../src/screens/KeepWhich';

afterEach(cleanup);

function mount(setup: (p: FakePorts) => void) {
  const ports = makePorts();
  setup(ports);
  const view = { pauseSync: vi.fn(), reloadToday: vi.fn(), clear: vi.fn() } as unknown as AppView;
  const reloadContent = vi.fn(async () => {});
  const router = createMemoryRouter(
    [
      { path: '/sign-in/keep-which', element: <KeepWhich /> },
      { path: '*', element: <p data-testid="elsewhere" /> },
    ],
    { initialEntries: ['/sign-in/keep-which'] },
  );
  const r = render(
    <AppContext.Provider value={{ ports, view, reloadContent } as unknown as AppCtx}>
      <RouterProvider router={router} />
    </AppContext.Provider>,
  );
  const where = () => router.state.location.pathname;
  return { ports, view, reloadContent, where, r, user: userEvent.setup() };
}

const pendingWith = (summary: Me['summary']) => (p: FakePorts) => {
  p.storage.completeOnboarding([{ track: 'go', goal: 'learn' }]);
  p.storage.localSummary = () => ({ daysDone: 14, activeTracks: ['go'], lastDay: '2026-10-30' });
  p.storage.setKv('keep_which_pending', JSON.stringify({ learner_id: 'L9', summary }));
  p.storage.setKv('oauth_return', '/profile');
  p.storage.setKv('work_email_asked', '1');
};
const pending = pendingWith({ days_done: 4, active_tracks: ['linux'], last_day: '2026-10-03' });

const lastUsed = (day: string) =>
  t('keep.lastUsed', { date: new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(Date.parse(`${day}T00:00:00Z`)) });

describe('KeepWhich (US3 AS4; 014 FR-051)', () => {
  it('shows per side the days done, the tracks and last used, plus the sub; pauses sync while mounted', () => {
    const { view, r } = mount(pending);
    expect(document.body.textContent).toContain(t('keep.subWeb'));
    const browser = screen.getByTestId('keep-phone').textContent!;
    expect(browser).toContain(t('keep.browser'));
    expect(browser).toContain(t('keep.days', { n: 14, unit: t('keep.dayPlural') }));
    expect(browser).toContain(trackName('go'));
    expect(browser).toContain(lastUsed('2026-10-30'));
    const account = screen.getByTestId('keep-account').textContent!;
    expect(account).toContain(t('keep.days', { n: 4, unit: t('keep.dayPlural') }));
    expect(account).toContain(trackName('linux'));
    expect(account).toContain(lastUsed('2026-10-03'));
    expect(view.pauseSync).toHaveBeenLastCalledWith(true);
    r.unmount();
    expect(view.pauseSync).toHaveBeenLastCalledWith(false);
  });

  it('a side with no answers yet leaves last used out', () => {
    mount(pendingWith({ days_done: 1, active_tracks: ['linux'] }));
    expect(screen.getByTestId('keep-account').textContent).not.toContain(t('keep.lastUsed', { date: '' }).trim());
    expect(screen.getByTestId('keep-account').textContent).toContain(t('keep.days', { n: 1, unit: t('keep.day') }));
  });

  it('a pick names what is kept; nothing changes until the button is pressed', async () => {
    const { user, ports } = mount(pending);
    const confirm = screen.getByTestId('keep-confirm') as HTMLButtonElement;
    expect(confirm.disabled).toBe(true);
    await user.click(screen.getByTestId('keep-phone'));
    expect(screen.getByTestId('keep-phone').getAttribute('aria-checked')).toBe('true');
    expect(confirm.textContent).toBe(t('keep.confirmBrowser'));
    await user.click(screen.getByTestId('keep-account'));
    expect(screen.getByTestId('keep-phone').getAttribute('aria-checked')).toBe('false');
    expect(confirm.textContent).toBe(t('keep.confirmAccount'));
    expect(ports.network.calls).toEqual([]);
  });

  it('keeping the account restores, clears the key and opens the saved route', async () => {
    const { user, ports, reloadContent, where } = mount(pending);
    await user.click(screen.getByTestId('keep-account'));
    await user.click(screen.getByTestId('keep-confirm'));
    await act(async () => {});
    expect(ports.network.calls).toContain('restore L9');
    expect(reloadContent).toHaveBeenCalled();
    expect(ports.storage.getKv('keep_which_pending')).toBe('');
    expect(where()).toBe('/profile');
  });

  it('keeping this browser replaces the account data', async () => {
    const { user, ports } = mount(pending);
    await user.click(screen.getByTestId('keep-phone'));
    await user.click(screen.getByTestId('keep-confirm'));
    expect(ports.network.calls).toEqual(expect.arrayContaining(['deleteData', 'syncNow']));
    expect(ports.storage.getKv('learner_id')).toBe('L9');
  });

  it('a failed keep says nothing changed, keeps the pick, and the button retries', async () => {
    const { user, ports } = mount((p) => {
      pending(p);
      p.network.fail.restore = () => {
        throw new Error('down');
      };
    });
    await user.click(screen.getByTestId('keep-account'));
    await user.click(screen.getByTestId('keep-confirm'));
    expect(screen.getByTestId('keep-error').textContent).toContain(t('keep.err'));
    expect(screen.getByTestId('keep-account').getAttribute('aria-checked')).toBe('true');
    expect(screen.getByTestId('keep-confirm').textContent).toBe(t('action.retry'));
    ports.network.fail.restore = undefined;
    await user.click(screen.getByTestId('keep-confirm'));
    await act(async () => {});
    expect(ports.network.calls.filter((c) => c === 'restore L9')).toHaveLength(2);
  });

  it('an empty account is the one-line confirmation: this browser kept, the account side not pickable', async () => {
    const { user, ports } = mount(pendingWith({ days_done: 0, active_tracks: [] }));
    expect(screen.getByTestId('keep-one-empty').textContent).toBe(t('keep.oneEmptyWeb'));
    expect(screen.getByTestId('keep-phone').getAttribute('aria-checked')).toBe('true');
    expect((screen.getByTestId('keep-account') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByTestId('keep-account').textContent).toContain(t('keep.noTracks'));
    expect(screen.getByTestId('keep-confirm').textContent).toBe(t('action.continue'));
    await user.click(screen.getByTestId('keep-confirm'));
    expect(ports.network.calls).toEqual(expect.arrayContaining(['deleteData', 'syncNow']));
  });
});
