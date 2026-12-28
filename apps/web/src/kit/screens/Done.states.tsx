// docs/design/states.md § Done. The week is the one ending on KIT_DAY, a Sunday.
import { Done } from '../../screens/Done';
import type { KitScreen, KitStep, KitTransition, ScreenState } from '../types';
import { APPENDIX } from './fixtures';
import { KIT_DAY, KitApp, makePorts, type FakePorts } from './harness';

const click = (testid: string): KitStep => ({ click: `[data-testid="${testid}"]` });
const fill = (testid: string, text: string): KitStep => ({ fill: [`[data-testid="${testid}"]`, text] });
const day = (d: number) => `2026-09-${String(d).padStart(2, '0')}`;
const EMAIL = 'ada@example.com';

interface Setup {
  days: string[];
  doors?: boolean;
  ticked?: boolean;
  email?: string;
}

function ports({ days, doors = false, ticked = false, email }: Setup): FakePorts {
  const p = makePorts();
  for (const d of days) p.storage.sessions.set(d, { localDay: d, cardIds: ['x'], createdAt: 0, doneAt: 1, timeZone: 'Europe/Berlin' });
  // Today's result: 8 of 10 right over 6 minutes 40 seconds.
  const t0 = p.clock.now().getTime() - 400_000;
  APPENDIX.cards.forEach((card, i) =>
    p.storage.reviews.push({
      id: i + 1,
      cardId: card.id,
      localDay: KIT_DAY,
      answeredAt: t0 + (i + 1) * 40_000,
      verdict: i === 3 || i === 7 ? 'fail' : 'pass',
      overruled: false,
      selfGraded: false,
      msTaken: 40_000,
      cardBefore: null,
      xp: i === 3 || i === 7 ? 1 : 2 + (i % 3),
    }),
  );
  if (!doors) p.storage.setKv('doors_hidden', '1');
  if (ticked) p.storage.setKv('streak_ticked', KIT_DAY);
  if (email) {
    p.auth.token = 'tok';
    p.auth.email = email;
  }
  return p;
}

function state(label: string, setup: Setup, steps: KitStep[] = [], transitions?: KitTransition[]): ScreenState {
  return {
    label,
    transitions,
    render: () => (
      <KitApp bundle={APPENDIX} ports={ports(setup)} email={setup.email ?? null} steps={steps} screen={<Done localDay={KIT_DAY} timeZone="Europe/Berlin" />} />
    ),
  };
}

const three = [day(25), day(26), KIT_DAY];
const invite = [click('door-more')];

export const screen: KitScreen = {
  name: 'Done',
  group: 'day',
  states: [
    state('first day', { days: [KIT_DAY] }),
    state('streak extended', { days: three }, [], [{ name: 'notice', steps: [{ notice: true }] }]),
    state('already done', { days: three, ticked: true }),
    state('streak restarted', { days: [day(1), day(2), day(3), day(20), day(21), KIT_DAY] }),
    state('freeze earned', { days: [21, 22, 23, 24, 25, 26].map(day).concat(KIT_DAY) }),
    state('freeze used', { days: [day(25), KIT_DAY] }),
    state('door', { days: three, doors: true }, [], [{ name: 'door invite', steps: invite }]),
    state('door · invite empty', { days: three, doors: true }, invite),
    state('door · invite prefilled', { days: three, doors: true, email: EMAIL }, invite),
    state('door · invalid email', { days: three, doors: true }, [...invite, fill('door-email', 'ada@'), click('door-invite')]),
    state('door · sent', { days: three, doors: true }, [...invite, fill('door-email', EMAIL), click('door-invite')]),
  ],
};
