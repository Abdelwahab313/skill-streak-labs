// Every web test runs with posthog-js mocked (005 SC-005): any event other than the two 005 names
// throws, so a stray capture fails the run. `matchMedia` is stubbed because jsdom lacks it.
import { vi } from 'vitest';

export const ALLOWED_EVENTS = ['daily_session_done', 'install_linked'];

vi.mock('posthog-js', () => {
  const captured: { event: string; properties: Record<string, unknown> | undefined }[] = [];
  const posthog = {
    captured,
    init: vi.fn(),
    capture: vi.fn((event: string, properties?: Record<string, unknown>) => {
      if (!ALLOWED_EVENTS.includes(event)) throw new Error(`unexpected analytics event: ${event}`);
      captured.push({ event, properties });
    }),
    get_distinct_id: vi.fn(() => 'mock-distinct-id'),
    reset: vi.fn(),
  };
  return { default: posthog, posthog };
});

// Node-environment test files (`// @vitest-environment node`) have no window.
if (typeof window !== 'undefined') window.matchMedia ??= (query: string): MediaQueryList => ({
  matches: false,
  media: query,
  onchange: null,
  addListener: () => {},
  removeListener: () => {},
  addEventListener: () => {},
  removeEventListener: () => {},
  dispatchEvent: () => false,
});
