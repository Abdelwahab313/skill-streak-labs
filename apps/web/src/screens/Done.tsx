import { useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router';
import { formatElapsed, nextSessionAt, summary, useDoors, useStreak, workEmailDue, type Ports } from 'app';
import { computeStreak, dayXp } from 'core';
import { useT } from '../app/copy';
import { useApp } from '../app/context';
import { TRACK_MAP } from '../app/features';
import { Divided } from '../components/Divided';
import { DoorCard } from '../components/DoorCard';
import { Notice } from '../components/Notice';
import { Row, RowGroup } from '../components/Row';
import { StreakNumber } from '../components/StreakNumber';
import { WeekRow } from '../components/WeekCell';
import { coveredSinceLastDone, dayLabel, nextOpenLabel, weekIndex, weekdayName } from './streakView';
import './done.css';

function NextOpen({ timeZone }: { timeZone: string }) {
  const t = useT();
  return (
    <p data-testid="next-session" className="t-caption ink-2">
      {t('done.next', {
        time: nextOpenLabel(nextSessionAt(new Date(), timeZone), timeZone),
      })}
    </p>
  );
}

/** 014 FR-052: the work-email step is offered on the first Done day after sign-in, and only that day. */
function workEmailOffered(storage: Ports['storage'], signedIn: boolean, localDay: string): boolean {
  if (!signedIn || !workEmailDue(storage)) return false;
  const day = storage.getKv('work_email_offer_day');
  return !day || day === localDay;
}

function WorkEmailRow({ localDay }: { localDay: string }) {
  const { ports } = useApp();
  const navigate = useNavigate();
  const t = useT();
  useEffect(() => {
    if (!ports.storage.getKv('work_email_offer_day')) ports.storage.setKv('work_email_offer_day', localDay);
  }, [ports, localDay]);
  return (
    <RowGroup>
      <Row testid="done-work-email" title={t('work.title')} sub={t('work.reason')} chevron onClick={() => navigate('/work-email')} />
    </RowGroup>
  );
}

/**
 * The end of the day (014 FR-043–FR-046, FR-054; board § Done): the lead, the streak number, the week,
 * the session's result and when tomorrow's cards open. The seal plays only on the visit that finished
 * the day; reopening shows the same screen at rest, without the highlighter.
 */
export function Done({ localDay, timeZone }: { localDay: string; timeZone: string }) {
  const { ports, email } = useApp();
  const t = useT();
  const offerWork = useMemo(() => workEmailOffered(ports.storage, !!email, localDay), [ports, email, localDay]);
  const s = useMemo(() => summary(ports.storage.getReviews(localDay)), [ports, localDay]);
  // Not memoised: a held answer can settle between renders (016 AC-11).
  const xp = TRACK_MAP ? dayXp(ports.storage.getReviews(localDay)) : 0;
  const doors = useDoors({ ports, day: localDay });
  const { streak, tick, restarted, earned } = useStreak({
    ports,
    today: localDay,
  });
  const covered = useMemo(() => coveredSinceLastDone(ports.storage.dayRecords(), localDay, streak.days), [ports, localDay, streak.days]);
  const again = !tick;
  const first = streak.days === 1 && streak.longest === 1 && !restarted;
  const right = s.verdicts.filter((v) => v === 'pass').length;

  return (
    <main className="day-end" data-testid="done" aria-label={t('done.seal')}>
      <div className="done-lead">
        <p className="t-label ink-2">{dayLabel(localDay)}</p>
        <h1 className="t-title">{t(first ? 'done.first' : 'done.today')}</h1>
        {first && <p className="t-body ink-2">{t('done.firstSub')}</p>}
      </div>
      <div className="done-streak">
        <StreakNumber testid="streak-number" days={streak.days} highlight={!again} seal={tick} unit={restarted ? t('streak.restarted') : undefined} />
        {restarted && (
          <p data-testid="restarted" className="t-body ink-2">
            {t('streak.restartedSub', { days: streak.longest })}
          </p>
        )}
        {again && <Notice testid="again" text={t('done.again', { days: streak.days })} />}
        <WeekRow week={streak.week} sealAt={tick ? weekIndex(localDay) : undefined} />
        {earned && <Notice testid="freeze-earned" text={t('streak.earned')} sub={t('streak.earnRule')} />}
        {!earned && covered.length > 0 && <Notice testid="freeze-used" text={t('streak.used', { day: weekdayName(covered.at(-1)!) })} />}
      </div>
      <Divided className="done-result">
        <p data-testid="summary" className="t-code">
          {t('done.summary', {
            time: formatElapsed(s.elapsedSeconds),
            right,
            total: s.verdicts.length,
          })}
        </p>
        {xp > 0 && (
          <p data-testid="done-xp" className="t-code">
            {t('done.xp', { n: xp.toLocaleString('en') })}
          </p>
        )}
        <NextOpen timeZone={timeZone} />
      </Divided>
      {offerWork && <WorkEmailRow localDay={localDay} />}
      {doors.door && !restarted && <DoorCard flow={doors} />}
    </main>
  );
}

/** Nothing scheduled today (FR-045, FR-047): the day shows dotted and does not break the streak. */
export function NothingDue({ localDay, timeZone }: { localDay: string; timeZone: string }) {
  const { ports } = useApp();
  const t = useT();
  const week = useMemo(() => computeStreak(ports.storage.dayRecords(), localDay).week, [ports, localDay]);
  return (
    <main className="day-end" data-testid="nothing-due">
      <div className="done-lead">
        <p className="t-label ink-2">{dayLabel(localDay)}</p>
        <h1 className="t-title">{t('done.nothing')}</h1>
        <p className="t-body ink-2">{t('done.nothingSub')}</p>
      </div>
      <div className="done-streak">
        <WeekRow week={week} />
        <p className="t-caption ink-2">{t('done.nothingStreak')}</p>
      </div>
      <Divided className="done-result">
        <NextOpen timeZone={timeZone} />
      </Divided>
    </main>
  );
}
