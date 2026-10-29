import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { t } from '../../src/app/copy';
import { GoalChoice } from '../../src/components/GoalChoice';

afterEach(cleanup);

describe('GoalChoice', () => {
  it('is a labelled radiogroup of goal-<g> radios with nothing preselected', () => {
    const onChange = vi.fn();
    render(<GoalChoice value={null} onChange={onChange} label="go" />);
    const group = screen.getByRole('radiogroup');
    expect(group.getAttribute('aria-label')).toBe('go');
    const radios = ['learn', 'refresh', 'polish'].map((g) => screen.getByTestId(`goal-${g}`));
    expect(radios.every((r) => r.tagName === 'BUTTON' && r.getAttribute('role') === 'radio' && r.getAttribute('aria-checked') === 'false')).toBe(true);
    expect(radios[0]!.textContent).toBe(`${t('goal.learn')}${t('goal.learnMeaning')}`);
    fireEvent.click(radios[1]!);
    expect(onChange).toHaveBeenCalledWith('refresh');
  });

  it('marks the value checked', () => {
    render(<GoalChoice value="polish" onChange={() => {}} label="go" />);
    expect(screen.getByTestId('goal-polish').getAttribute('aria-checked')).toBe('true');
    expect(screen.getByTestId('goal-learn').getAttribute('aria-checked')).toBe('false');
  });
});
