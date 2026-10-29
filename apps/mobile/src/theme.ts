// The mobile theme is docs/design/legacy/tokens.json through the app package (011 FR-015). Only the
// Expo font file names are literal here: they name files under assets/fonts, not design values.
import { tokens, type LabelFont } from 'app';

export const colors = tokens.color;
export const type = tokens.type;
export const space = tokens.space;
export const radius = tokens.radius;
export const durations = tokens.motion;

export const ring = {
  borderWidth: tokens.ring.width,
  borderColor: tokens.color.hairline,
} as const;

export const fonts = {
  sans: 'Inter_400Regular',
  sansSemiBold: 'Inter_600SemiBold',
  mono: 'JetBrainsMono_400Regular',
  monoSemiBold: 'JetBrainsMono_600SemiBold',
} as const;

/** The loaded font family for a font role and weight. */
export function fontFor(font: LabelFont, weight: 400 | 600): string {
  if (font === 'mono') return weight === 600 ? fonts.monoSemiBold : fonts.mono;
  return weight === 600 ? fonts.sansSemiBold : fonts.sans;
}

type Role = keyof typeof tokens.type;

/** `fontFamily`, `fontSize`, `lineHeight` (and letter spacing) for a type role; `font` overrides the role's family (skin label font). */
export function typeStyle(role: Role, font?: LabelFont) {
  const t = tokens.type[role];
  const base = { fontFamily: fontFor(font ?? (t.font as LabelFont), t.weight as 400 | 600), fontSize: t.size, lineHeight: t.line };
  return 'letterSpacing' in t ? { ...base, letterSpacing: t.letterSpacing } : base;
}
