// FR-012 of 003: the phone and the account both hold progress; the learner keeps one. Nothing
// changes before a pick, and the client pauses sync while this is open.
import { useCallback, useState } from 'react';
import type { Me, Ports } from '../ports';

export type Kept = 'phone' | 'account';

export interface Side {
  daysDone: number;
  activeTracks: string[];
  /** Latest learner day with an answer, `YYYY-MM-DD`, or null (014 FR-051). */
  lastDay: string | null;
}

export interface KeepWhichFlow {
  phone: Side;
  account: Side;
  busy: boolean;
  error: 'keep.err' | null;
  choose(kept: Kept): Promise<void>;
}

export function useKeepWhich({ me, ports, onDone }: { me: Me; ports: Pick<Ports, 'storage' | 'network'>; onDone(kept: Kept): void }): KeepWhichFlow {
  const [phone] = useState(() => ports.storage.localSummary());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<'keep.err' | null>(null);

  const choose = useCallback(
    async (kept: Kept) => {
      if (busy) return;
      setBusy(true);
      setError(null);
      try {
        if (kept === 'phone') {
          await ports.network.deleteData();
          ports.storage.markAllUnsynced();
          ports.storage.setKv('learner_id', me.learner_id);
          ports.network.syncNow();
        } else {
          await ports.network.restore(me.learner_id);
        }
        onDone(kept);
      } catch {
        setError('keep.err');
      } finally {
        setBusy(false);
      }
    },
    [busy, ports, me.learner_id, onDone],
  );

  return {
    phone,
    account: { daysDone: me.summary.days_done, activeTracks: me.summary.active_tracks, lastDay: me.summary.last_day ?? null },
    busy,
    error,
    choose,
  };
}
