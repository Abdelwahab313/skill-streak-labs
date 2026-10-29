import { useT } from '../app/copy';
import './progressSegments.css';

export interface ProgressSegmentsProps {
  /** The card on screen, from 1. */
  current: number;
  total: number;
  testid?: string;
}

/** The session's place: one segment per card, answered ones in ink, the current one half-tone. */
export function ProgressSegments({ current, total, testid }: ProgressSegmentsProps) {
  const t = useT();
  const label = t('card.progress', { n: current, total });
  return (
    <div className="progress" data-testid={testid}>
      <div className="progress-track" role="progressbar" aria-valuemin={1} aria-valuemax={total} aria-valuenow={current} aria-valuetext={label}>
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className="progress-segment" data-state={i + 1 < current ? 'done' : i + 1 === current ? 'current' : undefined} />
        ))}
      </div>
      <span className="progress-count t-label" aria-hidden="true">
        {label}
      </span>
    </div>
  );
}
