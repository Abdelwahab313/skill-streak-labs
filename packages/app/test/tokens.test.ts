import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { tokens } from '../src/tokens';

// research.md section 6: every role the mobile screens use.
const ROLES = [
  'display', 'title', 'body', 'summary', 'verdict', 'row', 'button', 'action', 'meta', 'meaning',
  'small', 'label', 'code', 'inlineCode', 'caption', 'section', 'seal', 'glyph', 'codeEntry',
];

const HEX = /^#[0-9A-Fa-f]{6}$/;
const RGBA = /^rgba\(\d+,\d+,\d+,(0|1|0?\.\d+)\)$/;

/** WCAG 2 relative luminance of a 6-digit hex colour. */
function luminance(hex: string): number {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
}

export function contrast(a: string, b: string): number {
  const x = luminance(a);
  const y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

describe('tokens.json', () => {
  it('has the shape tokens.schema.json describes', () => {
    const schema = JSON.parse(readFileSync(new URL('../../../docs/design/legacy/tokens.schema.json', import.meta.url), 'utf8'));
    for (const key of schema.required as string[]) expect(tokens).toHaveProperty(key);
    for (const [name, value] of Object.entries(tokens.color)) {
      expect(HEX.test(value) || RGBA.test(value), `${name} = ${value}`).toBe(true);
    }
    for (const [name, role] of Object.entries(tokens.type)) {
      expect(['sans', 'mono'], name).toContain(role.font);
      expect([400, 600], name).toContain(role.weight);
      expect(role.line, name).toBeGreaterThanOrEqual(role.size);
    }
    expect(tokens.ring.width).toBe(1);
    expect(tokens.version).toBe(1);
  });

  it('defines every type role the screens use (research.md section 6)', () => {
    for (const role of ROLES) expect(tokens.type).toHaveProperty(role);
  });

  it('keeps every readable text colour at 4.5:1 or better on the canvas and the surface (SC-005)', () => {
    const { canvas, surface } = tokens.color;
    for (const name of tokens.contrast.readable) {
      const hex = tokens.color[name as keyof typeof tokens.color];
      expect(contrast(hex, canvas), `${name} on canvas`).toBeGreaterThanOrEqual(tokens.contrast.minReadable);
      expect(contrast(hex, surface), `${name} on surface`).toBeGreaterThanOrEqual(tokens.contrast.minReadable);
    }
  });

  it('lists textDim as unreadable and says what it is for', () => {
    expect(tokens.contrast.readable).not.toContain('textDim');
    expect(contrast(tokens.color.textDim, tokens.color.canvas)).toBeLessThan(4.5);
    expect(contrast(tokens.color.textDim, tokens.color.surface)).toBeLessThan(4.5);
    expect(tokens.contrast.textDimAllowedFor.length).toBeGreaterThan(0);
  });

  it('matches the ratios recorded in research.md section 5 to two decimals', () => {
    const { canvas, surface } = tokens.color;
    expect(contrast(tokens.color.textDim, canvas)).toBeCloseTo(3.28, 2);
    expect(contrast(tokens.color.textDim, surface)).toBeCloseTo(3.1, 2);
    expect(contrast(tokens.color.textMuted, canvas)).toBeCloseTo(6.28, 2);
    expect(contrast(tokens.color.textMuted, surface)).toBeCloseTo(5.94, 2);
    expect(contrast(tokens.color.text, canvas)).toBeCloseTo(16.51, 2);
    expect(contrast(tokens.color.accent, canvas)).toBeCloseTo(10.87, 2);
    expect(contrast(tokens.color.error, canvas)).toBeCloseTo(7.01, 2);
    expect(contrast(tokens.color.amber, canvas)).toBeCloseTo(10.06, 2);
  });

  it('carries the motion grammar as numbers', () => {
    expect(tokens.motion.instant).toBe(0);
    expect(tokens.motion.transition).toBeGreaterThanOrEqual(tokens.motion.transitionRange[0]!);
    expect(tokens.motion.transition).toBeLessThanOrEqual(tokens.motion.transitionRange[1]!);
    expect(tokens.motion.payoff).toBe(1200);
    expect(tokens.motion.navigation).toBe(0);
  });
});
