import type { Card } from './bundle';

export type Verdict = 'pass' | 'fail';

const collapse = (s: string) => s.trim().replace(/\s+/g, ' ');

// Whitespace runs collapse to one space and the ends are trimmed; then one pair of matching outer
// quotes or backticks is dropped (014 FR-032). Applied to the response and to each accepted value.
function normalize(s: string): string {
  const t = collapse(s);
  const q = t[0];
  return t.length >= 2 && (q === '"' || q === "'" || q === '`') && t.at(-1) === q ? collapse(t.slice(1, -1)) : t;
}

/**
 * `response` per input: options, the letter; order, the letter sequence as `"A, C, B, D"`;
 * typed, the text; reveal, the learner's own verdict.
 */
export function grade(card: Card, response: string): Verdict {
  switch (card.input) {
    case 'options':
    case 'order':
      return response === card.answer.key ? 'pass' : 'fail';
    case 'typed':
      return card.answer.accepted?.some((a) => normalize(a) === normalize(response)) ? 'pass' : 'fail';
    case 'reveal':
      return response === 'pass' ? 'pass' : 'fail';
  }
}
