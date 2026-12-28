// Screen-picking decisions (spec FR-005, ADR-0012): pure functions from state to a screen name.
// Each client maps the name to its own navigation.
import type { Me, Session } from './ports';

export type DayScreen = 'onboarding' | 'session' | 'done' | 'nothing_due';

/** No effective track → onboarding; done today → done; empty playable session → nothing due; else session. */
export function pickDayScreen({ hasTracks, session, doneDay }: { hasTracks: boolean; session: Session | null; doneDay: string | null }): DayScreen {
  if (!hasTracks || session === null) return 'onboarding';
  if (session.doneAt !== null || doneDay === session.localDay) return 'done';
  if (session.cardIds.length === 0) return 'nothing_due';
  return 'session';
}

/** 003 FR-002: after a daily session done, a signed-out learner is asked at most once per local day. */
export function signInPromptDue({ signedIn, promptDay, day }: { signedIn: boolean; promptDay: string | null; day: string }): boolean {
  return !signedIn && promptDay !== day;
}

export type AfterSignIn = 'upload' | 'restore' | 'keep_which';

/** 003 plan.md "After sign-in": what to do with the phone's and the account's data. */
export function decideAfterSignIn(hasLocalData: boolean, me: Me, kvLearnerId: string | null): AfterSignIn {
  if (me.summary.days_done === 0 && me.summary.active_tracks.length === 0) return 'upload';
  if (kvLearnerId === me.learner_id) return 'upload';
  if (!hasLocalData) return 'restore';
  return 'keep_which';
}
