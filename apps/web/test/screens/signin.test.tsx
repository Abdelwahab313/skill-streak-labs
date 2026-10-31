import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { type AppView } from 'app';
import { makePorts, type FakePorts } from '../../../../packages/app/test/fakes';
import { AppContext, type AppCtx } from '../../src/app/context';
import { t } from '../../src/app/copy';
import { promptSignIn, returnRoute } from '../../src/app/signIn';
import { SignIn } from '../../src/screens/SignIn';

afterEach(cleanup);

const view = { reloadToday: vi.fn(), sync: vi.fn() } as unknown as AppView;

function mount(path: string, setup: (p: FakePorts) => void = () => {}) {
  const ports = makePorts();
  const reloadContent = vi.fn(async () => {});
  setup(ports);
  const router = createMemoryRouter(
    [
      { path: '/sign-in', element: <SignIn /> },
      { path: '*', element: <p data-testid="elsewhere" /> },
    ],
    { initialEntries: [path] },
  );
  render(
    <>
      <AppContext.Provider value={{ ports, view, reloadContent } as unknown as AppCtx}>
        <RouterProvider router={router} />
      </AppContext.Provider>
    </>,
  );
  const where = () => router.state.location.pathname + router.state.location.search;
  return { ports, where, reloadContent, user: userEvent.setup() };
}

describe('SignIn (US3 AS1–AS3; 014 FR-050)', () => {
  it('offers the email code only, even when the port also offers Google; not now returns to from', async () => {
    const { user, where, ports } = mount('/sign-in?from=/profile');
    expect(ports.auth.methods).toContain('google');
    expect(screen.getAllByRole('button').map((b) => b.getAttribute('data-testid'))).toEqual(['signin-not-now', 'signin-send']);
    expect(document.body.textContent).not.toContain(t('signin.google'));
    expect(document.body.textContent).not.toContain(t('signin.apple'));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(t('signin.title'));
    expect(screen.getByLabelText(t('signin.emailLabel'))).toBe(screen.getByTestId('signin-email'));
    await user.click(screen.getByTestId('signin-not-now'));
    expect(where()).toBe('/profile');
  });

  it('the code button stays disabled until there is an address', async () => {
    const { user } = mount('/sign-in');
    expect((screen.getByTestId('signin-send') as HTMLButtonElement).disabled).toBe(true);
    await user.type(screen.getByTestId('signin-email'), 'a');
    expect((screen.getByTestId('signin-send') as HTMLButtonElement).disabled).toBe(false);
  });

  it('code sent: names the address, resends, and goes back for another address', async () => {
    const { user, ports } = mount('/sign-in');
    await user.type(screen.getByTestId('signin-email'), 'ada@example.com{Enter}');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(t('signin.codeTitle'));
    expect(document.body.textContent).toContain(t('signin.codeSent', { email: 'ada@example.com' }));
    await user.click(screen.getByTestId('signin-resend'));
    expect(ports.auth.calls.filter((c) => c === 'sendEmailCode ada@example.com')).toHaveLength(2);
    await user.click(screen.getByTestId('signin-change-email'));
    expect((screen.getByTestId('signin-email') as HTMLInputElement).value).toBe('ada@example.com');
  });

  it('an address the server refuses shows errSend under the field', async () => {
    const { user } = mount('/sign-in', (p) => {
      p.auth.fail.sendEmailCode = () => {
        throw new Error('bad');
      };
    });
    await user.type(screen.getByTestId('signin-email'), 'ada@example.com{Enter}');
    expect(screen.getByTestId('signin-error').textContent).toBe(t('signin.errSend'));
    expect(screen.getByTestId('signin-email').getAttribute('aria-invalid')).toBe('true');
  });

  it('email: send the code, verify, link the install, then go to from', async () => {
    const { user, where, ports } = mount('/sign-in?from=/profile', (p) => ports0(p));
    await user.type(screen.getByTestId('signin-email'), 'ada@example.com{Enter}');
    expect(ports.auth.calls).toContain('sendEmailCode ada@example.com');
    await user.type(screen.getByTestId('signin-code'), '123456{Enter}');
    await act(async () => {});
    expect(ports.network.calls).toContain('putMe');
    expect(where()).toBe('/profile');
  });

  it('a failed code shows the error through the copy map', async () => {
    const { user } = mount('/sign-in', (p) => {
      p.auth.fail.verifyEmailCode = () => {
        throw new Error('bad');
      };
    });
    await user.type(screen.getByTestId('signin-email'), 'ada@example.com{Enter}');
    await user.type(screen.getByTestId('signin-code'), '000000{Enter}');
    expect(screen.getByTestId('signin-error').textContent).toBe(t('signin.errCode'));
    expect(screen.getByTestId('signin-code').getAttribute('aria-invalid')).toBe('true');
  });

  it('while the code is checked the button is busy and a second press does nothing', async () => {
    let release = () => {};
    const { user, ports } = mount('/sign-in', (p) => {
      const verify = p.auth.verifyEmailCode.bind(p.auth);
      p.auth.verifyEmailCode = async (email: string, code: string) => {
        await new Promise<void>((r) => (release = r));
        return verify(email, code);
      };
      ports0(p);
    });
    await user.type(screen.getByTestId('signin-email'), 'ada@example.com{Enter}');
    await user.type(screen.getByTestId('signin-code'), '123456{Enter}');
    expect(screen.getByTestId('signin-verify').getAttribute('aria-busy')).toBe('true');
    expect((screen.getByTestId('signin-verify') as HTMLButtonElement).disabled).toBe(true);
    await act(async () => release());
    expect(ports.auth.calls.filter((c) => c.startsWith('verifyEmailCode'))).toHaveLength(1);
  });
});

