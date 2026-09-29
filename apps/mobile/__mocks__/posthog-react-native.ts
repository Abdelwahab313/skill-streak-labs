// Manual jest mock of posthog-react-native (specs/1-mvp/005-instrumentation/plan.md "Test mock").
// Jest indexes every `__mocks__/<module>` file under `roots` (apps/mobile) and uses it for the
// node module of that name without a `jest.mock` call. It enforces SC-005: a capture is legal only
// for the two FR-017 events with their listed properties, and identify/alias/group are never called.
// analytics.ts swallows every SDK error (FR-019), so a bad call is also recorded in `violations`;
// suites assert it stays empty.

export const PostHogPersistedProperty = { Queue: 'queue' } as const;

export interface Call {
  method: 'constructor' | 'capture' | 'flush' | 'setPersistedProperty';
  args: unknown[];
}

/** Every constructor and method call on every client, in order. */
export const calls: Call[] = [];

/** Calls that broke the FR-017 rules. */
export const violations: string[] = [];

const ALLOWED: Record<string, readonly string[]> = {
  daily_session_done: ['local_day', 'done_at', 'time_zone'],
  install_linked: ['learner_id'],
};

function violate(message: string): never {
  violations.push(message);
  throw new Error(`posthog mock: ${message}`);
}

export default class PostHog {
  constructor(
    readonly apiKey: string,
    readonly options: Record<string, unknown> = {},
  ) {
    calls.push({ method: 'constructor', args: [apiKey, options] });
  }

  capture(event: string, properties?: Record<string, unknown>): void {
    calls.push({ method: 'capture', args: [event, properties] });
    const allowed = ALLOWED[event];
    if (!allowed) violate(`capture of unlisted event "${event}"`);
    const extra = Object.keys(properties ?? {}).filter((k) => !allowed.includes(k));
    if (extra.length > 0) violate(`capture "${event}" with unlisted properties ${extra.join(', ')}`);
  }

  identify(): never {
    violate('identify called');
  }

  alias(): never {
    violate('alias called');
  }

  group(): never {
    violate('group called');
  }

  createPersonProfile(): never {
    violate('createPersonProfile called');
  }

  async flush(): Promise<void> {
    calls.push({ method: 'flush', args: [] });
  }

  setPersistedProperty(key: string, value: unknown): void {
    calls.push({ method: 'setPersistedProperty', args: [key, value] });
  }
}
