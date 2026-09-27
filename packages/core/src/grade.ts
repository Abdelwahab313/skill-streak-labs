import type { Card } from './bundle';

export type Verdict = 'pass' | 'fail';

// Same rule as scripts/build_content.py `normalize`: whitespace runs collapse to one space, ends trimmed.
const normalize = (s: string) => s.trim().replace(/\s+/g, ' ');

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
      return card.answer.accepted?.includes(normalize(response)) ? 'pass' : 'fail';
    case 'reveal':
      return response === 'pass' ? 'pass' : 'fail';
  }
}
