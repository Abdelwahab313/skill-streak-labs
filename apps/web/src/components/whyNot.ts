import type { Block, Card, Span } from 'core';

export interface WhyNotItem {
  letter: string;
  spans: Span[];
}

export interface WhyNotSplit {
  /** The item for the learner's wrong pick, shown first (014 FR-030). */
  mine: WhyNotItem | null;
  /** Every lettered item in letter order, the pick included; empty when whyNot is not one lettered list. */
  items: WhyNotItem[];
  /** whyNot as authored when it is not one lettered list. */
  rest: Block[];
}

const PREFIX = /^([A-H])\)\s*/;

function lettered(spans: Span[]): WhyNotItem | null {
  const first = spans[0];
  if (!first || !('t' in first)) return null;
  const m = PREFIX.exec(first.t);
  if (!m) return null;
  const head = first.t.slice(m[0].length);
  return { letter: m[1]!, spans: head ? [{ t: head }, ...spans.slice(1)] : spans.slice(1) };
}

/** Splits `card.whyNot` when it is one `ul` whose items all start `A)`…; otherwise all of it is `rest`. */
export function whyNotFor(card: Card, pick: string | null | undefined): WhyNotSplit {
  const blocks = card.whyNot ?? [];
  const only = blocks.length === 1 ? blocks[0] : undefined;
  const parsed = only && 'ul' in only ? only.ul.map(lettered) : [];
  if (parsed.length === 0 || parsed.some((i) => i === null)) return { mine: null, items: [], rest: blocks };
  const items = (parsed as WhyNotItem[]).slice().sort((a, b) => a.letter.localeCompare(b.letter));
  const mine = pick && pick !== card.answer.key ? (items.find((i) => i.letter === pick) ?? null) : null;
  return { mine, items, rest: [] };
}
