import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { DoorsFlow } from 'app';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { t } from '../../src/app/copy';
import { DoorCard } from '../../src/components/DoorCard';

afterEach(cleanup);

const flow = (over: Partial<DoorsFlow>): DoorsFlow => ({
  door: 'pro',
  phase: 'offer',
  email: '',
  error: null,
  sentTo: null,
  tap: vi.fn(),
  setEmail: vi.fn(),
  sendInvite: vi.fn(),
  hide: vi.fn(),
  ...over,
});

describe('DoorCard', () => {
  it('offers with the title, the coming-soon badge and a secondary Tell me more', () => {
    const f = flow({});
    render(<DoorCard flow={f} />);
    const card = screen.getByTestId('door-pro');
    expect(card.textContent).toContain(t('door.pro.title'));
    expect(card.textContent).toContain(t('door.title'));
    expect(screen.getByTestId('door-more').dataset.variant).toBe('secondary');
    fireEvent.click(screen.getByTestId('door-more'));
    expect(f.tap).toHaveBeenCalledTimes(1);
  });

  it('keeps the invite a disabled primary button until an address is typed, never highlighter', () => {
    const { rerender } = render(<DoorCard flow={flow({ phase: 'invite' })} />);
    const invite = screen.getByTestId('door-invite') as HTMLButtonElement;
    expect(invite.dataset.variant).toBe('primary');
    expect(invite.disabled).toBe(true);
    rerender(<DoorCard flow={flow({ phase: 'invite', email: 'lena.park@acme.io' })} />);
    expect((screen.getByTestId('door-invite') as HTMLButtonElement).disabled).toBe(false);
    expect((screen.getByTestId('door-email') as HTMLInputElement).value).toBe('lena.park@acme.io');
  });

  it('shows the error under the field and marks it invalid', () => {
    render(<DoorCard flow={flow({ phase: 'invite', email: 'lena.park@', error: 'field.errEmail' })} />);
    expect(screen.getByTestId('door-error').textContent).toBe(t('field.errEmail'));
    expect(screen.getByTestId('door-email').getAttribute('aria-invalid')).toBe('true');
  });

  it('thanks with the address once sent, and hides on request', () => {
    const f = flow({ phase: 'sent', sentTo: 'lena.park@acme.io' });
    render(<DoorCard flow={f} />);
    expect(screen.getByTestId('door-sent').textContent).toBe(t('door.sent', { email: 'lena.park@acme.io' }));
    fireEvent.click(screen.getByTestId('door-hide'));
    expect(f.hide).toHaveBeenCalledTimes(1);
  });
});
