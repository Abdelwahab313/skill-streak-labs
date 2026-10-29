import { useT, type EnKey } from '../app/copy';
import type { Goal } from 'core';
import './goalChoice.css';

// Copy from CONTEXT.md, Goal.
const GOALS: { goal: Goal; label: EnKey; meaning: EnKey }[] = [
  { goal: 'learn', label: 'goal.learn', meaning: 'goal.learnMeaning' },
  { goal: 'refresh', label: 'goal.refresh', meaning: 'goal.refreshMeaning' },
  { goal: 'polish', label: 'goal.polish', meaning: 'goal.polishMeaning' },
];

export interface GoalChoiceProps {
  /** `null` until the learner picks; nothing is preselected (002 FR-003). */
  value: Goal | null;
  onChange: (goal: Goal) => void;
  /** Names the group for assistive tech (one group per track). */
  label: string;
}

/** Learn, Refresh, Polish as one segmented radio group, each with its meaning. */
export function GoalChoice({ value, onChange, label }: GoalChoiceProps) {
  const t = useT();
  return (
    <div role="radiogroup" aria-label={label} className="goal-choice">
      {GOALS.map(({ goal, label: key, meaning }) => (
        <button
          key={goal}
          type="button"
          role="radio"
          aria-checked={value === goal}
          data-testid={`goal-${goal}`}
          className="goal-option"
          onClick={() => onChange(goal)}
        >
          <span className="t-button">{t(key)}</span>
          <span className="t-caption goal-meaning">{t(meaning)}</span>
        </button>
      ))}
    </div>
  );
}
