// App view state (spec FR-001; data-model.md "App view"): today's session built or loaded on
// mount and on a foreground day or zone change, the onboarding gate, sync triggers, the
// update-required notice. Which screen shows is `pickDayScreen` (screens.ts); the client owns
// navigation.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { buildSession, localDay, type ActiveTrack, type Bundle } from 'core';
import type { Ports, Session } from '../ports';

export interface Today {
  session: Session;
  /** The zone the session was decided in; re-read on every foreground. */
  timeZone: string;
}

export interface AppView {
  today: Today | null;
  doneDay: string | null;
  updateRequired: boolean;
  /** The session with ids missing from the bundle removed (002 missing-card guard); the row is kept. */
  playable(session: Session): Session;
  /** Active tracks still in the bundle; a retired track's row stays but is ignored. */
  effectiveTracks(): ActiveTrack[];
  /** After onboarding, restore or keep-which. */
  reloadToday(): void;
  /** After account deletion: back to the onboarding gate. */
  clear(): void;
  markDone(day: string): void;
  /** Starts a sync without awaiting it; a no-op while paused (003 FR-012 keep-which). */
  sync(): void;
  pauseSync(paused: boolean): void;
}

export function useAppView({ bundle, ports }: { bundle: Bundle; ports: Ports }): AppView {
  const bundleIds = useMemo(() => new Set(bundle.cards.map((c) => c.id)), [bundle]);

  const playable = useCallback((session: Session): Session => ({ ...session, cardIds: session.cardIds.filter((id) => bundleIds.has(id)) }), [bundleIds]);
  const effectiveTracks = useCallback(() => ports.storage.getActiveTracks().filter((t) => bundle.tracks.includes(t.track)), [ports, bundle]);

  const loadDay = useCallback(
    (day: string, timeZone: string): Session | null => {
      const tracks = effectiveTracks();
      // No active track's cards are here: the day waits for them instead of reading as nothing due.
      const waiting = tracks.length > 0 && !tracks.some((t) => bundle.cards.some((c) => c.track === t.track));
      const existing = ports.storage.getSession(day);
      if (existing) return waiting && existing.doneAt === null && existing.cardIds.length > 0 ? null : existing;
      if (waiting) return null;
      ports.storage.saveSession(day, buildSession(bundle, tracks, ports.storage.getCardStates(), day, timeZone), timeZone);
      return ports.storage.getSession(day)!;
    },
    [ports, bundle, effectiveTracks],
  );

  const loadToday = useCallback((): Today | null => {
    const timeZone = ports.clock.timeZone();
    const session = loadDay(localDay(ports.clock.now(), timeZone), timeZone);
    return session && { session, timeZone };
  }, [ports, loadDay]);

  const [today, setToday] = useState<Today | null>(() => (effectiveTracks().length === 0 ? null : loadToday()));
  const [doneDay, setDoneDay] = useState<string | null>(null);
  const [updateRequired, setUpdateRequired] = useState(false);
  const todayRef = useRef(today);
  todayRef.current = today;
  const paused = useRef(false);

  const sync = useCallback(() => {
    if (paused.current) return;
    ports.network.syncNow().then(() => setUpdateRequired(ports.network.getSyncStatus() === 'update_required'));
  }, [ports]);

  // App open: record the zone (003 FR-013), sync, and sync again whenever the internet comes back.
  useEffect(() => {
    ports.network.noteTimeZone(ports.clock.timeZone(), ports.clock.now());
    sync();
    return ports.network.onReachable(sync);
  }, [ports, sync]);

  // 001 US4 AS2: on foreground, if local midnight or a zone change moved the calendar day, switch
  // to that day's session. The previous day's row is left as it is.
  useEffect(
    () =>
      ports.lifecycle.onForeground(() => {
        const zone = ports.clock.timeZone();
        ports.network.noteTimeZone(zone, ports.clock.now());
        sync();
        const t = todayRef.current;
        if (t === null) return;
        const day = localDay(ports.clock.now(), zone);
        if (day === t.session.localDay && zone === t.timeZone) return;
        const session = day === t.session.localDay ? t.session : loadDay(day, zone);
        setToday(session && { session, timeZone: zone });
      }),
    [ports, sync, loadDay],
  );

  const reloadToday = useCallback(() => {
    setDoneDay(null);
    setToday(effectiveTracks().length === 0 ? null : loadToday());
  }, [effectiveTracks, loadToday]);

  return {
    today,
    doneDay,
    updateRequired,
    playable,
    effectiveTracks,
    reloadToday,
    clear: () => {
      setDoneDay(null);
      setToday(null);
    },
    markDone: (day) => setDoneDay(day),
    sync,
    pauseSync: (p) => {
      paused.current = p;
    },
  };
}
