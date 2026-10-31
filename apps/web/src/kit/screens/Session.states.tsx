// docs/design/states.md § Session, on the Appendix A cards.
import { Session } from '../../screens/Session';
import { Today } from '../../screens/Today';
import type { KitScreen, KitStep, KitTransition, ScreenState } from '../types';
import { CARD, APPENDIX, APPENDIX_IDS, learnerPorts, orderKeys, rightKey, sessionWith } from './fixtures';
import { KIT_DAY, KitApp } from './harness';

const id = (testid: string) => `[data-testid="${testid}"]`;
const click = (testid: string): KitStep => ({ click: id(testid) });

const wrongKey = (card: string) => ['A', 'B', 'C', 'D'].find((k) => k !== rightKey(card))!;
const pick = (key: string): KitStep[] => [click(`option-${key}`), click('check')];
const place = (letters: string[]) => letters.map((l) => click(`step-${l}`));
const orderRight = orderKeys(CARD.order);
const orderWrong = [...orderRight].reverse();

const VERDICT: KitTransition = { name: 'verdict', steps: pick(wrongKey(CARD.mcq)) };
const NOTICE: KitTransition = { name: 'notice', steps: [{ notice: true }] };

function state(label: string, card: string, steps: KitStep[] = [], transitions?: KitTransition[]): ScreenState {
  return {
    label,
    transitions,
    render: () => (
      <KitApp bundle={APPENDIX} steps={steps} screen={<Session bundle={APPENDIX} session={sessionWith(card)} onDone={() => {}} />} />
    ),
  };
}

/** Today with the first three Appendix A cards answered before the return (FR-041). */
function resumed(): ScreenState {
  return {
    label: 'resumed',
    render: () => {
      const ports = learnerPorts();
      ports.storage.saveSession(KIT_DAY, APPENDIX_IDS, 'Europe/Berlin');
      APPENDIX.cards.slice(0, 3).forEach((card, i) =>
        ports.storage.answer({
          cardId: card.id,
          track: card.track,
          localDay: KIT_DAY,
          verdict: i === 1 ? 'fail' : 'pass',
          selfGraded: false,
          msTaken: 9_000,
          now: new Date(ports.clock.now().getTime() - (3 - i) * 60_000),
          timeZone: 'Europe/Berlin',
          bundleVersion: APPENDIX.version,
        }),
      );
      return <KitApp bundle={APPENDIX} ports={ports} screen={<Today />} />;
    },
  };
}

const typedWrong = [{ fill: [id('typed'), 'role'] }, click('submit')] satisfies KitStep[];

export const screen: KitScreen = {
  name: 'Session',
  group: 'day',
  states: [
    resumed(),
    state('options · answering', CARD.mcq, [], [VERDICT, NOTICE]),
    state('options · checked right', CARD.mcq, pick(rightKey(CARD.mcq))),
    state('options · checked wrong', CARD.mcq, pick(wrongKey(CARD.mcq)), [{ name: 'explanation open', steps: [click('explain-toggle')] }]),
    state('options · explanation open', CARD.widest, [...pick(wrongKey(CARD.widest)), click('explain-toggle')]),
    state('code · wide', CARD.widest, [], [{ name: 'verdict', steps: pick(wrongKey(CARD.widest)) }]),
    state('code · opened wide', CARD.widest, [click('open-wide-button')]),
    state('typed · answering', CARD.clozeConfig, [{ fill: [id('typed'), 'sys'] }], [{ name: 'verdict', steps: [click('submit')] }]),
    state('typed · checked right', CARD.clozeConfig, [{ fill: [id('typed'), 'system'] }, click('submit')]),
    state('typed · checked wrong', CARD.clozeConfig, typedWrong, [{ name: 'overrule', steps: [click('overrule')] }]),
    state('typed · overruled', CARD.clozeConfig, [...typedWrong, click('overrule')]),
    state('reveal · before', CARD.predictReveal, [], [{ name: 'reveal', steps: [click('reveal')] }]),
    state('reveal · after', CARD.predictReveal, [click('reveal')], [{ name: 'verdict', steps: [click('pass')] }]),
    state('reveal · graded knew', CARD.predictReveal, [click('reveal'), click('pass')]),
    state("reveal · graded didn't", CARD.predictReveal, [click('reveal'), click('fail')]),
    state('order · nothing placed', CARD.order, [], [{ name: 'order placement', steps: place(orderRight.slice(0, 1)) }]),
    state('order · partly placed', CARD.order, place(orderRight.slice(0, 2)), [{ name: 'order placement', steps: place(orderRight.slice(2, 3)) }]),
    state('order · all placed', CARD.order, place(orderRight), [{ name: 'verdict', steps: [click('check')] }]),
    state('order · checked right', CARD.order, [...place(orderRight), click('check')]),
    state('order · checked wrong', CARD.order, [...place(orderWrong), click('check')]),
    state('report sheet', CARD.mcq, [...pick(wrongKey(CARD.mcq)), click('explain-toggle'), click('report')]),
  ],
};
