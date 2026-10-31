import type { ReactNode } from 'react';
import './actionBar.css';

export interface ActionBarProps {
  /** The quieter action above the primary one ("Count mine as right", Undo); its row is kept even when empty. */
  secondary?: ReactNode;
  /** Check, Submit or Next: always in the same place, so a label change never moves it (014 FR-031). */
  primary?: ReactNode;
  /** Sits in its parent instead of at the bottom of the viewport, for /kit only. */
  contained?: boolean;
}

/** The card's action slot, pinned to the bottom of the viewport inside the card column. */
export function ActionBar({ secondary, primary, contained }: ActionBarProps) {
  return (
    <div className="action-bar" data-contained={contained || undefined}>
      <div className="action-bar-inner">
        <div className="action-bar-secondary">{secondary}</div>
        <div className="action-bar-primary" data-anchor="primary-action">
          {primary}
        </div>
      </div>
    </div>
  );
}
