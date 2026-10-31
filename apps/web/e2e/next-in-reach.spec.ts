// 014 FR-031, SC-011: at 360×800, with the explanation collapsed, Next card is on screen and
// uncovered after the answer to every Appendix A card. The catalogue's first Session state holds the
// whole of Appendix A in the brief's order (src/kit/screens/fixtures.ts sessionWith), so one walk
// through it answers each card, wrong where the input allows, as the longest verdict to fit.
import { expect, test, type Page } from '@playwright/test';
import appendix from '../src/kit/screens/appendixA.json' with { type: 'json' };

const HEIGHT = 800;
const START = '/kit/screen/Session/options%20%C2%B7%20answering';

interface Card {
  id: string;
  answer: { key?: string };
}

test.use({ viewport: { width: 360, height: HEIGHT } });

async function answerWrong(page: Page, card: Card): Promise<void> {
  if (await page.getByTestId('option-A').count()) {
    const wrong = ['A', 'B', 'C', 'D'].find((k) => k !== card.answer.key)!;
    await page.getByTestId(`option-${wrong}`).click();
    await page.getByTestId('check').click();
  } else if (await page.getByTestId('typed').count()) {
    await page.getByTestId('typed').fill('zzz');
    await page.getByTestId('submit').click();
  } else if (await page.getByTestId('step-A').count()) {
    for (const l of card.answer.key!.split(/,\s*/).reverse()) await page.getByTestId(`step-${l}`).click();
    await page.getByTestId('check').click();
  } else {
    await page.getByTestId('reveal').click();
    await page.getByTestId('fail').click();
  }
  await expect(page.getByTestId('verdict-region')).toBeVisible();
}

/** Bottom edge of the primary action, and whether the point at its centre is the action itself. */
const reach = (page: Page) =>
  page.locator('[data-anchor="primary-action"]').evaluate((slot) => {
    const button = slot.querySelector('button')!;
    const r = button.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return { bottom: r.bottom, uncovered: hit !== null && button.contains(hit), label: button.textContent };
  });

test('Next card in reach at 360×800 after every Appendix A card, explanation collapsed', async ({ page }) => {
  const cards = appendix.cards as Card[];
  await page.goto(START);
  const rows: string[] = [];

  for (const [i, card] of cards.entries()) {
    await expect(page.getByTestId('card')).toBeVisible();
    await expect(page.getByTestId('progress').getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(i + 1));
    await answerWrong(page, card);
    await expect(page.getByTestId('explain-toggle')).toHaveAttribute('aria-expanded', 'false');

    const r = await reach(page);
    rows.push(`${card.id}: bottom ${r.bottom.toFixed(1)} uncovered ${r.uncovered}`);
    expect(r.bottom, `${card.id}: Next bottom`).toBeLessThanOrEqual(HEIGHT);
    expect(r.uncovered, `${card.id}: Next covered`).toBe(true);
    await page.getByTestId('next').click();
  }

  console.log(`next_in_reach ${cards.length} cards\n${rows.join('\n')}`);
});
