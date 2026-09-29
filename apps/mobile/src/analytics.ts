// The app's PostHog surface (specs/1-mvp/005-instrumentation/plan.md "App"): the only
// `posthog-react-native` import in apps/mobile/src. Two events (FR-017), no identify, alias or
// group (FR-016), and nothing exported here ever throws (FR-019): a PostHog failure is logged and
// otherwise invisible to the learner.
import PostHog, { PostHogPersistedProperty } from 'posthog-react-native';
import { getKv, type WireInstallDay } from './db';

let client: PostHog | null = null;

/** Built on first use, after `openDb()`, so `kv.install_id` exists to be the distinct id (research.md section 2). */
function posthog(): PostHog {
  if (client === null) {
    client = new PostHog(process.env.EXPO_PUBLIC_POSTHOG_KEY ?? 'disabled', {
      host: 'https://eu.i.posthog.com',
      disabled: !process.env.EXPO_PUBLIC_POSTHOG_KEY, // jest and keyless builds: nothing leaves the device (FR-016)
      bootstrap: { distinctId: getKv('install_id')!, isIdentifiedId: false }, // distinct id = install id
      personProfiles: 'always', // research.md section 1: a person exists for bulk_delete to find (FR-026)
      captureAppLifecycleEvents: false, // FR-017
      disableGeoip: true, // FR-018
      preloadFeatureFlags: false, // FR-017: flags and surveys off
      disableRemoteFeatureFlags: true,
      disableSurveys: true,
    });
  }
  return client;
}

function guarded(what: string, work: () => void): void {
  try {
    work();
  } catch (e) {
    console.warn(`analytics ${what} failed`, e);
  }
}

/** `daily_session_done` with the same values as the install-only record (FR-017). */
export function captureDayDone(day: WireInstallDay): void {
  guarded('capture', () =>
    posthog().capture('daily_session_done', { local_day: day.local_day, done_at: day.done_at, time_zone: day.time_zone }),
  );
}

/** `install_linked` after each successful `PUT /v1/me` (FR-017). */
export function captureInstallLinked(learnerId: string): void {
  guarded('capture', () => posthog().capture('install_linked', { learner_id: learnerId }));
}

/** Sends what is queued; before `DELETE /v1/me`, so PostHog's deletion covers it (FR-028). */
export async function flushAnalytics(): Promise<void> {
  try {
    await posthog().flush();
  } catch (e) {
    console.warn('analytics flush failed', e);
  }
}

/** Drops whatever the flush could not send, after a confirmed account deletion (FR-028). */
export function dropQueuedEvents(): void {
  guarded('drop', () => posthog().setPersistedProperty(PostHogPersistedProperty.Queue, null));
}
