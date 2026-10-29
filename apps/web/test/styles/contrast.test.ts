// @vitest-environment node
// 014 FR-007, SC-002: WCAG 2.x contrast of every required token pair, both appearances, computed
// from docs/design/tokens.json; rgba colours are composited over canvas first.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

type Palette = Record<string, string>;
const tokens = JSON.parse(readFileSync(new URL('../../../../docs/design/tokens.json', import.meta.url), 'utf8')) as {
  color: Record<'dark' | 'light', Palette>;
};

const TEXT: [string, string][] = [
  ...['ink', 'ink-2', 'ink-3'].flatMap((fg) => ['canvas', 'surface', 'raised', 'sunken'].map((bg): [string, string] => [fg, bg])),
  ...['canvas', 'surface', 'sunken', 'pen-wash'].map((bg): [string, string] => ['pen', bg]),
  ['on-button', 'button'],
  ['on-highlighter', 'highlighter'],
  ['ink', 'highlighter-wash'],
  ['on-disabled', 'disabled'],
];
const EDGES: [string, string][] = [
  ['control-edge', 'surface'],
  ['hatch', 'canvas'],
  ['focus', 'surface'],
];

function rgb(value: string, over: number[]): number[] {
  if (value.startsWith('#')) return [1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16) / 255);
  const m = /^rgba\((\d+),\s?(\d+),\s?(\d+),\s?([\d.]+)\)$/.exec(value);
  if (!m) throw new Error(`not a colour: ${value}`);
  const a = Number(m[4]);
  return [m[1], m[2], m[3]].map((c, i) => (Number(c) / 255) * a + over[i]! * (1 - a));
}

function luminance([r, g, b]: number[]): number {
  const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r!) + 0.7152 * lin(g!) + 0.0722 * lin(b!);
}

function ratio(fg: number[], bg: number[]): number {
  const [hi, lo] = [luminance(fg), luminance(bg)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

function measure(appearance: 'dark' | 'light', pairs: [string, string][]) {
  const c = tokens.color[appearance];
  const canvas = rgb(c.canvas!, [0, 0, 0]);
  return pairs.map(([fg, bg]) => ({ pair: `${appearance} ${fg} on ${bg}`, ratio: ratio(rgb(c[fg]!, canvas), rgb(c[bg]!, canvas)) }));
}

describe('token contrast (014 FR-007)', () => {
  for (const appearance of ['dark', 'light'] as const) {
    it(`${appearance}: every text pair is at least 4.5:1`, () => {
      const failing = measure(appearance, TEXT).filter((m) => m.ratio < 4.5);
      expect(failing.map((m) => `${m.pair} ${m.ratio.toFixed(2)}`)).toEqual([]);
    });

    it(`${appearance}: every non-text edge is at least 3:1`, () => {
      const failing = measure(appearance, EDGES).filter((m) => m.ratio < 3);
      expect(failing.map((m) => `${m.pair} ${m.ratio.toFixed(2)}`)).toEqual([]);
    });
  }

  it('prints the table and the lowest text pair', () => {
    const text = [...measure('dark', TEXT), ...measure('light', TEXT)];
    const edges = [...measure('dark', EDGES), ...measure('light', EDGES)];
    expect(text).toHaveLength(2 * 20);
    expect(edges).toHaveLength(2 * 3);
    const lowest = text.reduce((a, b) => (b.ratio < a.ratio ? b : a));
    console.log(
      [...text, ...edges].map((m) => `| ${m.pair} | ${m.ratio.toFixed(2)} |`).join('\n') +
        `\nlowest text pair: ${lowest.pair} ${lowest.ratio.toFixed(2)}`,
    );
  });
});
