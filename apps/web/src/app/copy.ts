// The web's words (014 FR-010, FR-011): one copy map, docs/design/copy/en.json, read through t().
import { fill, type CopyKey } from 'app';
import en from '../../../../docs/design/copy/en.json';

export type EnKey = keyof typeof en;
const EN: Record<EnKey, string> = en;

export function t(key: EnKey, vars?: Record<string, string | number>): string {
  return fill(EN[key], vars);
}

/** A track's display name: its `trackName.<slug>` key, else the slug with spaces and a capital. */
export function trackName(slug: string): string {
  const key = `trackName.${slug}`;
  if (key in EN) return EN[key as EnKey];
  const words = slug.replace(/-/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function useT(): typeof t {
  return t;
}

/** A key a shared flow returns; every such key exists in en.json (checked below). */
export function asEnKey(key: CopyKey): EnKey {
  return key as EnKey;
}

// Fails tsc when a shared flow can return a key en.json lacks (plan.md "Copy on the web"). The skin
// keys and the typed diff glyphs are mobile-only: the web shows typed misses as an answer pair.
type Legacy = Exclude<CopyKey, EnKey | 'profile.skin' | 'profile.skinPlain' | 'profile.skinTerminal' | 'glyph.diffMinus' | 'glyph.diffPlus'>;
export const everyFlowKeyInEn: [Legacy] extends [never] ? true : false = true;
