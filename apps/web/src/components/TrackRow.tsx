import type { Goal } from 'core';
import { useT } from '../app/copy';
import { Button } from './Button';
import { GoalChoice } from './GoalChoice';
import './trackRow.css';

export interface TrackRowProps {
  /** The track's display name. */
  name: string;
  goal: Goal | null;
  onGoal: (goal: Goal) => void;
  /** Shows Remove; left out on onboarding. */
  onRemove?: () => void;
  /** The learner's only track: Remove is disabled and the reason sits under the card. */
  lastOne?: boolean;
  /** No goal yet while the screen waits for one: a stronger edge and "Pick one". */
  missing?: boolean;
  testid?: string;
  removeTestid?: string;
}

/** One active track with its goal choice (Tracks, onboarding step 2; 014 FR-020). */
export function TrackRow({ name, goal, onGoal, onRemove, lastOne, missing, testid, removeTestid }: TrackRowProps) {
  const t = useT();
  return (
    <div className="track-row-wrap">
      <section className="track-row" data-testid={testid} data-missing={missing || undefined}>
        <div className="track-row-head">
          <h2 className="t-row-title">{name}</h2>
          {missing && <span className="t-label ink-2">{t('onboarding.pickOne')}</span>}
          {onRemove && (
            <Button variant="quiet" label={t('action.remove')} disabled={lastOne} testid={removeTestid} onClick={onRemove} />
          )}
        </div>
        <GoalChoice label={name} value={goal} onChange={onGoal} />
      </section>
      {onRemove && lastOne && <p className="t-caption ink-2">{t('tracks.lastOne')}</p>}
    </div>
  );
}

export interface TrackPickProps {
  name: string;
  picked: boolean;
  /** The tap that hit the cap: a dashed edge and the `refuse` nudge. */
  refused?: boolean;
  onToggle: () => void;
  testid?: string;
}

/** One track on the onboarding pick list, a checkbox row. */
export function TrackPick({ name, picked, refused, onToggle, testid }: TrackPickProps) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={picked}
      data-testid={testid}
      data-refused={refused || undefined}
      className="track-pick"
      onClick={onToggle}
    >
      <span className="track-pick-box" aria-hidden="true">
        {picked && (
          <svg viewBox="0 0 16 16">
            <path d="M3.5 8.5l2.8 2.8L12.5 5" />
          </svg>
        )}
      </span>
      <span className="t-row-title">{name}</span>
    </button>
  );
}

/** The cap message above Continue or the add list (FR-042). */
export function CapMessage({ text, testid }: { text: string; testid?: string }) {
  return (
    <p role="status" data-testid={testid} className="cap-message t-caption">
      <svg className="cap-message-icon" viewBox="0 0 16 16" aria-hidden="true">
        <circle cx="8" cy="8" r="6.5" />
        <path d="M8 7.25v4M8 4.75v.5" />
      </svg>
      <span>{text}</span>
    </p>
  );
}
