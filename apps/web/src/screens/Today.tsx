import { useEffect } from 'react';
import { Navigate } from 'react-router';
import { pickDayScreen } from 'app';
import { useApp } from '../app/context';
import { Done, NothingDue } from './Done';
import { ContentLoading } from './ContentNotice';
import { Session } from './Session';

let firstCardLogged = false;

/** `/`: the day screen the shared `pickDayScreen` names (FR-002); the client only renders it. */
export function Today() {
  const { view, bundle, ports } = useApp();
  const session = view.today ? view.playable(view.today.session) : null;
  const day = pickDayScreen({ hasTracks: view.today !== null, session, doneDay: view.doneDay });

  // 002 SC-001 on the web: page start to the first card on screen, once per page load.
  useEffect(() => {
    if (day !== 'session' || firstCardLogged) return;
    firstCardLogged = true;
    ports.log?.('first_card_ms', Math.round(performance.now()));
  }, [day, ports]);

  if (day === 'onboarding') {
    // Tracks chosen but today not built yet: their bundles are still on the way.
    if (view.effectiveTracks().length > 0) return <ContentLoading />;
    return <Navigate to="/onboarding" replace />;
  }
  if (day === 'nothing_due') return <NothingDue timeZone={view.today!.timeZone} />;
  if (day === 'done') return <Done localDay={session!.localDay} timeZone={view.today!.timeZone} />;
  return (
    <Session
      key={session!.localDay}
      bundle={bundle}
      session={session!}
      onDone={() => {
        view.markDone(session!.localDay);
        view.sync();
      }}
    />
  );
}
