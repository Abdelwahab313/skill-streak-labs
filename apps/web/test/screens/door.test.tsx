import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SkinContext, type Skin } from 'app';
import { makePorts, type FakePorts } from '../../../../packages/app/test/fakes';
import { AppContext, type AppCtx } from '../../src/app/context';
import { Done } from '../../src/screens/Done';

const DAY = '2026-09-30';
beforeEach(() => vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} })));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function mount(daysDone: number, skin: Skin = 'terminal', setup: (p: FakePorts) => void = () => {}) {
  const ports = makePorts();
  for (let i = 0; i < daysDone; i++) ports.storage.sessions.set(`2026-09-0${i + 1}`, { localDay: `2026-09-0${i + 1}`, cardIds: [], createdAt: 1, doneAt: 2, timeZone: 'UTC' });
  setup(ports);
  render(
    <SkinContext.Provider value={skin}>
      <AppContext.Provider value={{ ports } as unknown as AppCtx}>
        <Done localDay={DAY} timeZone="UTC" />
      </AppContext.Provider>
    </SkinContext.Provider>,
  );
  return { ports, user: userEvent.setup() };
}

describe('fake doors on Done (US6 AS1–AS2; FR-021)', () => {
  it('no card under 3 days done', () => {
    mount(2);
    expect(screen.queryByTestId('door-pro')).toBeNull();
    expect(screen.queryByTestId('door-team')).toBeNull();
  });

  it('pro at 3 days, the last child of main; one tap recorded over five clicks', async () => {
    const { user, ports } = mount(3);
    const card = screen.getByTestId('door-pro');
    expect(card.parentElement!.lastElementChild).toBe(card);
    await user.click(screen.getByTestId('door-more'));
    expect(ports.storage.calls.recordFakeDoorTap).toEqual(['pro']);
    expect(screen.getByTestId('door-email')).toBeTruthy();
  });

  it('invite: an invalid email says so; a valid one records once and shows the sent line', async () => {
    const { user, ports } = mount(3);
    await user.click(screen.getByTestId('door-more'));
    await user.type(screen.getByTestId('door-email'), 'nope{Enter}');
    expect(screen.getByTestId('door-error').textContent).toBe("that's not an email");
    await user.clear(screen.getByTestId('door-email'));
    await user.type(screen.getByTestId('door-email'), 'ada@example.com{Enter}');
    expect(ports.storage.calls.recordInvite).toEqual([['pro', 'ada@example.com']]);
    expect(screen.getByTestId('door-sent').textContent).toBe("queued — we'll write to ada@example.com");
  });

  it('prefills the invite field from the account email', async () => {
    const { user } = mount(3, 'terminal', (p) => {
      p.auth.email = 'ada@work.io';
    });
    await user.click(screen.getByTestId('door-more'));
    await act(async () => {});
    expect((screen.getByTestId('door-email') as HTMLInputElement).value).toBe('ada@work.io');
  });

  it('hide removes the card and records nothing', async () => {
    const { user, ports } = mount(3);
    await user.click(screen.getByTestId('door-hide'));
    expect(screen.queryByTestId('door-pro')).toBeNull();
    expect(ports.storage.getKv('doors_hidden')).toBe('1');
    expect(ports.storage.calls.recordFakeDoorTap).toEqual([]);
  });

  it('Plain skin words', () => {
    mount(3, 'plain');
    expect(screen.getByTestId('door-pro').textContent).not.toMatch(/queued|exit|✔/);
  });
});
