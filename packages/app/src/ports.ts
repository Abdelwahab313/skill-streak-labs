// Ports of the headless package (spec FR-004). The package declares these; each client
// implements them. Mobile: apps/mobile/src/{db,auth,sync,analytics,lifecycle,clock}.ts.
// Kept in step with specs/1-mvp/011-shared-layer/contracts/ports.ts.
import type { ActiveTrack, Bundle, DayRecord, Goal, Input, Verdict, XpRow } from 'core';

// ---------------------------------------------------------------- storage

export interface Session {
  localDay: string;
  cardIds: string[];
  createdAt: number;
  doneAt: number | null;
}

export interface Review {
  id: number;
  cardId: string;
  localDay: string;
  answeredAt: number;
  verdict: Verdict;
  overruled: boolean;
  selfGraded: boolean;
  msTaken: number;
  cardBefore: string | null;
  /** XP counted so far; never goes down. */
  xp: number;
}

export interface CardState {
  due: number;
  fsrs: string;
}

export interface AnswerArgs {
  cardId: string;
  track: string;
  localDay: string;
  verdict: Verdict;
  selfGraded: boolean;
  msTaken: number;
  now: Date;
  timeZone: string;
  bundleVersion: string;
  /** Undefined while the loaded bundle does not carry it; a right answer's XP is then held. */
  difficulty?: number;
}

export interface AnswerResult {
  reviewId: number;
  done: boolean;
}

export type Door = 'pro' | 'team';

/** The learner database. Mobile: expo-sqlite (`db.ts`). Web (012): browser storage. */
export interface StoragePort {
  getActiveTracks(): ActiveTrack[];
  getCardStates(): Map<string, CardState>;
  getSession(localDay: string): Session | null;
  saveSession(localDay: string, cardIds: string[], timeZone: string): void;
  getReviews(localDay: string): Review[];
  answer(a: AnswerArgs): AnswerResult | null;
  overrule(reviewId: number, input: Input, now: Date, difficulty?: number): boolean;
  /** Every review's XP with its card's home track. */
  xpRows(): XpRow[];
  /** Right answers whose XP waits for their card's difficulty. */
  heldXp(): { id: number; cardId: string; track: string }[];
  settleXp(rows: { id: number; xp: number }[]): void;
  /** Track XP and the total as shown. */
  xpShown(practice?: number): { byTrack: Record<string, number>; total: number };
  completeOnboarding(picks: { track: string; goal: Goal }[], now: Date, timeZone: string): void;
  setGoal(track: string, goal: Goal, now: Date, timeZone: string): void;
  addTrack(track: string, goal: Goal, now: Date, timeZone: string): void;
  removeTrack(track: string, now: Date, timeZone: string): void;
  getKv(key: string): string | null;
  setKv(key: string, value: string): void;
  hasLocalData(): boolean;
  localSummary(): { daysDone: number; activeTracks: string[]; lastDay: string | null };
  markAllUnsynced(): void;
  wipeLocal(): void;
  /** Rows not yet uploaded; shown before sign-out (003 US4 AS1). */
  unsyncedCount(): number;
  // 006 payer signals (005 FR-022 functions; the only writes 006 makes)
  recordFakeDoorTap(door: Door): void;
  recordInvite(door: Door, email: string): void;
  recordWorkDomain(domain: string): void;
  /** 004: done and nothing-due days, the input of core `computeStreak`. */
  dayRecords(): DayRecord[];
}

// ------------------------------------------------------------------- auth

export type SignInMethod = 'apple' | 'google' | 'email';

export interface AuthPort {
  /** What this client offers, in display order. */
  methods: SignInMethod[];
  sendEmailCode(email: string): Promise<void>;
  verifyEmailCode(email: string, code: string): Promise<void>;
  /** False when the learner cancels. */
  signInWithApple(): Promise<boolean>;
  signInWithGoogle(): Promise<boolean>;
  signOut(): Promise<void>;
  accessToken(): Promise<string | null>;
  currentEmail(): Promise<string | null>;
  onAuthChange(listener: (signedIn: boolean) => void): () => void;
}

// ---------------------------------------------------------------- network

export type SyncStatus = 'ok' | 'retrying' | 'signin_again' | 'update_required';

/** 004 contracts/api.md: the server's streak of record and the learner's reminder setting. */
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

export interface Me {
  learner_id: string;
  summary: { days_done: number; active_tracks: string[]; last_day?: string | null; streak?: WireStreak; reminder?: WireReminder };
}

export interface NetworkPort {
  syncNow(): Promise<void>;
  getSyncStatus(): SyncStatus;
  noteTimeZone(zone: string, now: Date): void;
  putMe(): Promise<Me>;
  restore(learnerId: string): Promise<void>;
  deleteData(): Promise<void>;
  deleteAccount(): Promise<void>;
  /** Fires when the internet becomes reachable after being unreachable. */
  onReachable(listener: () => void): () => void;
}

// -------------------------------------------------------------- lifecycle

export interface LifecyclePort {
  onForeground(listener: () => void): () => void;
}

// ------------------------------------------------------------------ clock

export interface ClockPort {
  now(): Date;
  timeZone(): string;
}

// -------------------------------------------------------------- analytics

export interface AnalyticsPort {
  captureInstallLinked(learnerId: string): void;
  flushAnalytics(): Promise<void>;
  dropQueuedEvents(): void;
}

// ------------------------------------------------------------------ bundle

export interface Ports {
  storage: StoragePort;
  auth: AuthPort;
  network: NetworkPort;
  lifecycle: LifecyclePort;
  clock: ClockPort;
  analytics: AnalyticsPort;
  /** Optional measurement sink (001 SC-003 `verdict_ms`, 002 SC-001 `first_card_ms`). */
  log?: (name: string, value: number) => void;
}

/** The content bundle is an input, not a port: how it is loaded is the client's (ADR-0013). */
export type Content = Bundle;
