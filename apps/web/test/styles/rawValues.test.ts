// @vitest-environment node
// 014 FR-025, SC-001: no raw design value outside tokens.css. The same function runs inside
// `pnpm --filter web lint` (scripts/check-raw-values.mjs).
import { describe, expect, it } from 'vitest';
// @ts-expect-error -- plain ESM script without types
import { checkSource } from '../../scripts/check-raw-values.mjs';

type Finding = { line: number; rule: string; match: string };
const check = (text: string, file: string): Finding[] => checkSource(text, file, { breakpoints: [900] });
const rules = (text: string, file: string) => check(text, file).map((f) => f.rule);

describe('raw-value check: findings', () => {
  it.each([
    ['hex colour in CSS', '.a { color: #333; }', 'x.css', 'colour'],
    ['rgba() in CSS', '.a { background: rgba(0, 0, 0, 0.5); }', 'x.css', 'colour'],
    ['hsl() in CSS', '.a { color: hsl(10 20% 30%); }', 'x.css', 'colour'],
    ['named colour in CSS', '.a { border-color: red; }', 'x.css', 'colour'],
    ['px length in CSS', '.a { padding: 18px; }', 'x.css', 'length'],
    ['rem length in CSS', '.a { margin: 1.5rem; }', 'x.css', 'length'],
    ['em length in CSS', '.a { gap: 2em; }', 'x.css', 'length'],
    ['duration in CSS', '.a { transition: opacity 300ms var(--ease-out); }', 'x.css', 'duration'],
    ['seconds in CSS', '.a { animation-duration: 1s; }', 'x.css', 'duration'],
    ['easing keyword in CSS', '.a { transition: opacity var(--motion-select) ease-in; }', 'x.css', 'easing'],
    ['cubic-bezier in CSS', '.a { transition-timing-function: cubic-bezier(0.1, 0.2, 0.3, 0.4); }', 'x.css', 'easing'],
    ['media query off the breakpoint', '@media (min-width: 720px) { .a { color: var(--color-ink); } }', 'x.css', 'length'],
    ['hex in TSX', "export const a = '#333';", 'x.tsx', 'colour'],
    ['px in a TSX string', "export const b = 'padding: 18px';", 'x.tsx', 'length'],
    ['duration in a TSX string', "export const c = '300ms';", 'x.tsx', 'duration'],
    ['easing keyword string in TSX', "export const d = 'ease-in';", 'x.tsx', 'easing'],
    ['style object with a plain key', 'export const E = () => <div style={{ padding: 4 }} />;', 'x.tsx', 'style'],
    ['setTimeout with a number literal', 'setTimeout(() => go(), 750);', 'x.ts', 'duration'],
  ])('%s', (_name, text, file, rule) => {
    expect(rules(text, file)).toEqual([rule]);
  });

  it('reports file lines', () => {
    expect(check('.a {\n  color: var(--color-ink);\n  padding: 18px;\n}', 'x.css')).toEqual([{ line: 3, rule: 'length', match: '18px' }]);
  });
});

// FR-022: a screen's CSS holds layout only; colour, type, radius and shadow belong to components.
describe('raw-value check: screen CSS is layout only', () => {
  it.each([
    ['a colour', '.a { color: var(--color-ink); }'],
    ['a background', '.a { background: var(--color-surface); }'],
    ['a radius', '.a { border-radius: var(--radius-card); }'],
    ['a shadow', '.a { box-shadow: inset 0 0 0 1px var(--color-ink); }'],
    ['a hairline border', '.a { border-top: 1px solid var(--color-hairline); }'],
    ['a type value', '.a { font-weight: 600; }'],
  ])('%s in src/screens fails', (_name, text) => {
    expect(rules(text, 'src/screens/x.css')).toEqual(['screen-visual']);
  });

  it('layout and resets in src/screens pass', () => {
    const layout = '.a { display: flex; gap: var(--space-2); padding: var(--space-4); border-top: none; text-decoration: none; }';
    expect(check(layout, 'src/screens/x.css')).toEqual([]);
  });

  it('the same colour in a component passes', () => {
    expect(check('.a { color: var(--color-ink); border-radius: var(--radius-card); }', 'src/components/x.css')).toEqual([]);
  });
});

describe('raw-value check: allowed', () => {
  it.each([
    ['zero', '.a { margin: 0; padding: 0px; }', 'x.css'],
    ['a 1px hairline', '.a { border: 1px solid var(--color-hairline); }', 'x.css'],
    ['transparent and currentColor', '.a { background: transparent; fill: currentColor; }', 'x.css'],
    ['the layout breakpoint in a media query', '@media (min-width: 900px) { .a { gap: var(--space-4); } }', 'x.css'],
    ['tokens through var()', '.a { padding: var(--space-4) var(--gutter-phone); transition: opacity var(--motion-select) var(--ease-out); }', 'x.css'],
    ['unitless numbers', '.a { line-height: var(--type-body-line); opacity: 0.5; transform: scale(0.98); z-index: 2; }', 'x.css'],
    ['a style object of custom properties only', "export const E = () => <div style={{ '--x': 3, '--progress': `${p}` }} />;", 'x.tsx'],
    ['setTimeout(0)', 'setTimeout(() => go(), 0);', 'x.ts'],
    ['raw values inside comments', '/* padding: 18px; color: #333 */\n.a { color: var(--color-ink); }', 'x.css'],
    ['words that hold easing names', "export const s = 'linear-layout'; export const t = 'appearance';", 'x.tsx'],
  ])('%s', (_name, text, file) => {
    expect(check(text, file)).toEqual([]);
  });
});
