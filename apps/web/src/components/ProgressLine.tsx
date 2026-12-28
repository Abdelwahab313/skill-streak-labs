import type { CSSProperties } from 'react';
import './progressLine.css';

export interface ProgressLineProps {
  met: number;
  covered: number;
}

/** Met cards out of the covered ones as a highlighter line. Always beside the same figure in words. */
export function ProgressLine({ met, covered }: ProgressLineProps) {
  return (
    <div className="progress-line" aria-hidden="true">
      {met > 0 && <div className="progress-line-fill" style={{ '--fill': `${Math.floor((met * 100) / covered)}%` } as CSSProperties} />}
    </div>
  );
}
