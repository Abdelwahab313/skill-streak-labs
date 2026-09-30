import { useCopy, type CopyKey } from 'app';
import type { Goal } from 'core';

// Copy from CONTEXT.md, Goal, through the skin's copy map.
const GOALS: { goal: Goal; label: CopyKey; meaning: CopyKey }[] = [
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

export function GoalChoice({ value, onChange, label }: GoalChoiceProps) {
  const { t } = useCopy();
  return (
    <div role="radiogroup" aria-label={label} className="goals">
      {GOALS.map(({ goal, label: key, meaning }) => (
        <button
          key={goal}
          type="button"
          role="radio"
          aria-checked={value === goal}
          data-testid={`goal-${goal}`}
          className="goal ring"
          onClick={() => onChange(goal)}
        >
          <span className="goal-name t-meta">{t(key)}</span>
          <span className="goal-meaning t-meaning">{t(meaning)}</span>
        </button>
      ))}
    </div>
  );
}
