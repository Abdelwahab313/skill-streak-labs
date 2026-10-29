import './blank.css';

export type BlankState = 'empty' | 'filled' | 'right' | 'wrong';

/** What a typed card's blank shows in place: the learner's text as they type, then its verdict. */
export interface BlankFill {
  text: string;
  state: Exclude<BlankState, 'empty'>;
}

/** The marker a card uses for its blank (four or more underscores). */
export const BLANK_MARKER = /_{4,}/;

/** The in-place blank (014 FR-033). A mirror only: the real field is the labelled input. */
export function Blank({ marker, fill }: { marker: string; fill?: BlankFill }) {
  const text = fill?.text ?? '';
  const state: BlankState = text === '' && fill?.state === 'filled' ? 'empty' : (fill?.state ?? 'empty');
  return (
    <span className="blank" data-state={state} data-testid="blank" aria-hidden="true">
      {state === 'empty' ? marker : text}
    </span>
  );
}

/** Splits `text` on blank markers and puts a `Blank` in each gap. */
export function withBlanks(text: string, fill: BlankFill | undefined, key: string) {
  const parts = text.split(/(_{4,})/);
  if (parts.length === 1) return text;
  return parts.map((part, i) => (i % 2 === 1 ? <Blank key={`${key}-${i}`} marker={part} fill={fill} /> : part));
}
