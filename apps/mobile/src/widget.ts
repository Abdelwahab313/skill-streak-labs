// 008 FR-002: writes the widget record at each daily-session state change. The record is
// computed in `packages/app` (widgetRecord); this hook only decides when to write it.
import { useEffect, useRef } from 'react';
import { copyFor, labelFontFor, widgetRecord, type AppView, type Skin } from 'app';
import type { Session } from 'app';
import { localDay } from 'core';
import { setWidgetState } from '../modules/skillstreak-widget';
import { clock } from './clock';
import * as db from './db';

export function useWidgetSync({
  view,
  session,
  remaining,
  skin,
  streak,
}: {
  view: AppView;
  session: Session | null;
  /** Cards left, reported by Session after each answer; only a trigger, the count is read from the day's reviews. */
  remaining: number | null;
  skin: Skin;
  streak?: number | null;
}): void {
  const last = useRef<string | null>(null);
  const hasTracks = view.today !== null;
  const doneDay = view.doneDay;
  const current = useRef(session);
  current.current = session;
  // App passes a fresh playable copy every render; the effect keys on what the record reads.
  const sessionKey = session ? `${session.localDay}|${session.cardIds.join(',')}|${session.doneAt}` : null;

  useEffect(() => {
    const session = current.current;
    const now = clock.now();
    const timeZone = clock.timeZone();
    if (session && session.localDay !== localDay(now, timeZone)) return;
    const answeredIds = new Set(session ? db.getReviews(session.localDay).map((r) => r.cardId) : []);
    const record = widgetRecord({ hasTracks, session, answeredIds, doneDay, now, timeZone, streak }, copyFor(skin), labelFontFor(skin));
    const { written_at: _written, ...compared } = record;
    const key = JSON.stringify(compared);
    if (key === last.current) return;
    last.current = key;
    setWidgetState(JSON.stringify(record)).catch((e: unknown) => console.warn('widget write failed', e));
  }, [hasTracks, sessionKey, remaining, doneDay, skin, streak]);
}
