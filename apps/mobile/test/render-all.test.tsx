import { render } from '@testing-library/react-native';
import { Text, View } from 'react-native';
import { shuffledOrder } from 'app';
import type { Bundle, Card } from 'core';
import { Blocks } from '../src/components/Blocks';
import { OptionsInput } from '../src/components/OptionsInput';
import { OrderInput } from '../src/components/OrderInput';
import { Reveal } from '../src/components/Reveal';
import { RevealInput } from '../src/components/RevealInput';
import { TypedInput } from '../src/components/TypedInput';

// SC-002: every launch-format card renders, as the card view and as the fail-state Reveal.
// 4,417 x 2 renders in one file (about 7 s on the dev Mac, 2026-09-27); chunked by track so
// a failure names the track, with the per-test timeout raised for slower machines.
jest.setTimeout(30_000);

const bundle = require('../assets/content.json') as Bundle;
const EXPECTED_CARDS = 4417; // tasks.md T033 / spec.md SC-002

const noop = () => {};

// The same composition as Session.tsx's card view: title, stem, code, then the input in its
// selecting state (011: inputs are controlled by the flow).
function CardView({ card }: { card: Card }) {
  let input;
  switch (card.input) {
    case 'options':
      input = <OptionsInput card={card} chosen={null} checked={false} onSelect={noop} />;
      break;
    case 'order':
      input = <OrderInput card={card} order={shuffledOrder(card.id, card.steps?.length ?? 0)} placed={[]} checked={false} onPlace={noop} onUndo={noop} />;
      break;
    case 'typed':
      input = <TypedInput text="" checked={false} onType={noop} onSubmitEditing={noop} />;
      break;
    case 'reveal':
      input = <RevealInput card={card} revealed checked={false} onReveal={noop} onSelfGrade={noop} />;
      break;
  }
  return (
    <View>
      {card.title && <Text>{card.title}</Text>}
      <Blocks blocks={card.stem} />
      {card.code && <Blocks blocks={card.code} />}
      {input}
    </View>
  );
}

// A wrong response per input, so the fail-state Reveal draws its chosen/correct diff.
function wrongResponse(card: Card): string {
  switch (card.input) {
    case 'options': {
      const key = card.answer.key ?? '';
      return key === 'A' ? 'B' : 'A';
    }
    case 'order':
      return (card.answer.key ?? '').split(', ').reverse().join(', ');
    case 'typed':
      return 'x';
    case 'reveal':
      return 'fail';
  }
}

const byTrack = bundle.tracks.map((track) => [track, bundle.cards.filter((c) => c.track === track)] as const);
let rendered = 0;
let startedAt = 0;

beforeAll(() => {
  startedAt = Date.now();
});

afterAll(() => {
  // Wall time for the whole file; T033 asks for it to be reported.
  process.stdout.write(`render-all: ${rendered} cards in ${Date.now() - startedAt} ms\n`);
});

describe('every bundle card renders', () => {
  it('covers the whole bundle', () => {
    expect(byTrack.reduce((n, [, cards]) => n + cards.length, 0)).toBe(bundle.cards.length);
    expect(bundle.cards.length).toBe(EXPECTED_CARDS);
  });

  it.each(byTrack)('%s: card view and fail-state Reveal', async (_track, cards) => {
    const failures: string[] = [];
    for (const card of cards) {
      try {
        const view = await render(<CardView card={card} />);
        await view.unmount();
        const reveal = await render(<Reveal card={card} verdict="fail" response={wrongResponse(card)} canOverrule={card.input === 'typed'} onOverrule={noop} />);
        await reveal.unmount();
        rendered++;
      } catch (e) {
        failures.push(`${card.id}: ${e instanceof Error ? e.message.split('\n')[0] : String(e)}`);
      }
    }
    expect(failures).toEqual([]);
  });

  it('rendered every card', () => {
    expect(rendered).toBe(bundle.cards.length);
  });
});
