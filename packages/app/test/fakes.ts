// In-memory ports for the flow tests. The storage fake keeps the db.ts semantics the flows
// depend on: one review per card per day, answer() refuses a duplicate, overrule() only for a
// typed fail not yet overruled, completeOnboarding() replaces the active rows.
import {
  answerXp, schedule, totalXp, trackXp, type ActiveTrack, type DayRecord, type Goal, type Input, type Verdict, type XpFloor, type XpRow,
} from 'core';
import type {
  AnalyticsPort, AnswerArgs, AnswerResult, AuthPort, CardState, ClockPort, Door, LifecyclePort, Me, NetworkPort, Ports,
  Review, Session, SignInMethod, StoragePort, SyncStatus,
} from '../src/ports';

export class FakeStorage implements StoragePort {
  tracks: ActiveTrack[] = [];
  cardStates = new Map<string, CardState>();
  sessions = new Map<string, Session & { timeZone: string }>();
  reviews: Review[] = [];
  kv = new Map<string, string>();
  events: string[] = [];
  unsynced = 0;
  /** 006 payer-signal writes, recorded and never read back (spec FR-013). */
  calls: { recordFakeDoorTap: Door[]; recordInvite: [Door, string][]; recordWorkDomain: string[] } = {
    recordFakeDoorTap: [],
    recordInvite: [],
    recordWorkDomain: [],
  };
  private nextId = 1;
  /** Card id -> input, so `overrule` can apply the typed-only rule like db.ts's caller does. */
  inputs = new Map<string, Input>();
  /** Card id -> home track, set by the first `answer` (the `track` of a `card_state` row). */
  cardTracks = new Map<string, string>();
  /** Review ids whose XP is held. */
  held = new Set<number>();

