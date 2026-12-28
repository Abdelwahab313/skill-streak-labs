import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ProgressLine } from '../../src/components/ProgressLine';

afterEach(cleanup);

function draw(met: number, covered: number) {
  const line = render(<ProgressLine met={met} covered={covered} />).container.firstElementChild!;
  const fill = line.firstElementChild as HTMLElement | null;
  return { line, fill: fill && fill.style.getPropertyValue('--fill') };
}

describe('ProgressLine', () => {
  it('is hidden from readers: the words beside it say it', () => {
    expect(draw(3, 12).line.getAttribute('aria-hidden')).toBe('true');
  });

  it.each([
    ['nothing met: no mark', 0, 118, null],
    ['one met of many: a mark, though it rounds to 0', 1, 118, '0%'],
    ['a share rounds down to a whole percent', 23, 118, '19%'],
    ['all but one stays short of the end', 370, 371, '99%'],
    ['all met reaches the end', 371, 371, '100%'],
  ])('%s', (_name, met, covered, fill) => {
    expect(draw(met, covered).fill).toBe(fill);
  });
});
