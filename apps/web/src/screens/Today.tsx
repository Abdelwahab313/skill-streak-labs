import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { pickDayScreen, type Ports } from 'app';
import { useT } from '../app/copy';
import { useApp } from '../app/context';
import { promptSignIn } from '../app/signIn';
import { Done, NothingDue } from './Done';
import { ContentLoading } from './ContentNotice';
import { Session } from './Session';

let firstCardLogged = false;

/** FR-041: a return mid-session lands on the next card with the count answered before it. */
function Resumed({ ports, localDay, total }: { ports: Ports; localDay: string; total: number }) {
  const t = useT();
  const [done] = useState(() => new Set(ports.storage.getReviews(localDay).map((r) => r.cardId)).size);
  if (done === 0 || done >= total) return null;
  return (
    <p data-testid="resumed" className="t-label ink-2 resumed">
      {t('today.resumed', { done, total })}
    </p>
  );
}

/** `/`: the day screen the shared `pickDayScreen` names (FR-002); the client only renders it. */
export function Today() {
  const { view, bundle, ports } = useApp();
  const navigate = useNavigate();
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
  if (day === 'nothing_due') return <NothingDue localDay={session!.localDay} timeZone={view.today!.timeZone} />;
  if (day === 'done') return <Done localDay={session!.localDay} timeZone={view.today!.timeZone} />;
  return (
    <>
      <Resumed key={session!.localDay} ports={ports} localDay={session!.localDay} total={session!.cardIds.length} />
      <Session
        key={session!.localDay}
        bundle={bundle}
        session={session!}
        onDone={() => {
          const day = session!.localDay;
          view.markDone(day);
          view.sync();
          // Replaces the entry, so back does not re-enter a finished session.
          void promptSignIn(ports, day).then((due) => due && navigate('/sign-in?from=/', { replace: true }));
        }}
      />
    </>
  );
}