  getActiveTracks() {
    return [...this.tracks].sort((a, b) => a.position - b.position);
  }
  getCardStates() {
    return new Map(this.cardStates);
  }
  getSession(localDay: string) {
    const s = this.sessions.get(localDay);
    return s ? { localDay: s.localDay, cardIds: [...s.cardIds], createdAt: s.createdAt, doneAt: s.doneAt } : null;
  }
  saveSession(localDay: string, cardIds: string[], timeZone: string) {
    if (this.sessions.has(localDay)) throw new Error(`session ${localDay} exists`);
    this.sessions.set(localDay, { localDay, cardIds, createdAt: Date.now(), doneAt: null, timeZone });
    this.events.push(`saveSession ${localDay}`);
  }
  getReviews(localDay: string) {
    return this.reviews.filter((r) => r.localDay === localDay);
  }
  answer(a: AnswerArgs): AnswerResult | null {
    if (this.reviews.some((r) => r.cardId === a.cardId && r.localDay === a.localDay)) return null;
    const before = this.cardStates.get(a.cardId);
    const after = schedule(before ? JSON.parse(before.fsrs) : null, a.verdict, a.now);
    this.cardStates.set(a.cardId, { due: after.due.getTime(), fsrs: JSON.stringify(after) });
    if (!before) this.cardTracks.set(a.cardId, a.track);
    const id = this.nextId++;
    const { xp, held } = answerXp(a.verdict, a.difficulty);
    if (held) this.held.add(id);
    this.reviews.push({
      id, cardId: a.cardId, localDay: a.localDay, answeredAt: a.now.getTime(), verdict: a.verdict,
      overruled: false, selfGraded: a.selfGraded, msTaken: a.msTaken, cardBefore: before?.fsrs ?? null, xp,
    });
    this.events.push(`answer ${a.cardId} ${a.verdict}`);
    let done = false;
    const s = this.sessions.get(a.localDay);
    if (s && s.doneAt === null && s.cardIds.every((c) => this.reviews.some((r) => r.cardId === c && r.localDay === a.localDay))) {
      s.doneAt = a.now.getTime();
      done = true;
    }
    return { reviewId: id, done };
  }
  overrule(reviewId: number, input: Input, now: Date, difficulty?: number) {
    const r = this.reviews.find((x) => x.id === reviewId);
    if (!r || r.verdict !== 'fail' || r.overruled || input !== 'typed') return false;
    r.verdict = 'pass';
    r.overruled = true;
    const { xp, held } = answerXp('pass', difficulty);
    r.xp = Math.max(r.xp, xp);
    if (held) this.held.add(r.id);
    this.events.push(`overrule ${r.cardId} ${now.getTime()}`);
    return true;
  }
  xpRows(): XpRow[] {
    return this.reviews.flatMap(({ id, cardId, xp }) => {
      const track = this.cardTracks.get(cardId);
      return track === undefined ? [] : [{ id, track, xp }];
    });
  }
  heldXp() {
    return this.reviews.filter((r) => this.held.has(r.id)).map((r) => ({ id: r.id, cardId: r.cardId, track: this.cardTracks.get(r.cardId)! }));
  }
  settleXp(rows: { id: number; xp: number }[]) {
    for (const { id, xp } of rows) {
      const r = this.reviews.find((x) => x.id === id);
      if (r) r.xp = Math.max(r.xp, xp);
      this.held.delete(id);
    }
  }
  xpShown(practice = 0) {
    const floor = this.kv.get('xp_floor');
    const byTrack = trackXp(this.xpRows(), floor === undefined ? undefined : (JSON.parse(floor) as XpFloor));
    return { byTrack, total: totalXp(byTrack, practice) };
  }
  completeOnboarding(picks: { track: string; goal: Goal }[]) {
    this.tracks = picks.map((p, position) => ({ ...p, position }));
    this.events.push(`completeOnboarding ${picks.map((p) => `${p.track}:${p.goal}`).join(',')}`);
  }
  setGoal(track: string, goal: Goal) {
    this.tracks = this.tracks.map((t) => (t.track === track ? { ...t, goal } : t));
    this.events.push(`setGoal ${track} ${goal}`);
  }
  addTrack(track: string, goal: Goal) {
    this.tracks.push({ track, goal, position: this.tracks.length });
    this.events.push(`addTrack ${track} ${goal}`);
  }
  removeTrack(track: string) {
    this.tracks = this.tracks.filter((t) => t.track !== track);
    this.events.push(`removeTrack ${track}`);
  }
  getKv(key: string) {
    return this.kv.get(key) ?? null;
  }
  setKv(key: string, value: string) {
    this.kv.set(key, value);
    this.events.push(`setKv ${key} ${value}`);
  }
  hasLocalData() {
    return this.reviews.length > 0 || this.tracks.length > 0;
  }
  localSummary() {
    const days = this.reviews.map((r) => r.localDay).sort();
    return {
      daysDone: [...this.sessions.values()].filter((s) => s.doneAt !== null).length,
      activeTracks: this.getActiveTracks().map((t) => t.track),
      lastDay: days.at(-1) ?? null,
    };
  }
  markAllUnsynced() {
    this.events.push('markAllUnsynced');
  }
  wipeLocal() {
    const install = this.kv.get('install_id');
    this.tracks = [];
    this.cardStates.clear();
    this.sessions.clear();
    this.reviews = [];
    this.cardTracks.clear();
    this.held.clear();
    this.kv.clear();
    if (install) this.kv.set('install_id', install);
    this.events.push('wipeLocal');
  }
  unsyncedCount() {
    return this.unsynced;
  }
  recordFakeDoorTap(door: Door) {
    this.calls.recordFakeDoorTap.push(door);
  }
  recordInvite(door: Door, email: string) {
    this.calls.recordInvite.push([door, email]);
  }
  recordWorkDomain(domain: string) {
    this.calls.recordWorkDomain.push(domain);
  }
  dayRecords(): DayRecord[] {
    return [...this.sessions.values()]
      .filter((s) => s.doneAt !== null || s.cardIds.length === 0)
      .map((s) => ({ day: s.localDay, status: s.doneAt !== null ? 'done' : 'empty' }));
  }
}

export class FakeAuth implements AuthPort {
  methods: SignInMethod[] = ['google', 'email'];
  token: string | null = null;
  email: string | null = null;
  calls: string[] = [];
  listeners = new Set<(signedIn: boolean) => void>();
  /** Set to a function that throws to script a failure of the named call. */
  fail: Partial<Record<'sendEmailCode' | 'verifyEmailCode' | 'signInWithApple' | 'signInWithGoogle' | 'signOut', () => never>> = {};
  cancelSocial = false;

