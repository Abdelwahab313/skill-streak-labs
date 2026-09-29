// Flow hooks and pure decisions exported by `packages/app` (spec FR-001, FR-003,
// FR-005). A contract, not code. Every hook takes the ports it needs, never the
// whole app; every reducer is exported so tests run it with no renderer.

import type { ActiveTrack, Bundle, Card, Goal, Verdict } from 'core';
import type { AnalyticsPort, AuthPort, ClockPort, LifecyclePort, Me, NetworkPort, Ports, Review, Session, StoragePort } from './ports';

// ---------------------------------------------------------------- session

export type Phase = 'selecting' | 'checked';

export type Response =
  | { input: 'options'; chosen: string | null }
  | { input: 'order'; placed: number[] }
  | { input: 'typed'; text: string }
  | { input: 'reveal'; revealed: boolean };

export interface SessionState {
  cardIds: string[];
  index: number;
  verdicts: Array<Verdict | null>;
  phase: Phase;
  response: Response;
  answered: { verdict: Verdict; response: string; reviewId: number | null } | null;
  shownAt: number;
}

export type SessionEvent =
  | { type: 'select'; letter: string }
  | { type: 'place'; index: number }
  | { type: 'undo' }
  | { type: 'type'; text: string }
  | { type: 'reveal' }
  | { type: 'checked'; verdict: Verdict; response: string; reviewId: number | null }
  | { type: 'overruled' }
  | { type: 'next'; now: number };

export function initSession(cardIds: string[], reviews: Review[], cards: Map<string, Card>, now: number): SessionState;
export function reduceSession(state: SessionState, event: SessionEvent, cards: Map<string, Card>): SessionState;
export function responseOf(state: SessionState, card: Card): string | null;
export function canCheck(state: SessionState, card: Card): boolean;
export function canOverrule(state: SessionState, card: Card): boolean;
/** Deterministic display order of an order card's steps (moved from OrderInput.tsx:37-45). */
export function shuffledOrder(cardId: string, count: number): number[];
/** FR-008. `'check'` and `'self_grade'` are handled by the hook; the rest are reducer events. */
export type KeyAction = SessionEvent | { type: 'check' } | { type: 'self_grade'; verdict: Verdict } | null;
export function keyToEvent(key: string, state: SessionState, card: Card): KeyAction;

export interface SessionFlow {
  state: SessionState;
  card: Card;
  canCheck: boolean;
  canOverrule: boolean;
  select(letter: string): void;
  place(index: number): void;
  undo(): void;
  type(text: string): void;
  reveal(): void;
  check(): void;
  selfGrade(verdict: Verdict): void;
  overrule(): void;
  next(): void;
  /** Runs `keyToEvent` and applies the result; for a client with a keyboard (012). */
  onKey(key: string): void;
}

export function useSessionFlow(args: {
  bundle: Bundle;
  session: { localDay: string; cardIds: string[] };
  ports: Pick<Ports, 'storage' | 'clock' | 'log'>;
  onDone(): void;
}): SessionFlow | null; // null once every card has a review (the hook has called onDone)

// ------------------------------------------------------------- onboarding

export const MAX_TRACKS: 3;

export interface OnboardingState {
  step: 'tracks' | 'goals';
  picked: string[];
  atCap: boolean;
  goals: Record<string, Goal>;
}

export type OnboardingEvent =
  | { type: 'toggle'; track: string }
  | { type: 'continue' }
  | { type: 'back' }
  | { type: 'setGoal'; track: string; goal: Goal };

export function reduceOnboarding(state: OnboardingState, event: OnboardingEvent): OnboardingState;
export function onboardingReady(state: OnboardingState): boolean;

export function useOnboarding(args: {
  tracks: string[];
  ports: Pick<Ports, 'storage' | 'clock'>;
  onConfirmed(): void;
}): {
  state: OnboardingState;
  ready: boolean;
  toggle(track: string): void;
  next(): void;
  back(): void;
  setGoal(track: string, goal: Goal): void;
  confirm(): void;
};

// ----------------------------------------------------------------- tracks

export function useTracks(args: { bundleTracks: string[]; ports: Pick<Ports, 'storage' | 'clock'> }): {
  active: ActiveTrack[];
  inactive: string[];
  adding: string | null;
  atCap: boolean;
  lastOne: boolean;
  changeGoal(track: string, goal: Goal): void;
  remove(track: string): void;
  add(track: string, goal: Goal): void;
  toggleAdding(track: string): void;
};

