// The daily session flow (spec FR-001, FR-003, FR-007, FR-008; data-model.md "Session").
// A pure reducer over one day's card list, selectors, the keyboard mapping, and the hook
// that wires the reducer to the storage and clock ports. Grading is core's `grade`.
import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react';
import { grade, type Bundle, type Card, type Verdict } from 'core';
import type { Ports, Review } from '../ports';

export type Phase = 'selecting' | 'checked';

export type Response =
  | { input: 'options'; chosen: string | null }
  | { input: 'order'; placed: number[] }
  | { input: 'typed'; text: string }
  | { input: 'reveal'; revealed: boolean };

export interface Answered {
  verdict: Verdict;
  response: string;
  /** The review row id, or null when storage refused a duplicate. */
  reviewId: number | null;
  /** "Count mine as right" pressed and not undone; stored on Next or when the session closes (014 FR-032). */
  overruled?: boolean;
}

export interface SessionState {
  cardIds: string[];
  /** -1 once every card has a review. */
  index: number;
  verdicts: Array<Verdict | null>;
  phase: Phase;
  response: Response;
  answered: Answered | null;
  /** Epoch ms the current card appeared; `msTaken` is measured from it. */
  shownAt: number;
}

export type SessionEvent =
  | { type: 'select'; letter: string }
  | { type: 'place'; index: number }
  | { type: 'undo' }
  | { type: 'unplace'; index: number }
  | { type: 'type'; text: string }
  | { type: 'reveal' }
  | { type: 'checked'; verdict: Verdict; response: string; reviewId: number | null }
  | { type: 'overruled' }
  | { type: 'unoverruled' }
  | { type: 'next'; now: number };

/** What `onKey` produces: a reducer event, or one of the two hook-side actions (check, next). */
export type KeyAction = Exclude<SessionEvent, { type: 'next' }> | { type: 'check' } | { type: 'next' } | null;

const letter = (i: number) => String.fromCharCode(65 + i);
// Same rule as core `grade` and scripts/build_content.py `normalize`.
const normalize = (s: string) => s.trim().replace(/\s+/g, ' ');

function emptyResponse(card: Card | undefined): Response {
  switch (card?.input) {
    case 'order':
      return { input: 'order', placed: [] };
    case 'typed':
      return { input: 'typed', text: '' };
    case 'reveal':
      return { input: 'reveal', revealed: false };
    default:
      return { input: 'options', chosen: null };
  }
}

/** One verdict per session card from the day's reviews; `null` where the card has no review yet. */
function seedVerdicts(cardIds: string[], reviews: Review[]): Array<Verdict | null> {
  const byCard = new Map(reviews.map((r) => [r.cardId, r]));
  return cardIds.map((id) => {
    const r = byCard.get(id);
    return r ? (r.overruled ? 'pass' : r.verdict) : null;
  });
}

export function initSession(cardIds: string[], reviews: Review[], cards: Map<string, Card>, now: number): SessionState {
  const verdicts = seedVerdicts(cardIds, reviews);
  const index = verdicts.indexOf(null);
  return { cardIds, index, verdicts, phase: 'selecting', response: emptyResponse(cards.get(cardIds[index] ?? '')), answered: null, shownAt: now };
}

export function reduceSession(state: SessionState, event: SessionEvent, cards: Map<string, Card>): SessionState {
  const r = state.response;
  switch (event.type) {
    case 'select':
      if (state.phase !== 'selecting' || r.input !== 'options') return state;
      return { ...state, response: { input: 'options', chosen: event.letter } };
    case 'place':
      if (state.phase !== 'selecting' || r.input !== 'order' || r.placed.includes(event.index)) return state;
      return { ...state, response: { input: 'order', placed: [...r.placed, event.index] } };
    case 'undo':
      if (state.phase !== 'selecting' || r.input !== 'order' || r.placed.length === 0) return state;
      return { ...state, response: { input: 'order', placed: r.placed.slice(0, -1) } };
    case 'unplace':
      if (state.phase !== 'selecting' || r.input !== 'order' || !r.placed.includes(event.index)) return state;
      return { ...state, response: { input: 'order', placed: r.placed.filter((i) => i !== event.index) } };
    case 'type':
      if (state.phase !== 'selecting' || r.input !== 'typed') return state;
      return { ...state, response: { input: 'typed', text: event.text } };
    case 'reveal':
      if (state.phase !== 'selecting' || r.input !== 'reveal') return state;
      return { ...state, response: { input: 'reveal', revealed: true } };
    case 'checked': {
      if (state.phase !== 'selecting') return state;
      const verdicts = state.verdicts.map((v, i) => (i === state.index ? event.verdict : v));
      return { ...state, phase: 'checked', verdicts, answered: { verdict: event.verdict, response: event.response, reviewId: event.reviewId } };
    }
    case 'overruled': {
      if (state.phase !== 'checked' || !state.answered || state.answered.verdict !== 'fail') return state;
      const verdicts = state.verdicts.map((v, i) => (i === state.index ? 'pass' : v));
      return { ...state, verdicts, answered: { ...state.answered, verdict: 'pass', overruled: true } };
    }
    case 'unoverruled': {
      if (state.phase !== 'checked' || !state.answered?.overruled) return state;
      const verdicts = state.verdicts.map((v, i) => (i === state.index ? 'fail' : v));
      return { ...state, verdicts, answered: { ...state.answered, verdict: 'fail', overruled: false } };
    }
    case 'next': {
      if (state.phase !== 'checked') return state;
      const index = state.verdicts.indexOf(null);
      return { ...state, index, phase: 'selecting', response: emptyResponse(cards.get(state.cardIds[index] ?? '')), answered: null, shownAt: event.now };
    }
  }
}

