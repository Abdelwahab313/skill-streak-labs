// The real cards of mockups/redesign-2026-10/BRIEF.md Appendix A, copied by id from the committed
// bundle (apps/mobile/assets/content.json, version in the file): one per format and input, plus the
// bank's widest code block (linux-L2-04-disk-io-tools-q08, the 199-column iostat output).
import type { Bundle } from 'core';
import appendix from './appendixA.json';
import { KIT_DAY, makePorts, type FakePorts } from './harness';

// The copy predates `difficulty`; 3 lets the Session states show the XP earned (016).
const copied = appendix as Bundle;
export const APPENDIX: Bundle = { ...copied, cards: copied.cards.map((c) => ({ ...c, difficulty: 3 })) };

export const CARD = {
  mcq: 'agentic-engineering-L1-01-prompt-structure-basics-q01',
  clozeConfig: 'agentic-engineering-L1-01-prompt-structure-basics-q03',
  whatBreaks: 'agentic-engineering-L1-01-prompt-structure-basics-q05',
  debugSnippet: 'agentic-engineering-L1-01-prompt-structure-basics-q06',
  order: 'agentic-engineering-L1-01-prompt-structure-basics-q10',
  predictReveal: 'agentic-engineering-L1-02-context-window-budget-q02',
  fillBlank: 'agentic-engineering-L1-03-tool-calling-basics-q03',
  predictOptions: 'agentic-engineering-L2-01-tool-schema-design-q02',
  commandRecall: 'aws-cloud-L1-02-global-infrastructure-q09',
  widest: 'linux-L2-04-disk-io-tools-q08',
} as const;

/** Every Appendix A card in the brief's order: the session a catalogued card sits in. */
export const APPENDIX_IDS = APPENDIX.cards.map((c) => c.id);

/** Today's session with `first` on screen and the rest of Appendix A after it. */
export const sessionWith = (first: string) => ({ localDay: KIT_DAY, cardIds: [first, ...APPENDIX_IDS.filter((id) => id !== first)] });

/** The right key of an options card. */
export function rightKey(id: string): string {
  const card = APPENDIX.cards.find((c) => c.id === id)!;
  return (card.answer as { key: string }).key;
}

/** The order card's right sequence of step letters ("B, D, A, C" → ['B', 'D', 'A', 'C']). */
export const orderKeys = (id: string) => rightKey(id).split(/,\s*/);

/** Ports whose learner has the Appendix A tracks active; `days` sessions are marked done. */
export function learnerPorts(days: string[] = []): FakePorts {
  const ports = makePorts();
  ports.storage.completeOnboarding(APPENDIX.tracks.map((track) => ({ track, goal: 'refresh' as const })));
  for (const d of days) ports.storage.sessions.set(d, { localDay: d, cardIds: ['x'], createdAt: 0, doneAt: 1, timeZone: 'UTC' });
  return ports;
}

/** The tracks the committed bundle lists, for screens that offer every track. */
export const BANK: Bundle = {
  ...APPENDIX,
  tracks: ['agentic-engineering', 'ai-fundamentals', 'algorithms', 'aws-cloud', 'data-intensive', 'go', 'kubernetes', 'linux', 'nestjs', 'postgres', 'rust', 'system-design'],
};
