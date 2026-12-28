// Held XP after a content load (016 AC-45): a right answer given before its card's difficulty
// was known is counted here, once. The rules are core's.
import { settleXp, type Bundle } from 'core';
import type { StoragePort } from '../ports';

export interface SettleHeldArgs {
  storage: Pick<StoragePort, 'heldXp' | 'xpRows' | 'settleXp'>;
  /** The manifest's track slugs; null when no manifest came. */
  listed: string[] | null;
  /** Review ids held when this content was asked for; a later one may be to a card newer than the bundle. */
  known: Set<number>;
  bundleOf(slug: string): Bundle | null;
}

export function settleHeld({ storage, listed, known, bundleOf }: SettleHeldArgs): void {
  const held = storage.heldXp().filter((h) => known.has(h.id));
  if (listed === null || held.length === 0) return;
  const current = new Map(storage.xpRows().map((r) => [r.id, r.xp]));

  const settled = [...new Set(held.map((h) => h.track))].flatMap((track) => {
    const published = listed.includes(track);
    const bundle = published ? bundleOf(track) : null;
    // A merged bundle may lack a track whose fetch is pending: its cards are late, not retired.
    if (published && !bundle?.lessons?.some((l) => l.track === track)) return [];
    const difficulties = new Map(bundle?.cards.map((c) => [c.id, c.difficulty]));
    return held
      .filter((h) => h.track === track)
      .flatMap(({ id, cardId }) => {
        const xp = settleXp(current.get(id)!, difficulties.get(cardId), !difficulties.has(cardId));
        return xp === null ? [] : [{ id, xp }];
      });
  });
  if (settled.length > 0) storage.settleXp(settled);
}
