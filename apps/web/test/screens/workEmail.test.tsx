import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { SkinContext } from 'app';
import { makePorts, type FakePorts } from '../../../../packages/app/test/fakes';
import { AppContext, type AppCtx } from '../../src/app/context';
import { Account } from '../../src/screens/Account';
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
    <SkinContext.Provider value="terminal">
      <AppContext.Provider value={{ ports, email: 'ada@example.com', view: {} } as unknown as AppCtx}>
        <RouterProvider router={router} />
      </AppContext.Provider>
    </SkinContext.Provider>,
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
    expect(screen.getByTestId('work-error').textContent).toBe('that looks like a personal address — a work one, if you have it');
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
    expect(screen.getByTestId('work-skip').textContent).toBe('back');
    await user.click(screen.getByTestId('work-skip'));
    expect(where()).toBe('/profile/account');
  });
});