// ------------------------------------------------------------------- done

export interface Summary {
  elapsedSeconds: number;
  accuracyPct: number;
  verdicts: Verdict[];
}
export function summary(reviews: Review[]): Summary;
export function nextSessionAt(now: Date, timeZone: string): Date;
/** Fractions of `motion.payoff` (tokens.json): dots flash until `dotsEnd`, type-on from `typeStart`. */
export const payoffTimeline: { dotsEnd: number; typeStart: number; durationMs: number; perCharMs: number };

// --------------------------------------------------------------- app view

export interface Today {
  session: Session;
  timeZone: string;
}

export function useAppView(args: { bundle: Bundle; ports: Ports }): {
  today: Today | null;              // null: onboarding needed
  doneDay: string | null;
  updateRequired: boolean;
  /** The session with ids missing from the bundle removed (002 missing-card guard). */
  playable(session: Session): Session;
  effectiveTracks(): ActiveTrack[];
  reloadToday(): void;              // after onboarding, restore, keep-which
  clear(): void;                    // after deletion
  markDone(day: string): void;
  sync(): void;
};

// ------------------------------------------------------ screen decisions

export type DayScreen = 'onboarding' | 'session' | 'done' | 'nothing_due';
export function pickDayScreen(args: { hasTracks: boolean; session: Session | null; doneDay: string | null }): DayScreen;
export function signInPromptDue(args: { signedIn: boolean; promptDay: string | null; day: string }): boolean;
export type AfterSignIn = 'upload' | 'restore' | 'keep_which';
export function decideAfterSignIn(hasLocalData: boolean, me: Me, kvLearnerId: string | null): AfterSignIn;

// ---------------------------------------------------------------- sign-in

export interface SignInState {
  step: 'choose' | 'code';
  email: string;
  code: string;
  error: string | null; // a CopyKey, the client renders it through the copy map
  busy: boolean;
}

export function useSignIn(args: {
  ports: Pick<Ports, 'auth'>;
  onSignedIn(): Promise<void>;
}): {
  state: SignInState;
  methods: AuthPort['methods'];
  setEmail(v: string): void;
  setCode(v: string): void;
  social(method: 'apple' | 'google'): void;
  send(): void;
  verify(): void;
  otherEmail(): void;
};

/** After a provider sign-in (App.tsx:156-181): putMe, link, decide, act. Returns the view the client should show. */
export function useAfterSignIn(args: { ports: Ports; reloadToday(): void }): {
  run(): Promise<'done' | 'keep_which'>;
};

export function useKeepWhich(args: { me: Me; ports: Pick<Ports, 'storage' | 'network'>; onDone(kept: 'phone' | 'account'): void }): {
  phone: { daysDone: number; activeTracks: string[] };
  account: { daysDone: number; activeTracks: string[] };
  busy: boolean;
  error: string | null;
  choose(kept: 'phone' | 'account'): void;
};

export function useAccount(args: {
  ports: Pick<Ports, 'storage' | 'auth' | 'network' | 'analytics'>;
  onSignedOut(): void;
  onDeleted(): void;
}): {
  unsynced: number | null;
  confirmDelete: boolean;
  busy: boolean;
  error: string | null;
  signOut(): void;
  signOutAnyway(): void;
  askDelete(): void;
  cancelDelete(): void;
  deleteForGood(): void;
};

// ------------------------------------------------------------------- skin

export type Skin = 'terminal' | 'plain';
export const DEFAULT_SKIN: 'terminal';
export function readSkin(storage: Pick<StoragePort, 'getKv'>): Skin;
export function useSkin(storage: Pick<StoragePort, 'getKv' | 'setKv'>): { skin: Skin; setSkin(s: Skin): void };

export type CopyKey = string; // keyof typeof terminal.json in the package
export type CopyMap = Record<CopyKey, string>;
export function copyFor(skin: Skin): CopyMap;
export function fill(template: string, vars: Record<string, string | number>): string;
export function useCopy(): { skin: Skin; copy: CopyMap; labelFont: 'mono' | 'sans'; t(key: CopyKey, vars?: Record<string, string | number>): string };

// ------------------------------------------------------------------ tokens

export const tokens: typeof import('../../../../docs/design/tokens.json');
