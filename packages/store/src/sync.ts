// Background sync with the Go API (specs/1-mvp/003-api-sync/plan.md "Sync", contracts/api.md), shared by
// mobile and web: every platform read comes in through `SyncDeps` (012 data-model.md "sync engine").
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
  type WireInstallDay,
} from './db';

export type SyncStatus = 'ok' | 'retrying' | 'signin_again' | 'update_required';

/** 004: the server's streak of record and the learner's reminder setting (004 contracts/api.md). */
export interface WireStreak {
  days: number;
  freezes: number;
  longest: number;
  last_done_day: string | null;
  extended_today: boolean;
}

export interface WireReminder {
  on: boolean;
  minute: number;
}

/** Response of `PUT /v1/me`. */
export interface Me {
  learner_id: string;
  summary: { days_done: number; active_tracks: string[]; streak?: WireStreak; reminder?: WireReminder };
}

interface SyncResponse {
  streak?: WireStreak;
  reminder?: WireReminder;
}

/** The part of `fetch` the engine calls; the platform's own `fetch` satisfies it. */
export type FetchLike = (
  url: string,
  init: { method: string; headers: Record<string, string>; body?: string },
) => Promise<{ ok: boolean; status: number; json(): Promise<any> }>;

export interface SyncDeps {
  fetch: FetchLike;
  apiUrl: string;
  auth: { accessToken(): Promise<string | null>; refresh(): Promise<boolean>; signOut(): Promise<void> };
  version: string;
  platform: 'ios' | 'android' | 'web';
  isForeground(): boolean;
  captureDayDone(day: WireInstallDay): void;
  warn(message: string, ...rest: unknown[]): void;
}

const BATCH = 500;
const BACKOFF_MS = [5_000, 15_000, 60_000];

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(`API ${status} ${code}`);
  }
}

/** The learner's reminder setting as the device holds it (absent keys: on, 19:00). */
export function localReminder(): WireReminder {
  return { on: getKv('reminder_on') !== '0', minute: Number(getKv('reminder_minute') ?? 1140) };
}

/** Records a zone change so the next batch carries it (003 FR-013). Call on every foreground. */
export function noteTimeZone(zone: string, now: Date): void {
  if (getKv('tz') === zone) return;
  setKv('tz', zone);
  setKv('tz_since', String(now.getTime()));
}

/** The auth subject of a JWT access token, read without verification (the API verifies); null if not a JWT. */
function subjectOf(token: string | null): string | null {
  try {
    const part = token?.split('.')[1];
    if (!part) return null;
    const json = atob(part.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(part.length / 4) * 4, '='));
    const sub = JSON.parse(json).sub;
    return typeof sub === 'string' ? sub : null;
  } catch {
    return null;
  }
}

