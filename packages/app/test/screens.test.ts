import { describe, expect, it } from 'vitest';
import { decideAfterSignIn, pickDayScreen, signInPromptDue } from '../src/screens';
import type { Me, Session } from '../src/ports';

const session = (over: Partial<Session> = {}): Session => ({ localDay: '2026-09-27', cardIds: ['a', 'b'], createdAt: 1, doneAt: null, ...over });

describe('pickDayScreen (FR-005)', () => {
  it('follows App.tsx: onboarding, done, nothing due, session', () => {
    expect(pickDayScreen({ hasTracks: false, session: null, doneDay: null })).toBe('onboarding');
    expect(pickDayScreen({ hasTracks: false, session: session(), doneDay: null })).toBe('onboarding');
    expect(pickDayScreen({ hasTracks: true, session: session({ cardIds: [] }), doneDay: null })).toBe('nothing_due');
    expect(pickDayScreen({ hasTracks: true, session: session({ cardIds: [], doneAt: 5 }), doneDay: null })).toBe('done');
    expect(pickDayScreen({ hasTracks: true, session: session({ cardIds: [] }), doneDay: '2026-09-27' })).toBe('done');
    expect(pickDayScreen({ hasTracks: true, session: session({ doneAt: 5 }), doneDay: null })).toBe('done');
    expect(pickDayScreen({ hasTracks: true, session: session(), doneDay: '2026-09-27' })).toBe('done');
    expect(pickDayScreen({ hasTracks: true, session: session(), doneDay: '2026-09-26' })).toBe('session');
    expect(pickDayScreen({ hasTracks: true, session: session(), doneDay: null })).toBe('session');
  });
});

describe('signInPromptDue (003 FR-002)', () => {
  it('asks once per local day while signed out', () => {
    expect(signInPromptDue({ signedIn: true, promptDay: null, day: '2026-09-27' })).toBe(false);
    expect(signInPromptDue({ signedIn: false, promptDay: '2026-09-27', day: '2026-09-27' })).toBe(false);
    expect(signInPromptDue({ signedIn: false, promptDay: '2026-09-26', day: '2026-09-27' })).toBe(true);
    expect(signInPromptDue({ signedIn: false, promptDay: null, day: '2026-09-27' })).toBe(true);
  });
});

describe('decideAfterSignIn (003 FR-012 table)', () => {
  const empty: Me = { learner_id: 'L1', summary: { days_done: 0, active_tracks: [] } };
  const full: Me = { learner_id: 'L1', summary: { days_done: 3, active_tracks: ['go'] } };

  it('uploads into an empty account', () => {
    expect(decideAfterSignIn(true, empty, null)).toBe('upload');
    expect(decideAfterSignIn(false, empty, null)).toBe('upload');
  });
  it('uploads when the phone already belongs to this learner', () => {
    expect(decideAfterSignIn(true, full, 'L1')).toBe('upload');
  });
  it('restores onto a phone without data', () => {
    expect(decideAfterSignIn(false, full, null)).toBe('restore');
    expect(decideAfterSignIn(false, full, 'L2')).toBe('restore');
  });
  it('asks when both sides have data', () => {
    expect(decideAfterSignIn(true, full, null)).toBe('keep_which');
    expect(decideAfterSignIn(true, full, 'L2')).toBe('keep_which');
  });
});
