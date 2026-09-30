import posthog from 'posthog-js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAnalytics, POSTHOG_OPTIONS } from '../../src/ports/analytics';

type Mock = typeof posthog & { captured: { event: string; properties: Record<string, unknown> | undefined }[] };
const mock = posthog as unknown as Mock;

const storage = { getKv: (key: string) => (key === 'install_id' ? 'install-1' : null) };

beforeEach(() => {
  vi.stubEnv('VITE_POSTHOG_KEY', 'phc_test');
  mock.captured.length = 0;
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe('analytics port (FR-018)', () => {
  it('initialises once with the install id as distinct id and everything else off', () => {
    const a = createAnalytics(storage);
    a.captureInstallLinked('L1');
    a.captureInstallLinked('L2');
    expect(posthog.init).toHaveBeenCalledTimes(1);
    expect(posthog.init).toHaveBeenCalledWith('phc_test', {
      ...POSTHOG_OPTIONS,
      bootstrap: { distinctID: 'install-1', isIdentifiedID: false },
    });
    expect(POSTHOG_OPTIONS).toMatchObject({
      api_host: 'https://eu.i.posthog.com',
      person_profiles: 'always',
      autocapture: false,
      capture_pageview: false,
      capture_pageleave: false,
      disable_session_recording: true,
      disable_surveys: true,
      advanced_disable_flags: true,
      request_batching: false,
    });
  });

  it('captureDayDone sends the 005 properties only', () => {
    createAnalytics(storage).captureDayDone({ local_day: '2026-09-30', done_at: 1_759_212_000_000, time_zone: 'Europe/Berlin' });
    expect(mock.captured).toEqual([
      { event: 'daily_session_done', properties: { local_day: '2026-09-30', done_at: 1_759_212_000_000, time_zone: 'Europe/Berlin' } },
    ]);
  });

  it('captureInstallLinked sends learner_id only', () => {
    createAnalytics(storage).captureInstallLinked('L1');
    expect(mock.captured).toEqual([{ event: 'install_linked', properties: { learner_id: 'L1' } }]);
  });

  it('keyless: nothing is initialised or captured', async () => {
    vi.stubEnv('VITE_POSTHOG_KEY', '');
    const a = createAnalytics(storage);
    a.captureDayDone({ local_day: '2026-09-30', done_at: 1, time_zone: null });
    a.captureInstallLinked('L1');
    await a.flushAnalytics();
    a.dropQueuedEvents();
    expect(posthog.init).not.toHaveBeenCalled();
    expect(mock.captured).toEqual([]);
  });

  it('never throws when the SDK does', () => {
    vi.mocked(posthog.capture).mockImplementationOnce(() => {
      throw new Error('boom');
    });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(() => createAnalytics(storage).captureInstallLinked('L1')).not.toThrow();
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('dropQueuedEvents has nothing to drop because batching is off', () => {
    expect(POSTHOG_OPTIONS.request_batching).toBe(false);
    expect(() => createAnalytics(storage).dropQueuedEvents()).not.toThrow();
  });
});
