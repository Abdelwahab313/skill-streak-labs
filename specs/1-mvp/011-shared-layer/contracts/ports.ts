// Ports of `packages/app` (spec FR-004). The package declares these; each client
// implements them. Mobile: `apps/mobile/src/{db,auth,sync,analytics}.ts` and two
// small adapters (`lifecycle.ts`, `clock.ts`). Every signature below is the one
// the mobile module has today unless a comment says "new".
//
// This file is a contract, not code: `packages/app/src/ports.ts` is written from
// it and `tsc` on the mobile app proves the modules satisfy it (`satisfies`).

import type { ActiveTrack, Bundle, Goal, Input, Verdict, XpRow } from 'core';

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
  /** XP counted so far; never goes down (016). */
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
  /** Undefined while the loaded bundle does not carry it; a right answer's XP is then held (016). */
  difficulty?: number;
}

export interface AnswerResult {
  reviewId: number;
  done: boolean;
}

/** The learner database. Mobile: `apps/mobile/src/db.ts` (expo-sqlite). Web (012): browser storage. */
export interface StoragePort {
  // 001 daily loop
  getActiveTracks(): ActiveTrack[];
  getCardStates(): Map<string, CardState>;
  getSession(localDay: string): Session | null;
  saveSession(localDay: string, cardIds: string[], timeZone: string): void;
  getReviews(localDay: string): Review[];
  answer(a: AnswerArgs): AnswerResult | null;
  overrule(reviewId: number, input: Input, now: Date, difficulty?: number): boolean;
  // 016 XP
  /** Every review's XP with its card's home track. */
  xpRows(): XpRow[];
  /** Right answers whose XP waits for their card's difficulty. */
  heldXp(): { id: number; cardId: string; track: string }[];
  settleXp(rows: { id: number; xp: number }[]): void;
  /** Track XP and the total as shown. */
  xpShown(practice?: number): { byTrack: Record<string, number>; total: number };
  // 002 goal picker
  completeOnboarding(picks: { track: string; goal: Goal }[], now: Date, timeZone: string): void;
  setGoal(track: string, goal: Goal, now: Date, timeZone: string): void;
  addTrack(track: string, goal: Goal, now: Date, timeZone: string): void;
  removeTrack(track: string, now: Date, timeZone: string): void;
  // 003 sync bookkeeping and the skin (kv)
  getKv(key: string): string | null;
  setKv(key: string, value: string): void;
  hasLocalData(): boolean;
  localSummary(): { daysDone: number; activeTracks: string[] };
  markAllUnsynced(): void;
  wipeLocal(): void;
  /** Count of rows not yet uploaded; `Account` shows it before sign-out (003 US4 AS1). */
  unsyncedCount(): number; // new: wraps `pendingBatch(Number.MAX_SAFE_INTEGER)` (Account.tsx:18-21)
}

// ------------------------------------------------------------------- auth

export type SignInMethod = 'apple' | 'google' | 'email';

/** Sign-in. Mobile: `apps/mobile/src/auth.ts` (supabase-js, SecureStore). */
export interface AuthPort {
  /** What this client offers, in display order; replaces `Platform.OS === 'ios'` in SignIn.tsx:65. new */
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

export interface Me {
  learner_id: string;
  summary: { days_done: number; active_tracks: string[] };
}

/** The API and connectivity. Mobile: `apps/mobile/src/sync.ts` plus `expo-network`. */
export interface NetworkPort {
  syncNow(): Promise<void>;
  getSyncStatus(): SyncStatus;
  noteTimeZone(zone: string, now: Date): void;
  putMe(): Promise<Me>;
  restore(learnerId: string): Promise<void>;
  deleteData(): Promise<void>;
  deleteAccount(): Promise<void>;
  /** Fires when the internet becomes reachable after being unreachable (App.tsx:114-118). new */
  onReachable(listener: () => void): () => void;
}

// -------------------------------------------------------------- lifecycle

/** Foreground events. Mobile: `AppState` (`apps/mobile/src/lifecycle.ts`, new). Web: `visibilitychange`. */
export interface LifecyclePort {
  onForeground(listener: () => void): () => void;
}

// ------------------------------------------------------------------ clock

/** Mobile: `Date` and `Intl.DateTimeFormat().resolvedOptions().timeZone` (App.tsx:54-56). Tests: a fake. */
export interface ClockPort {
  now(): Date;
  timeZone(): string;
}

// -------------------------------------------------------------- analytics

/** Mobile: `apps/mobile/src/analytics.ts` (posthog-react-native). `captureDayDone` stays inside sync. */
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
  /** Optional measurement sink (001 SC-003 `verdict_ms`, 002 SC-001 `first_card_ms`). Mobile passes `console.log`. */
  log?: (name: string, value: number) => void;
}

/** The content bundle is an input, not a port: how it is loaded is the client's (ADR-0013, 012). */
export type Content = Bundle;