  async sendEmailCode(email: string) {
    this.calls.push(`sendEmailCode ${email}`);
    this.fail.sendEmailCode?.();
  }
  async verifyEmailCode(email: string, code: string) {
    this.calls.push(`verifyEmailCode ${email} ${code}`);
    this.fail.verifyEmailCode?.();
    this.token = 'tok';
    this.email = email;
  }
  async signInWithApple() {
    this.calls.push('signInWithApple');
    this.fail.signInWithApple?.();
    if (this.cancelSocial) return false;
    this.token = 'tok';
    return true;
  }
  async signInWithGoogle() {
    this.calls.push('signInWithGoogle');
    this.fail.signInWithGoogle?.();
    if (this.cancelSocial) return false;
    this.token = 'tok';
    return true;
  }
  async signOut() {
    this.calls.push('signOut');
    this.fail.signOut?.();
    this.token = null;
    this.email = null;
  }
  async accessToken() {
    return this.token;
  }
  async currentEmail() {
    return this.email;
  }
  onAuthChange(listener: (signedIn: boolean) => void) {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  }
}

export class FakeNetwork implements NetworkPort {
  calls: string[] = [];
  status: SyncStatus = 'ok';
  me: Me = { learner_id: 'L1', summary: { days_done: 0, active_tracks: [] } };
  fail: Partial<Record<'putMe' | 'restore' | 'deleteData' | 'deleteAccount', () => never>> = {};
  reachable = new Set<() => void>();

  async syncNow() {
    this.calls.push('syncNow');
  }
  getSyncStatus() {
    return this.status;
  }
  noteTimeZone(zone: string) {
    this.calls.push(`noteTimeZone ${zone}`);
  }
  async putMe() {
    this.calls.push('putMe');
    this.fail.putMe?.();
    return this.me;
  }
  async restore(learnerId: string) {
    this.calls.push(`restore ${learnerId}`);
    this.fail.restore?.();
  }
  async deleteData() {
    this.calls.push('deleteData');
    this.fail.deleteData?.();
  }
  async deleteAccount() {
    this.calls.push('deleteAccount');
    this.fail.deleteAccount?.();
  }
  onReachable(listener: () => void) {
    this.reachable.add(listener);
    return () => void this.reachable.delete(listener);
  }
  fireReachable() {
    for (const l of this.reachable) l();
  }
}

export class FakeLifecycle implements LifecyclePort {
  listeners = new Set<() => void>();
  onForeground(listener: () => void) {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  }
  fireForeground() {
    for (const l of this.listeners) l();
  }
}

export class FakeClock implements ClockPort {
  constructor(
    public at = Date.parse('2026-09-27T10:00:00Z'),
    public zone = 'Europe/Berlin',
  ) {}
  now() {
    return new Date(this.at);
  }
  timeZone() {
    return this.zone;
  }
  advance(ms: number) {
    this.at += ms;
  }
}

export class FakeAnalytics implements AnalyticsPort {
  calls: string[] = [];
  captureInstallLinked(learnerId: string) {
    this.calls.push(`captureInstallLinked ${learnerId}`);
  }
  async flushAnalytics() {
    this.calls.push('flushAnalytics');
  }
  dropQueuedEvents() {
    this.calls.push('dropQueuedEvents');
  }
}

export interface FakePorts extends Ports {
  storage: FakeStorage;
  auth: FakeAuth;
  network: FakeNetwork;
  lifecycle: FakeLifecycle;
  clock: FakeClock;
  analytics: FakeAnalytics;
  logged: [string, number][];
}

export function makePorts(overrides: Partial<FakePorts> = {}): FakePorts {
  const logged: [string, number][] = [];
  return {
    storage: new FakeStorage(),
    auth: new FakeAuth(),
    network: new FakeNetwork(),
    lifecycle: new FakeLifecycle(),
    clock: new FakeClock(),
    analytics: new FakeAnalytics(),
    logged,
    log: (name, value) => void logged.push([name, value]),
    ...overrides,
  };
}

export type { Verdict };