/** The response in the form core `grade` takes, or null while it is incomplete. */
export function responseOf(state: SessionState, card: Card): string | null {
  const r = state.response;
  switch (r.input) {
    case 'options':
      return r.chosen;
    case 'order':
      return r.placed.length === (card.steps?.length ?? 0) && r.placed.length > 0 ? r.placed.map(letter).join(', ') : null;
    case 'typed': {
      const text = normalize(r.text);
      return text === '' ? null : text;
    }
    case 'reveal':
      return null;
  }
}

export function canCheck(state: SessionState, card: Card): boolean {
  return state.phase === 'selecting' && responseOf(state, card) !== null;
}

/** "Count mine as right" (001 FR-005): a typed fail with a stored review, not yet overruled. */
export function canOverrule(state: SessionState, card: Card): boolean {
  return state.phase === 'checked' && card.input === 'typed' && state.answered?.verdict === 'fail' && state.answered.reviewId !== null;
}

// FNV-1a over the card id, then mulberry32: the same id always gives the same shuffle,
// so a resumed session shows the steps where the learner left them (001 T017).
function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function seededRandom(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Original step indices in display order; deterministic for a given card id. */
export function shuffledOrder(cardId: string, count: number): number[] {
  const rand = seededRandom(hash(cardId));
  const order = Array.from({ length: count }, (_, i) => i);
  for (let i = count - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  return order;
}

/**
 * FR-008: digits select an option (1-4) or place the step shown at that position (1-6),
 * Enter checks when checkable (reveals an unrevealed reveal card) and moves on when checked,
 * Backspace undoes a placed step. Anything else is ignored. Binding keys is the client's.
 */
export function keyToEvent(key: string, state: SessionState, card: Card): KeyAction {
  const r = state.response;
  if (state.phase === 'checked') return key === 'Enter' ? { type: 'next' } : null;
  if (key === 'Enter') {
    if (r.input === 'reveal' && !r.revealed) return { type: 'reveal' };
    return canCheck(state, card) ? { type: 'check' } : null;
  }
  if (key === 'Backspace') return r.input === 'order' && r.placed.length > 0 ? { type: 'undo' } : null;
  if (/^[1-9]$/.test(key)) {
    const n = Number(key);
    if (r.input === 'options') return n <= (card.options?.length ?? 0) ? { type: 'select', letter: letter(n - 1) } : null;
    if (r.input === 'order') {
      const index = shuffledOrder(card.id, card.steps?.length ?? 0)[n - 1];
      return index !== undefined && !r.placed.includes(index) ? { type: 'place', index } : null;
    }
  }
  return null;
}

export interface SessionFlow {
  state: SessionState;
  card: Card;
  /** Display order of an order card's steps (original indices); `[]` otherwise. */
  order: number[];
  canCheck: boolean;
  canOverrule: boolean;
  select(letter: string): void;
  place(index: number): void;
  undo(): void;
  /** Returns one placed step to the pool (014 FR-035, tap a placed step). */
  unplace(index: number): void;
  type(text: string): void;
  reveal(): void;
  check(): void;
  selfGrade(verdict: Verdict): void;
  overrule(): void;
  /** Takes back a pending overrule until Next (014 FR-032). */
  undoOverrule(): void;
  next(): void;
  onKey(key: string): void;
}

export interface UseSessionFlowArgs {
  bundle: Bundle;
  session: { localDay: string; cardIds: string[] };
  ports: Pick<Ports, 'storage' | 'clock' | 'log'>;
  /** Called once, after the last card's next or on mount when every card already has a review. */
  onDone(): void;
}

/** Null once every card has a review (the hook has called `onDone`). */
export function useSessionFlow({ bundle, session, ports, onDone }: UseSessionFlowArgs): SessionFlow | null {
  const cards = useMemo(() => new Map(bundle.cards.map((c) => [c.id, c])), [bundle]);
  const [state, dispatch] = useReducer(
    (s: SessionState, e: SessionEvent) => reduceSession(s, e, cards),
    undefined,
    () => initSession(session.cardIds, ports.storage.getReviews(session.localDay), cards, ports.clock.now().getTime()),
  );

  const doneCalled = useRef(false);
  useEffect(() => {
    if (state.index >= 0 || doneCalled.current) return;
    doneCalled.current = true;
    onDone();
  }, [state.index, onDone]);

  // 001 SC-003: time from Check to the verdict being on screen, once per Check.
  const submittedAt = useRef(0);
  const loggedFor = useRef(0);
  useEffect(() => {
    if (!state.answered || loggedFor.current === submittedAt.current) return;
    loggedFor.current = submittedAt.current;
    ports.log?.('verdict_ms', Date.now() - submittedAt.current);
  }, [state.answered, ports]);

  const card = state.index >= 0 ? cards.get(state.cardIds[state.index]!) : undefined;

  const commit = useCallback(
    (response: string, selfGraded: boolean) => {
      if (!card || state.phase !== 'selecting') return;
      const now = ports.clock.now();
      submittedAt.current = Date.now();
      const verdict = grade(card, response);
      const result = ports.storage.answer({
        cardId: card.id,
        track: card.track,
        localDay: session.localDay,
        verdict,
        selfGraded,
        msTaken: Math.max(0, now.getTime() - state.shownAt),
        now,
        timeZone: ports.clock.timeZone(),
        bundleVersion: bundle.version,
        difficulty: card.difficulty,
      });
      dispatch({ type: 'checked', verdict, response, reviewId: result?.reviewId ?? null });
    },
    [card, state.phase, state.shownAt, ports, session.localDay, bundle.version],
  );

  const check = useCallback(() => {
    if (!card) return;
    const response = responseOf(state, card);
    if (state.phase !== 'selecting' || response === null) return;
    commit(response, false);
  }, [card, state, commit]);

  const selfGrade = useCallback(
    (verdict: Verdict) => {
      if (!card || state.response.input !== 'reveal' || !state.response.revealed) return;
      commit(verdict, true);
    },
    [card, state.response, commit],
  );

  // The overrule stays in the flow until Next, so Undo never has to reach storage or a synced row.
  const overrule = useCallback(() => {
    if (!card || !canOverrule(state, card)) return;
    dispatch({ type: 'overruled' });
  }, [card, state]);

  const pending = useRef<{ reviewId: number; input: Card['input']; difficulty?: number } | null>(null);
  pending.current =
    state.answered?.overruled && state.answered.reviewId !== null && card
      ? { reviewId: state.answered.reviewId, input: card.input, difficulty: card.difficulty }
      : null;
  const storePending = useCallback(() => {
    const p = pending.current;
    pending.current = null;
    if (p) ports.storage.overrule(p.reviewId, p.input, ports.clock.now(), p.difficulty);
  }, [ports]);
  useEffect(() => storePending, [storePending]);

  const next = useCallback(() => {
    storePending();
    dispatch({ type: 'next', now: ports.clock.now().getTime() });
  }, [ports, storePending]);

  const onKey = useCallback(
    (key: string) => {
      if (!card) return;
      const action = keyToEvent(key, state, card);
      if (!action) return;
      if (action.type === 'check') check();
      else if (action.type === 'next') next();
      else dispatch(action);
    },
    [card, state, check, next],
  );

  if (!card) return null;

  return {
    state,
    card,
    order: card.input === 'order' ? shuffledOrder(card.id, card.steps?.length ?? 0) : [],
    canCheck: canCheck(state, card),
    canOverrule: canOverrule(state, card),
    select: (l) => dispatch({ type: 'select', letter: l }),
    place: (i) => dispatch({ type: 'place', index: i }),
    undo: () => dispatch({ type: 'undo' }),
    unplace: (i) => dispatch({ type: 'unplace', index: i }),
    type: (text) => dispatch({ type: 'type', text }),
    reveal: () => dispatch({ type: 'reveal' }),
    check,
    selfGrade,
    overrule,
    undoOverrule: () => dispatch({ type: 'unoverruled' }),
    next,
    onKey,
  };
}
