import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { lifecycle } from '../../src/ports/lifecycle';

let visibility: DocumentVisibilityState = 'visible';

function setVisibility(state: DocumentVisibilityState) {
  visibility = state;
  document.dispatchEvent(new Event('visibilitychange'));
}

beforeEach(() => {
  vi.useFakeTimers();
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('lifecycle.onForeground (FR-019)', () => {
  it('fires on visibilitychange to visible and on focus, once for both within 500 ms', () => {
    const listener = vi.fn();
    const off = lifecycle.onForeground(listener);

    setVisibility('visible');
    window.dispatchEvent(new Event('focus'));
    expect(listener).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(500);
    window.dispatchEvent(new Event('focus'));
    expect(listener).toHaveBeenCalledTimes(2);

    vi.advanceTimersByTime(500);
    setVisibility('visible');
    expect(listener).toHaveBeenCalledTimes(3);
    off();
  });

  it('does not fire on hidden', () => {
    const listener = vi.fn();
    const off = lifecycle.onForeground(listener);
    setVisibility('hidden');
    expect(listener).not.toHaveBeenCalled();
    off();
  });

  it('unsubscribes', () => {
    const listener = vi.fn();
    lifecycle.onForeground(listener)();
    setVisibility('visible');
    window.dispatchEvent(new Event('focus'));
    expect(listener).not.toHaveBeenCalled();
  });
});
