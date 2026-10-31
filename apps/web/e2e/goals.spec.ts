// 014 FR-058, SC-014: a goal picks the new cards; every card starts at the goal's level or above and
// its intent admits the goal (core session.ts `eligible`). Runs on the local API's draft bundle.
import { expect, test, type Page } from '@playwright/test';
import { checkByKeys, onboard, store } from './helpers/app';
import { API, manifest } from './helpers/api';
import { at } from './helpers/clock';

type Goal = 'learn' | 'refresh' | 'polish';
type Card = { id: string; track: string; level: 'L1' | 'L2' | 'L3' | 'L4' | 'BR'; intent?: Goal[] };
type Session = { localDay: string; cardIds: string[]; doneAt: number | null } | null;

const RANK = { L1: 0, L2: 1, L3: 2, L4: 3, BR: 4 } as const;
const START: Record<Goal, Card['level']> = { learn: 'L1', refresh: 'L2', polish: 'L3' };

test.use({ timezoneId: 'Europe/Berlin', reducedMotion: 'reduce' });

let cards: Map<string, Card>;

test.beforeAll(async () => {
  const { bank_version } = await manifest();
  const res = await fetch(`${API}/v1/content/${bank_version}/tracks/go`);
  expect(res.ok, `go bundle ${res.status}`).toBe(true);
  const bundle = (await res.json()) as { cards: Card[] };
  cards = new Map(bundle.cards.map((c) => [c.id, c]));
});

/** Every id is a go card at or above the goal's start level whose intent admits the goal; returns the count. */
function expectFollows(ids: string[], goal: Goal, label: string): number {
  for (const id of ids) {
    const card = cards.get(id);
    expect(card, `${label}: ${id} is in the go bundle`).toBeDefined();
    expect(RANK[card!.level], `${label}: ${id} level ${card!.level} vs ${goal}`).toBeGreaterThanOrEqual(RANK[START[goal]]);
    if (card!.intent) expect(card!.intent, `${label}: ${id} intent`).toContain(goal);
  }
  return ids.length;
}

async function finishSession(page: Page): Promise<void> {
  const card = page.getByTestId('card');
  const done = page.getByTestId('done');
  for (let i = 0; i < 12; i++) {
    await expect(card.or(done)).toBeVisible();
    if (!(await card.isVisible())) break;
    await checkByKeys(page);
    await page.keyboard.press('Enter');
  }
  await expect(done).toBeVisible();
}

// 11:00 in Berlin on 2026-11-12: learner day 0 of each run.
const DAY0 = '2026-11-12';

for (const goal of ['learn', 'refresh', 'polish'] as const) {
  test(`day 0 on go with ${goal}: every card starts at ${START[goal]} or above and admits ${goal}`, async ({ page }) => {
    await at(page, `${DAY0}T10:00:00Z`);
    await onboard(page, { go: goal });
    const session = await store<Session>(page, 'getSession', DAY0);
    expect(session?.cardIds.length).toBeGreaterThan(0);
    const n = expectFollows(session!.cardIds, goal, `day 0 ${goal}`);
    console.log('goal_cases', goal, n);
    expect(n).toBeGreaterThanOrEqual(1);
  });
}

test('a goal changed on Tracks picks the next learner day’s new cards', async ({ page }) => {
  await at(page, `${DAY0}T10:00:00Z`);
  await onboard(page, { go: 'learn' });
  // Signed out, the sign-in prompt would open after Done; marking it shown keeps the run on Done.
  await store(page, 'setKv', 'signin_prompt_day', DAY0);
  await finishSession(page);

  await page.goto('/profile/tracks');
  await page.getByTestId('active-go').getByTestId('goal-polish').click();
  await expect.poll(() => store<{ track: string; goal: string }[]>(page, 'getActiveTracks')).toEqual([expect.objectContaining({ track: 'go', goal: 'polish' })]);
  const seen = new Set(Object.keys(await page.evaluate(() => Object.fromEntries((window as unknown as { __ss_debug: { getCardStates(): Map<string, unknown> } }).__ss_debug.getCardStates()))));

  // 04:30 in Berlin on 2026-11-13: past the 04:00 turn, so a new learner day.
  await page.clock.setSystemTime(new Date('2026-11-13T03:30:00Z'));
  await page.goto('/');
  await expect(page.getByTestId('card')).toBeVisible({ timeout: 30_000 });
  const next = await store<Session>(page, 'getSession', '2026-11-13');
  const fresh = next!.cardIds.filter((id) => !seen.has(id));
  const n = expectFollows(fresh, 'polish', 'day 1 after learn → polish');
  console.log('goal_cases', 'learn→polish', n);
  expect(n).toBeGreaterThanOrEqual(1);
});
