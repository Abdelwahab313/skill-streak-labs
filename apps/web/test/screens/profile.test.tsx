import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useEffect } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { SkinContext, useSkin } from 'app';
import { makePorts, type FakePorts } from '../../../../packages/app/test/fakes';
import { AppContext, type AppCtx } from '../../src/app/context';
import { Profile } from '../../src/screens/Profile';

afterEach(cleanup);

function Harness({ ports, email }: { ports: FakePorts; email: string | null }) {
  const { skin, setSkin } = useSkin(ports.storage);
  useEffect(() => {
    document.documentElement.dataset.skin = skin;
  }, [skin]);
  const router = createMemoryRouter(
    [
      { path: '/profile', element: <Profile /> },
      { path: '*', element: <p data-testid="elsewhere" /> },
    ],
    { initialEntries: ['/profile'] },
  );
  return (
    <SkinContext.Provider value={skin}>
      <AppContext.Provider value={{ ports, email, skin, setSkin } as unknown as AppCtx}>
        <RouterProvider router={router} />
      </AppContext.Provider>
    </SkinContext.Provider>
  );
}

function mount(email: string | null = null) {
  const ports = makePorts();
  render(<Harness ports={ports} email={email} />);
  return { ports, user: userEvent.setup() };
}

describe('Profile (US4 AS2, AS3; FR-024)', () => {
  it('rows are buttons: tracks, then account to sign-in when signed out', async () => {
    const { user } = mount();
    expect(screen.getByTestId('profile-tracks').tagName).toBe('BUTTON');
    await user.click(screen.getByTestId('profile-account'));
    expect(screen.getByTestId('elsewhere')).toBeTruthy();
  });

  it('signed in, the account row shows the email', () => {
    mount('ada@example.com');
    expect(screen.getByTestId('profile-account').textContent).toContain('ada@example.com');
  });

  it('the skin radiogroup starts on terminal; plain is stored and set on <html>', async () => {
    const { user, ports } = mount();
    expect(screen.getByRole('radiogroup').getAttribute('aria-label')).toBe('skin');
    expect(screen.getByTestId('skin-terminal').getAttribute('aria-checked')).toBe('true');
    await user.click(screen.getByTestId('skin-plain'));
    await act(async () => {});
    expect(ports.storage.getKv('skin')).toBe('plain');
    expect(document.documentElement.dataset.skin).toBe('plain');
    expect(screen.getByTestId('skin-plain').getAttribute('aria-checked')).toBe('true');
  });

  it('privacy opens the site page in a new tab', () => {
    mount();
    const a = screen.getByTestId('profile-privacy') as HTMLAnchorElement;
    expect(a.getAttribute('href')).toMatch(/\/privacy$/);
    expect(a.target).toBe('_blank');
    expect(a.rel).toBe('noopener');
  });
});