// A learner with local data who has been asked the work email already, so after sign-in goes straight back.
function ports0(p: FakePorts) {
  p.storage.setKv('work_email_asked', '1');
}

describe('after the code (US3 AS1–AS3)', () => {
  async function signIn(user: ReturnType<typeof mount>['user']) {
    await user.type(screen.getByTestId('signin-email'), 'ada@example.com{Enter}');
    await user.type(screen.getByTestId('signin-code'), '123456{Enter}');
    await act(async () => {});
  }

  it('keep_which: stores the choice and opens /sign-in/keep-which', async () => {
    const { where, ports, user } = mount('/sign-in?from=/', (p) => {
      p.storage.completeOnboarding([{ track: 'go', goal: 'learn' }]);
      p.network.me = { learner_id: 'L9', summary: { days_done: 4, active_tracks: ['linux'] } };
    });
    await signIn(user);
    expect(where()).toBe('/sign-in/keep-which');
    expect(JSON.parse(ports.storage.getKv('keep_which_pending')!)).toMatchObject({ learner_id: 'L9' });
  });

  it('first sign-in with local data returns to from; the work-email step waits for Done (014 FR-052)', async () => {
    const { where, user } = mount('/sign-in?from=/profile', (p) => {
      p.storage.completeOnboarding([{ track: 'go', goal: 'learn' }]);
    });
    await signIn(user);
    expect(where()).toBe('/profile');
  });

  it('restore: pulls the account, reloads content before today is built, then opens the route', async () => {
    const { where, ports, reloadContent, user } = mount('/sign-in?from=/', (p) => {
      p.storage.setKv('work_email_asked', '1');
      p.network.me = { learner_id: 'L7', summary: { days_done: 9, active_tracks: ['go'] } };
    });
    await signIn(user);
    expect(ports.network.calls).toContain('restore L7');
    expect(reloadContent).toHaveBeenCalledTimes(1);
    expect(view.reloadToday).not.toHaveBeenCalled();
    expect(where()).toBe('/');
  });
});

describe('sign-in prompt (003 FR-002)', () => {
  it('asks a signed-out learner once per day', async () => {
    const ports = makePorts();
    expect(await promptSignIn(ports, '2026-09-30')).toBe(true);
    expect(await promptSignIn(ports, '2026-09-30')).toBe(false);
    expect(await promptSignIn(ports, '2026-10-01')).toBe(true);
    ports.auth.token = 'tok';
    expect(await promptSignIn(ports, '2026-10-02')).toBe(false);
  });

  it('returnRoute reads from out of a /sign-in URL', () => {
    expect([returnRoute(null), returnRoute(''), returnRoute('/sign-in?from=/profile'), returnRoute('/profile/tracks')]).toEqual(['/', '/', '/profile', '/profile/tracks']);
  });
});
