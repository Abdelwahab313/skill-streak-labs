// Background sync with the Go API (specs/1-mvp/003-api-sync/plan.md "Sync", contracts/api.md).
import { AppState, Platform } from 'react-native';
import app from '../app.json';
import { captureDayDone } from './analytics';
import * as auth from './auth';
import {
  getActiveTracks,
  getKv,
  markCaptured,
  markInstallSynced,
  markSynced,
  pendingBatch,
  pendingInstallBatch,
  replaceAll,
  setKv,
  uncapturedDoneDays,
  type ExportData,
} from './db';

export type SyncStatus = 'ok' | 'retrying' | 'signin_again' | 'update_required';
export type AfterSignIn = 'upload' | 'restore' | 'keep_which';

/** Response of `PUT /v1/me`. */
export interface Me {
  learner_id: string;
  summary: { days_done: number; active_tracks: string[] };
}

const BATCH = 500;
const BACKOFF_MS = [5_000, 15_000, 60_000];
const VERSION = app.expo.version;

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(`API ${status} ${code}`);
  }
}

let running: Promise<void> | null = null;
let status: SyncStatus = 'ok';
let failures = 0;
let retryTimer: ReturnType<typeof setTimeout> | null = null;

export function getSyncStatus(): SyncStatus {
  return status;
}

interface RequestOptions {
  /** `false` for the account-free route (005 `POST /v1/install/sync`): no token is read and no `Authorization` header is sent. */
  auth?: boolean;
}

async function request<T>(method: string, path: string, body?: unknown, options: RequestOptions = {}, refreshed = false): Promise<T> {
  const base = process.env.EXPO_PUBLIC_API_URL;
  const withAuth = options.auth ?? true;
  const token = withAuth ? await auth.accessToken() : null;
  if (!base || (withAuth && !token)) throw new ApiError(0, 'signed_out');
  const headers: Record<string, string> = {
    'X-App-Version': VERSION,
    'X-Platform': Platform.OS,
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${base}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  if (res.ok) return (res.status === 204 ? null : await res.json()) as T;

  const code: string = (await res.json().catch(() => ({}))).error ?? 'server_error';
  if (res.status === 401 && code === 'unauthenticated' && !refreshed && (await auth.refresh())) {
    return request<T>(method, path, body, options, true);
  }
  if (res.status === 401 && code === 'account_gone') await auth.signOut();
  if (res.status === 426) setKv('update_required', VERSION);
  throw new ApiError(res.status, code);
}

function clearRetry(): void {
  if (retryTimer) clearTimeout(retryTimer);
  retryTimer = null;
}

function scheduleRetry(): void {
  const delay = BACKOFF_MS[Math.min(failures, BACKOFF_MS.length - 1)];
  failures++;
  status = 'retrying';
  retryTimer = setTimeout(() => {
    retryTimer = null;
    if (AppState.currentState === 'active') syncNow();
  }, delay);
}

/** Uploads every unsynced row. Single flight: returns at once while a sync runs. Never throws. */
export function syncNow(): Promise<void> {
  if (running) return Promise.resolve();
  running = run().finally(() => {
    running = null;
  });
  return running;
}

async function run(): Promise<void> {
  if (getKv('update_required') === VERSION) {
    status = 'update_required';
    return;
  }
  clearRetry();

  // 005 FR-017: hand each newly done day to the SDK exactly once. Local only; the SDK sends it itself.
  for (const day of uncapturedDoneDays()) {
    captureDayDone(day);
    markCaptured(day.local_day);
  }

  // 005 FR-003, FR-021: the install-only records and payer signals go out with no token, signed in or
  // not, with the 003 handling of 413, 5xx and 426. A 400 leaves them for a later build and lets the
  // learner batch below still run.
  let ilimit = BATCH;
  for (;;) {
    const b = pendingInstallBatch(ilimit);
    if (b.days.length === 0 && b.signals.length === 0) break;
    try {
      await request('POST', '/v1/install/sync', { install_id: getKv('install_id'), ...b }, { auth: false });
    } catch (e) {
      if (!(e instanceof ApiError)) return scheduleRetry(); // network failure
      if (e.status === 413 && ilimit > 1) {
        ilimit = Math.floor(ilimit / 2);
        continue;
      }
      if (e.status >= 500) return scheduleRetry();
      if (e.status === 426) {
        status = 'update_required';
        return;
      }
      if (e.status === 400) console.warn('install sync rejected', e.code);
      break;
    }
    markInstallSynced(b);
    const full = [b.days, b.signals].some((rows) => rows.length === ilimit);
    if (!full) break;
  }

  // 003 learner batch, unchanged: `request` throws `signed_out` without a token, and run() returns.
  let limit = BATCH;
  for (;;) {
    const batch = pendingBatch(limit);
    const tz = getKv('tz');
    const sendTz = tz !== null && tz !== getKv('tz_sent');
    try {
      await request('POST', '/v1/sync', {
        install_id: getKv('install_id'),
        ...(sendTz ? { time_zone: { zone: tz, since: Number(getKv('tz_since')) } } : {}),
        active_tracks: getActiveTracks(),
        ...batch,
      });
    } catch (e) {
      if (!(e instanceof ApiError)) return scheduleRetry(); // network failure
      if (e.status === 413 && limit > 1) {
        limit = Math.floor(limit / 2);
        continue;
      }
      if (e.status >= 500) return scheduleRetry();
      if (e.status === 401) status = 'signin_again';
      if (e.status === 426) status = 'update_required';
      if (e.status === 400) console.warn('sync rejected', e.code);
      return;
    }
    markSynced(batch);
    if (sendTz) setKv('tz_sent', tz);
    failures = 0;
    status = 'ok';
    const full = [batch.reviews, batch.sessions, batch.track_events].some((rows) => rows.length === limit);
    if (!full) return;
  }
}

/** Cancels a pending retry and resets the back-off. */
export function stopSync(): void {
  clearRetry();
  failures = 0;
  status = 'ok';
}

/** Call on every foreground (FR-013): records a zone change so the next batch carries it. */
export function noteTimeZone(zone: string, now: Date): void {
  if (getKv('tz') === zone) return;
  setKv('tz', zone);
  setKv('tz_since', String(now.getTime()));
}

/** plan.md "After sign-in": what to do with the phone's and the account's data. */
export function decideAfterSignIn(hasLocalData: boolean, me: Me, kvLearnerId: string | null): AfterSignIn {
  if (me.summary.days_done === 0 && me.summary.active_tracks.length === 0) return 'upload';
  if (kvLearnerId === me.learner_id) return 'upload';
  if (!hasLocalData) return 'restore';
  return 'keep_which';
}

/** Creates the learner if missing and links this install (FR-017). Call after every sign-in. */
export function putMe(): Promise<Me> {
  return request<Me>('PUT', '/v1/me', { install_id: getKv('install_id') });
}

/** Replaces the phone's data with the account's (US3, FR-012 "the account"). */
export async function restore(learnerId: string): Promise<void> {
  replaceAll(await request<ExportData>('GET', '/v1/me/export'), learnerId);
}

/** Deletes the account's rows but keeps the account (FR-012 "this phone"). */
export async function deleteData(): Promise<void> {
  await request('DELETE', '/v1/me/data');
}

/** Hard-deletes the account (FR-006). Throws on failure; the call is idempotent, so retry it. */
export async function deleteAccount(): Promise<void> {
  await request('DELETE', '/v1/me');
}
