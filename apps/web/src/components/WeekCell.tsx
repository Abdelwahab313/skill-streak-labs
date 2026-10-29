import type { WeekCell as Cell } from 'core';
import { useT } from '../app/copy';
import './weekCell.css';

// Monday-first, like core's week row; narrow weekday names from fixed Mondays-to-Sundays in UTC.
const WEEKDAYS = Array.from({ length: 7 }, (_, i) =>
  new Intl.DateTimeFormat('en', { weekday: 'narrow', timeZone: 'UTC' }).format(Date.UTC(2024, 0, 1 + i)),
);

export interface WeekCellProps {
  cell: Cell;
  /** Plays the Done seal on this cell: the fill scales in, then the tick draws (tokens.motion seal, tick). */
  seal?: boolean;
  testid?: string;
}

/** One day of the week row, in one of the seven sheet states (014 FR-020, FR-044, FR-045). */
export function WeekCell({ cell, seal, testid }: WeekCellProps) {
  const t = useT();
  return (
    <span
      role="img"
      aria-label={t(`streak.cell.${cell}`)}
      data-testid={testid}
      data-cell={cell}
      className={seal ? 'week-cell anim-seal' : 'week-cell'}
    >
      {cell === 'done' && (
        <svg className={seal ? 'week-mark anim-tick' : 'week-mark'} viewBox="0 0 20 20" aria-hidden="true">
          <path d="M5 10.5l3.2 3.2L15 7" pathLength={1} />
        </svg>
      )}
      {cell === 'missed' && (
        <svg className="week-mark" viewBox="0 0 20 20" aria-hidden="true">
          <path d="M5 12l10-3" />
        </svg>
      )}
      {cell === 'empty' && (
        <svg className="week-mark" viewBox="0 0 20 20" aria-hidden="true">
          <circle cx="10" cy="10" r="1.5" />
        </svg>
      )}
    </span>
  );
}

export interface WeekRowProps {
  week: Cell[];
  /** Index of the cell to seal (today's, on the Done that finished the day). */
  sealAt?: number;
  testid?: string;
}

/** This week, Monday first, with the weekday initial over each cell. */
export function WeekRow({ week, sealAt, testid = 'week-row' }: WeekRowProps) {
  const t = useT();
  return (
    <ol data-testid={testid} className="week-row" aria-label={t('streak.week')}>
      {week.map((cell, i) => (
        <li key={i} className="week-day">
          <span className="t-label ink-2" aria-hidden="true">
            {WEEKDAYS[i]}
          </span>
          <WeekCell cell={cell} seal={sealAt === i} testid={`week-${i}`} />
        </li>
      ))}
    </ol>
  );
}
