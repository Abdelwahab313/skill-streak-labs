// 011 FR-015: the mobile theme derives from docs/design/legacy/tokens.json and holds no design literal.
import { readFileSync } from 'node:fs';
import { tokens } from 'app';
import { colors, durations, fontFor, ring, typeStyle } from '../src/theme';

describe('theme', () => {
  it('holds no hex colour literal', () => {
    const source = readFileSync(`${__dirname}/../src/theme.ts`, 'utf8');
    expect(source).not.toMatch(/#[0-9A-Fa-f]{6}/);
  });

  it('is the tokens file', () => {
    expect(colors.accent).toBe(tokens.color.accent);
    expect(colors.canvas).toBe('#040506');
    expect(ring).toEqual({ borderWidth: 1, borderColor: tokens.color.hairline });
    expect(durations.payoff).toBe(1200);
  });

  it('maps type roles to loaded font families', () => {
    expect(typeStyle('button')).toEqual({ fontFamily: 'JetBrainsMono_600SemiBold', fontSize: 15, lineHeight: 20 });
    expect(typeStyle('button', 'sans').fontFamily).toBe('Inter_600SemiBold');
    expect(typeStyle('codeEntry')).toMatchObject({ letterSpacing: 6 });
    expect(fontFor('mono', 400)).toBe('JetBrainsMono_400Regular');
  });
});
