// The web's PostHog surface (spec FR-018; mirrors apps/mobile/src/analytics.ts): the only
// `posthog-js` import under apps/web/src. Two events, no identify, alias or group, and nothing
// exported here ever throws (005 FR-019). The browser SDK keeps unsent events in memory only
// (plan.md Claims), so batching is off: an event is sent at capture or lost, never queued.
import type { PostHog, PostHogConfig } from 'posthog-js';
import type { AnalyticsPort, StoragePort } from 'app';

/** One done day, as the install-only record (005 contracts/api.md). */
export interface WireInstallDay {
  local_day: string;
  done_at: number;
  time_zone: string | null;
}

export const POSTHOG_OPTIONS = {
  api_host: 'https://eu.i.posthog.com',
  person_profiles: 'always',
  autocapture: false,
  capture_pageview: false,
  capture_pageleave: false,
  disable_session_recording: true,
  disable_surveys: true,
  advanced_disable_flags: true,
  request_batching: false,
} as const satisfies Partial<PostHogConfig>;

export type WebAnalytics = AnalyticsPort & { captureDayDone(day: WireInstallDay): void };

export function createAnalytics(storage: Pick<StoragePort, 'getKv'>): WebAnalytics {
  let loading: Promise<PostHog> | null = null;

  // Loaded and initialised on first use (the SDK is not on the first-paint path), after `openDb()`,
  // so `kv.install_id` exists to be the distinct id.
  function client(): Promise<PostHog> | null {
    const key = import.meta.env.VITE_POSTHOG_KEY;
    if (!key) return null;
    loading ??= import('posthog-js').then(({ default: posthog }) => {
      posthog.init(key, { ...POSTHOG_OPTIONS, bootstrap: { distinctID: storage.getKv('install_id')!, isIdentifiedID: false } });
      return posthog;
    });
    return loading;
  }

  function guarded(what: string, work: (p: PostHog) => void): void {
    const warn = (e: unknown) => console.warn(`analytics ${what} failed`, e);
    try {
      client()?.then(work).catch(warn);
    } catch (e) {
      warn(e);
    }
  }

  return {
    captureDayDone(day) {
      guarded('capture', (p) => p.capture('daily_session_done', { local_day: day.local_day, done_at: day.done_at, time_zone: day.time_zone }));
    },
    captureInstallLinked(learnerId) {
      guarded('capture', (p) => p.capture('install_linked', { learner_id: learnerId }));
    },
    async flushAnalytics() {
      // With `request_batching: false` every capture was sent as it happened; nothing waits.
    },
    dropQueuedEvents() {
      // Nothing is queued (batching off); kept for the 005 deletion sequence's call order.
    },
  };
}
