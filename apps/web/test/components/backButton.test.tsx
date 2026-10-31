import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { t } from '../../src/app/copy';
import { BackButton } from '../../src/components/BackButton';

afterEach(cleanup);

it('is a named button with the back glyph', () => {
  const onClick = vi.fn();
  render(<BackButton testid="back" onClick={onClick} />);
  const b = screen.getByRole('button', { name: t('action.back') });
  expect(b.textContent).toBe(t('glyph.back'));
  expect(b.dataset.testid).toBe('back');
  fireEvent.click(b);
  expect(onClick).toHaveBeenCalledTimes(1);
});
