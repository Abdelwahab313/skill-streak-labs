import { useT } from '../app/copy';
import './streakNumber.css';

export interface StreakNumberProps {
  days: number;
  /** The highlighter behind the number; off when the day was already done (FR-046). */
  highlight?: boolean;
  /** Plays the highlighter swipe of the Done seal (tokens.motion seal). */
  seal?: boolean;
  testid?: string;
}

/** The streak count in the display role with its unit, as on Done (014 FR-020). */
export function StreakNumber({ days, highlight = true, seal, testid }: StreakNumberProps) {
  const t = useT();
  return (
    <p className="streak-number" data-testid={testid}>
      <span
        className={seal && highlight ? 't-display streak-figure anim-seal' : 't-display streak-figure'}
        data-highlight={highlight || undefined}
      >
        {days}
      </span>
      <span className="t-body ink-2">{t(days === 1 ? 'done.dayInRow' : 'done.daysInRow')}</span>
    </p>
  );
}
