import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { Divided } from '../../src/components/Divided';

afterEach(cleanup);

it('draws the rule unless told not to, and keeps the screen class', () => {
  render(
    <>
      <Divided testid="a" className="done-result">x</Divided>
      <Divided testid="b" rule={false}>y</Divided>
      <Divided testid="c" phoneOnly>z</Divided>
    </>,
  );
  const a = screen.getByTestId('a');
  expect(a.className).toBe('divided done-result');
  expect(a.hasAttribute('data-rule')).toBe(true);
  expect(screen.getByTestId('b').hasAttribute('data-rule')).toBe(false);
  expect(screen.getByTestId('c').hasAttribute('data-phone-only')).toBe(true);
});
