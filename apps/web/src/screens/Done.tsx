import { useEffect, useMemo, useState } from 'react';
// eslint-disable-next-line no-restricted-imports -- payoffTimeline and tokens until T052 restyles Done
import { formatElapsed, nextSessionAt, payoffTimeline, summary, tokens, useDoors, useStreak, type StreakFlow } from 'app';
import { useT } from '../app/copy';
import type { Verdict } from 'core';
import { useApp } from '../app/context';
import { DoorCard } from '../components/DoorCard';

function nextSessionLabel(timeZone: string): string {
  const at = nextSessionAt(new Date(), timeZone);
  return new Intl.DateTimeFormat('en', { timeZone, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(at);
}

const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** 0 → 1 over the payoff, on animation frames; 1 at once under reduced motion (motion.md rule 3). */
function usePayoff(): number {
  const [animate] = useState(() => !reducedMotion());
  const [progress, setProgress] = useState(animate ? 0 : 1);
  useEffect(() => {
    if (!animate) return;
    const start = Date.now();
    let frame = 0;
    const step = () => {
      const p = Math.min(1, (Date.now() - start) / payoffTimeline.durationMs);
      setProgress(p);
      if (p < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [animate]);
  return progress;
}

// The pipeline seal: each dot lights in turn until `dotsEnd`, then the seal types on from `typeStart`.
function Seal({ verdicts, text }: { verdicts: Verdict[]; text: string }) {
  const progress = usePayoff();
  const typed = Math.round(Math.max(0, Math.min(1, (progress - payoffTimeline.typeStart) / (1 - payoffTimeline.typeStart))) * text.length);
  const step = verdicts.length > 0 ? payoffTimeline.dotsEnd / verdicts.length : 0;
  return (
    <div className="seal">
      <ol className="dots" aria-hidden="true">
        {verdicts.map((v, i) => (
          <li key={i} data-testid={`seal-dot-${i}`} data-state={v} data-lit={progress >= i * step || undefined} />
        ))}
      </ol>
      <h1 data-testid="seal" className="t-seal" aria-label={text}>
        {text.slice(0, typed)}
      </h1>
    </div>
  );
}

const TICK_DELAY_MS = 750;
const TICK_FLASH_MS = tokens.motion.transitionRange[1];

/** 004 FR-010 (spec FR-025): the streak under the summary; the number ticks once, only on the day it grew. */
function Uptime({ flow }: { flow: StreakFlow }) {
  const t = useT();
  const { streak, tick, restarted, earned } = flow;
  const [animate] = useState(() => tick && !reducedMotion());
  const [shown, setShown] = useState(animate ? streak.days - 1 : streak.days);
  const [flash, setFlash] = useState(false);
  useEffect(() => {
    if (!animate) return;
    const at = payoffTimeline.durationMs + TICK_DELAY_MS;
    const up = setTimeout(() => {
      setShown(streak.days);
      setFlash(true);
    }, at);
    const down = setTimeout(() => setFlash(false), at + TICK_FLASH_MS);
    return () => {
      clearTimeout(up);
      clearTimeout(down);
    };
  }, [animate, streak.days]);
  const rest = [restarted ? t('streak.restarted') : t('streak.longest', { days: streak.longest }), t('streak.freezes', { n: streak.freezes })];
  if (earned) rest.push(t('streak.earned'));
  return (
    <p data-testid="uptime" className="t-meta muted">
      <span data-testid="uptime-days" className={flash ? 'uptime-days flash' : 'uptime-days'}>
        {t('streak.uptime', { days: shown })}
      </span>
      {rest.map((part) => ` | ${part}`).join('')}
    </p>
  );
}

export function Done({ localDay, timeZone }: { localDay: string; timeZone: string }) {
  const { ports } = useApp();
  const t = useT();
  const s = useMemo(() => summary(ports.storage.getReviews(localDay)), [ports, localDay]);
  const doors = useDoors({ ports, day: localDay });
  const streak = useStreak({ ports, today: localDay });
  return (
    <main className="done" data-testid="done">
      <Seal verdicts={s.verdicts} text={t('done.seal')} />
      <p data-testid="summary" className="t-summary">
        {t('done.summary', { time: formatElapsed(s.elapsedSeconds), right: s.verdicts.filter((v) => v === 'pass').length, total: s.verdicts.length })}
      </p>
      <Uptime flow={streak} />
      <p className="t-meta muted">{t('done.today')}</p>
      <p data-testid="next-session" className="t-meta muted">
        {t('done.next', { time: nextSessionLabel(timeZone) })}
      </p>
      {doors.door && <DoorCard flow={doors} />}
    </main>
  );
}

export function NothingDue({ timeZone }: { timeZone: string }) {
  const t = useT();
  return (
    <main className="done" data-testid="nothing-due">
      <h1 className="t-summary">{t('done.nothing')}</h1>
      <p data-testid="next-session" className="t-meta muted">
        {t('done.next', { time: nextSessionLabel(timeZone) })}
      </p>
    </main>
  );
}
