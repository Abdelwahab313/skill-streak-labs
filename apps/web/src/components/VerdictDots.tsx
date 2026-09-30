import type { Verdict } from 'core';

export interface VerdictDotsProps {
  /** One entry per session card; `null` = not answered yet. */
  verdicts: Array<Verdict | null>;
  /** Index of the card on screen; it gets the text-coloured ring. */
  current: number;
}

// State changes are instant (motion.md rule 1): attribute swaps, no transition.
export function VerdictDots({ verdicts, current }: VerdictDotsProps) {
  return (
    <ol className="dots" aria-label="progress" data-testid="verdict-dots">
      {verdicts.map((verdict, i) => (
        <li key={i} data-testid={`dot-${i}`} data-state={verdict ?? 'pending'} aria-current={i === current ? 'step' : undefined} />
      ))}
    </ol>
  );
}
