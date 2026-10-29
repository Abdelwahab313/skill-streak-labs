// Skins as data (spec FR-012, FR-013): two copy maps with identical keys, a label font
// role per skin, and the hook every screen reads its words through. No flow imports
// this module (FR-014): the skin changes words, glyphs and fonts, never behaviour.
import { createContext, useContext } from 'react';
import terminal from '../../../../docs/design/legacy/copy/terminal.json';
import plain from '../../../../docs/design/legacy/copy/plain.json';
import { tokens } from '../tokens';

export type Skin = 'terminal' | 'plain';
export const DEFAULT_SKIN: Skin = 'terminal';
export const SKINS: readonly Skin[] = ['terminal', 'plain'];

export type CopyKey = keyof typeof terminal;
export type CopyMap = Record<CopyKey, string>;

// A key missing from plain.json is a type error here (US4 AS4).
const PLAIN: CopyMap = plain;

export const COPY: Record<Skin, CopyMap> = { terminal, plain: PLAIN };

export type LabelFont = 'mono' | 'sans';

export function isSkin(value: string | null | undefined): value is Skin {
  return value === 'terminal' || value === 'plain';
}

export function copyFor(skin: Skin): CopyMap {
  return COPY[skin];
}

export function labelFontFor(skin: Skin): LabelFont {
  return tokens.skins[skin].labelFont as LabelFont;
}

/** Replaces `{name}` placeholders; an unknown placeholder is left as is so a test can see it. */
export function fill(template: string, vars: Record<string, string | number> = {}): string {
  return template.replace(/\{(\w+)\}/g, (m, name: string) => (name in vars ? String(vars[name]) : m));
}

/** Provided once by the client's root from `useSkin`; every screen reads it through `useCopy`. */
export const SkinContext = createContext<Skin>(DEFAULT_SKIN);

export interface Copy {
  skin: Skin;
  copy: CopyMap;
  labelFont: LabelFont;
  t(key: CopyKey, vars?: Record<string, string | number>): string;
}

export function useCopy(): Copy {
  const skin = useContext(SkinContext);
  const copy = copyFor(skin);
  return {
    skin,
    copy,
    labelFont: labelFontFor(skin),
    t: (key, vars) => fill(copy[key], vars),
  };
}
