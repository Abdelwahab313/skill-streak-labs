import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { workEmailDue } from 'app';
import { makePorts, type FakePorts } from '../../../../packages/app/test/fakes';
import { AppContext, type AppCtx } from '../../src/app/context';
import { t } from '../../src/app/copy';
import { nextAfterSignIn } from '../../src/app/signIn';
import { Account } from '../../src/screens/Account';
import { Done } from '../../src/screens/Done';
import { WorkEmail } from '../../src/screens/WorkEmail';

afterEach(cleanup);

function mount(path: string, setup: (p: FakePorts) => void = () => {}) {
  const ports = makePorts();
  setup(ports);
  const log = vi.spyOn(console, 'log');
  const router = createMemoryRouter(
    [
      { path: '/work-email', element: <WorkEmail /> },
      { path: '/profile/account', element: <Account /> },
      { path: '/profile/account/work-email', element: <WorkEmail fromAccount /> },
      { path: '*', element: <p data-testid="elsewhere" /> },
    ],
    { initialEntries: [path] },
  );
  render(
    <>
      <AppContext.Provider value={{ ports, email: 'ada@example.com', view: {} } as unknown as AppCtx}>
        <RouterProvider router={router} />
      </AppContext.Provider>
    </>,
  );
  return { ports, log, where: () => router.state.location.pathname, user: userEvent.setup() };
}

describe('WorkEmail (US6 AS3; FR-021)', () => {
  it('save records the domain only, never logs the email, and returns to the saved route', async () => {
    const { user, ports, log, where } = mount('/work-email', (p) => p.storage.setKv('oauth_return', '/profile'));
    await user.type(screen.getByTestId('work-email'), 'ada@acme.io{Enter}');
    expect(ports.storage.calls.recordWorkDomain).toEqual(['acme.io']);
    expect(ports.storage.getKv('work_email_asked')).toBe('1');
    expect(log.mock.calls.flat().join(' ')).not.toContain('ada@acme.io');
    expect(where()).toBe('/profile');
  });

  it('a free-mail address is refused', async () => {
    const { user, ports } = mount('/work-email');
    await user.type(screen.getByTestId('work-email'), 'ada@gmail.com{Enter}');
    expect(screen.getByTestId('work-error').textContent).toBe(t('work.errFree'));
    expect(ports.storage.calls.recordWorkDomain).toEqual([]);
  });

  it('prefills a work account email; skip records nothing', async () => {
    const { user, ports, where } = mount('/work-email', (p) => {
      p.auth.email = 'ada@acme.io';
    });
    await act(async () => {});
    expect((screen.getByTestId('work-email') as HTMLInputElement).value).toBe('ada@acme.io');
    await user.click(screen.getByTestId('work-skip'));
    expect(ports.storage.calls.recordWorkDomain).toEqual([]);
    expect(where()).toBe('/');
  });

  it("Account's work row opens the step, whose second button is back to Account", async () => {
    const { user, where } = mount('/profile/account', (p) => p.storage.setKv('work_domain', 'acme.io'));
    expect(screen.getByTestId('account-work').textContent).toContain('acme.io');
    await user.click(screen.getByTestId('account-work'));
    expect(where()).toBe('/profile/account/work-email');
    expect(screen.getByTestId('work-skip').textContent).toBe(t('action.back'));
    await user.click(screen.getByTestId('work-skip'));
    expect(where()).toBe('/profile/account');
  });
});

describe('work email on the first Done after sign-in (014 FR-052; 006 FR-009)', () => {
  const DAY = '2026-09-30';

  function done(day: string, ports = makePorts(), email: string | null = 'ada@acme.io') {
    ports.auth.email = email;
    ports.storage.sessions.set(day, { localDay: day, cardIds: [], createdAt: 1, doneAt: 2, timeZone: 'UTC' });
    const router = createMemoryRouter(
      [
        { path: '/', element: <Done localDay={day} timeZone="UTC" /> },
        { path: '/work-email', element: <WorkEmail /> },
      ],
      { initialEntries: ['/'] },
    );
    render(
      <AppContext.Provider value={{ ports, email, view: {} } as unknown as AppCtx}>
        <RouterProvider router={router} />
      </AppContext.Provider>,
    );
    return { ports, where: () => router.state.location.pathname, user: userEvent.setup() };
  }

  beforeEach(() => vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} })));
  afterEach(() => vi.unstubAllGlobals());

  it('sign-in returns to where the learner came from, even with local data and the step still due', () => {
    const { storage } = makePorts();
    storage.reviews.push({ id: 1, cardId: 'a', localDay: DAY } as never);
    expect(storage.hasLocalData() && workEmailDue(storage)).toBe(true);
    expect(nextAfterSignIn(storage, '/profile')).toBe('/profile');
    expect(storage.getKv('oauth_return')).toBe('');
  });

  it('the first Done after sign-in offers the step; the row opens it, prefilled with the work address', async () => {
    const { user, where, ports } = done(DAY);
    const row = screen.getByTestId('done-work-email');
    expect(row.textContent).toContain(t('work.title'));
    expect(ports.storage.getKv('work_email_offer_day')).toBe(DAY);
    await user.click(row);
    expect(where()).toBe('/work-email');
    await act(async () => {});
    expect((screen.getByTestId('work-email') as HTMLInputElement).value).toBe('ada@acme.io');
    expect(screen.getByTestId('work-prefilled').textContent).toBe(t('work.prefilled'));
  });

  it('reopening Done the same day keeps the row; the next Done day shows none', () => {
    const ports = makePorts();
    done(DAY, ports);
    cleanup();
    done(DAY, ports);
    expect(screen.getByTestId('done-work-email')).toBeTruthy();
    cleanup();
    done('2026-10-01', ports);
    expect(screen.queryByTestId('done-work-email')).toBeNull();
  });

  it('no row when signed out or once asked', () => {
    done(DAY, makePorts(), null);
    expect(screen.queryByTestId('done-work-email')).toBeNull();
    cleanup();
    const ports = makePorts();
    ports.storage.setKv('work_email_asked', '1');
    done(DAY, ports);
    expect(screen.queryByTestId('done-work-email')).toBeNull();
  });

  it('a free-mail sign-in address is not prefilled', async () => {
    const { user } = done(DAY, makePorts(), 'ada@gmail.com');
    await user.click(screen.getByTestId('done-work-email'));
    await act(async () => {});
    expect((screen.getByTestId('work-email') as HTMLInputElement).value).toBe('');
    expect(screen.queryByTestId('work-prefilled')).toBeNull();
  });
});
