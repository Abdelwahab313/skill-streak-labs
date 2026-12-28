// One `Bundle` for packages/app from the cached track bundles (spec FR-011): `tracks` is every
// track in the manifest, `cards` and `lessons` the active tracks' in slug order, `version` = `bank_version`
// (spec Decision 8).
import type { Bundle } from 'core';

export type WebBundle = Bundle & { bank_version: string };

export function merge(version: string, tracks: string[], parts: Bundle[]): WebBundle {
  return { version, bank_version: version, tracks, cards: parts.flatMap((p) => p.cards), lessons: parts.flatMap((p) => p.lessons ?? []) };
}