export function createSync(deps: SyncDeps) {
  // Called unbound: a browser's `fetch` throws "Illegal invocation" when called as a method of `deps`.
  const doFetch = deps.fetch;
  const { auth, version: VERSION, platform } = deps;

  let running: Promise<void> | null = null;
  let status: SyncStatus = 'ok';
  let failures = 0;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  const syncedListeners = new Set<() => void>();

  function getSyncStatus(): SyncStatus {
    return status;
  }

  interface RequestOptions {
    /** `false` for the account-free route (005 `POST /v1/install/sync`): no token is read and no `Authorization` header is sent. */
    auth?: boolean;
  }

  async function request<T>(method: string, path: string, body?: unknown, options: RequestOptions = {}, refreshed = false): Promise<T> {
    const base = deps.apiUrl;
    const withAuth = options.auth ?? true;
    const token = withAuth ? await auth.accessToken() : null;
    if (!base || (withAuth && !token)) throw new ApiError(0, 'signed_out');
    const headers: Record<string, string> = {
      'X-App-Version': VERSION,
      'X-Platform': platform,
    };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const res = await doFetch(`${base}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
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
      if (deps.isForeground()) syncNow();
    }, delay);
  }

  /** Uploads every unsynced row. Single flight: returns at once while a sync runs. Never throws. */
  function syncNow(): Promise<void> {
    if (running) return Promise.resolve();
    running = run().finally(() => {
      running = null;
      syncedListeners.forEach((l) => l());
    });
    return running;
  }

  /** 004: runs after every sync attempt, so the reminder is re-asserted against the server's view. */
  function onSynced(listener: () => void): () => void {
    syncedListeners.add(listener);
    return () => syncedListeners.delete(listener);
  }

  /** 004 FR-002, FR-012: keeps the server's streak, and its reminder setting unless a local change is pending. */
  function adopt(res: SyncResponse | null | undefined): void {
    if (res?.streak) setKv('streak_server', JSON.stringify(res.streak));
    if (res?.reminder && getKv('reminder_dirty') !== '1') {
      setKv('reminder_on', res.reminder.on ? '1' : '0');
      setKv('reminder_minute', String(res.reminder.minute));
    }
  }

  /** The push registration to send, while the token or the zone differs from what the server confirmed. */
  function pendingPush(): { token: string; platform: string; time_zone: string } | null {
    const token = getKv('push_token');
    const tz = getKv('tz');
    if (!token || !tz || (platform !== 'ios' && platform !== 'android')) return null;
    if (token === getKv('push_token_sent') && tz === getKv('push_tz_sent')) return null;
    return { token, platform, time_zone: tz };
  }

  async function run(): Promise<void> {
    if (getKv('update_required') === VERSION) {
      status = 'update_required';
      return;
    }
    clearRetry();

    // 005 FR-017: hand each newly done day to the SDK exactly once. Local only; the SDK sends it itself.
    for (const day of uncapturedDoneDays()) {
      deps.captureDayDone(day);
      markCaptured(day.local_day);
    }

    // 005 FR-003, FR-021: the install-only records and payer signals go out with no token, signed in or
    // not, with the 003 handling of 413, 5xx and 426. A 400 leaves them for a later build and lets the
    // learner batch below still run.
    let ilimit = BATCH;
    let push = pendingPush();
    for (;;) {
      const b = pendingInstallBatch(ilimit);
      if (b.days.length === 0 && b.signals.length === 0 && b.empty_days.length === 0 && !push) break;
      const { empty_days, ...rest } = b;
      try {
        await request(
          'POST',
          '/v1/install/sync',
          { install_id: getKv('install_id'), ...rest, ...(empty_days.length > 0 ? { empty_days } : {}), ...(push ? { push } : {}) },
          { auth: false },
        );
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
        if (e.status === 400) deps.warn('install sync rejected', e.code);
        break;
      }
      markInstallSynced(b);
      if (push) {
        setKv('push_token_sent', push.token);
        setKv('push_tz_sent', push.time_zone);
        push = null;
      }
      const full = [b.days, b.signals, b.empty_days].some((rows) => rows.length === ilimit);
      if (!full) break;
    }

    // 003 learner batch: `request` throws `signed_out` without a token, and run() returns. Nothing goes
    // to an account before this install is linked to it (003 plan.md "After sign-in" sets
    // `kv.learner_id`): a fresh device that already holds a session, such as a browser landing on the
    // OAuth callback, would otherwise replace the account's active tracks with its empty list.
    // The same holds after signing in to a different account: until putMe links this install under the
    // new token's subject, and until the learner's keep-which choice records that learner in
    // `kv.learner_id`, a batch would replace the new account's tracks with this device's.
    const learnerId = getKv('learner_id');
    if (learnerId === null) return;
    const sub = subjectOf(await auth.accessToken());
    if (getKv('link_sub') === null && sub !== null) {
      // A link recorded before `link_sub` existed: adopt the current session as its owner, once.
      setKv('link_sub', sub);
      setKv('link_learner', learnerId);
    }
    if (sub !== null && sub !== getKv('link_sub')) return;
    const linkLearner = getKv('link_learner');
    if (linkLearner !== null && linkLearner !== learnerId) return;
    let limit = BATCH;
    for (;;) {
      const batch = pendingBatch(limit);
      const tz = getKv('tz');
      const sendTz = tz !== null && tz !== getKv('tz_sent');
      const reminder = getKv('reminder_dirty') === '1' ? localReminder() : null;
      let res: SyncResponse | null;
      try {
        res = await request<SyncResponse | null>('POST', '/v1/sync', {
          install_id: getKv('install_id'),
          ...(sendTz ? { time_zone: { zone: tz, since: Number(getKv('tz_since')) } } : {}),
          ...(reminder ? { reminder } : {}),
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
        if (e.status === 400) deps.warn('sync rejected', e.code);
        return;
      }
      markSynced(batch);
      if (sendTz) setKv('tz_sent', tz);
      if (reminder) {
        const now = localReminder();
        if (now.on === reminder.on && now.minute === reminder.minute) setKv('reminder_dirty', '0');
      }
      adopt(res);
      failures = 0;
      status = 'ok';
      const full = [batch.reviews, batch.sessions, batch.track_events].some((rows) => rows.length === limit);
      if (!full) return;
    }
  }

  /** Cancels a pending retry and resets the back-off. */
  function stopSync(): void {
    clearRetry();
    failures = 0;
    status = 'ok';
  }

  /** Creates the learner if missing and links this install (FR-017). Call after every sign-in. */
  async function putMe(): Promise<Me> {
    const sub = subjectOf(await auth.accessToken());
    const me = await request<Me>('PUT', '/v1/me', { install_id: getKv('install_id') });
    if (sub !== null) setKv('link_sub', sub);
    setKv('link_learner', me.learner_id);
    adopt(me.summary);
    return me;
  }

  /** Replaces the phone's data with the account's (US3, FR-012 "the account"). */
  async function restore(learnerId: string): Promise<void> {
    replaceAll(await request<ExportData>('GET', '/v1/me/export'), learnerId);
  }

  /** Deletes the account's rows but keeps the account (FR-012 "this phone"). */
  async function deleteData(): Promise<void> {
    await request('DELETE', '/v1/me/data');
  }

  /** Hard-deletes the account (FR-006). Throws on failure; the call is idempotent, so retry it. */
  async function deleteAccount(): Promise<void> {
    await request('DELETE', '/v1/me');
  }

  return { syncNow, getSyncStatus, stopSync, onSynced, putMe, restore, deleteData, deleteAccount };
}
