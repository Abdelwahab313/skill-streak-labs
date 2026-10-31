import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { Card } from 'core';
import { t, trackName } from '../../src/app/copy';
import { CardMeta } from '../../src/components/CardMeta';

afterEach(cleanup);

const card: Card = { id: 'm', track: 'data-intensive', level: 'L2', lesson: 1, q: 1, format: 'predict-output', input: 'typed', stem: [], why: [], answer: { accepted: ['x'] } };

describe('CardMeta', () => {
  it('names the track, then the format and new or review as one unbreakable group', () => {
    render(<CardMeta card={card} isNew />);
    const meta = screen.getByTestId('card-meta');
    const [track, kind] = [...meta.children];
    expect(track!.textContent).toBe(trackName('data-intensive'));
    // At 360 the line may break after the track, never between the format and `New` (measured in the kit).
    expect(kind!.className).toBe('card-meta-kind');
    expect([...kind!.children].map((e) => e.textContent)).toEqual([t('format.predictOutput'), t('card.new')]);
  });

  it('a seen card reads Review', () => {
    render(<CardMeta card={card} isNew={false} />);
    expect(screen.getByTestId('card-meta').lastElementChild!.lastElementChild!.textContent).toBe(t('card.review'));
  });
});
