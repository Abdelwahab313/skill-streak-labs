// Sign out (local data kept) or delete the account (003 FR-006, US4; 005 FR-028 order).
import { useCallback, useState } from 'react';
import type { Ports } from '../ports';

export type AccountError = 'account.errSignOut' | 'account.errDelete';

export interface AccountFlow {
  /** Rows still not uploaded after the pre-sign-out sync; null until sign-out was tried. */
  unsynced: number | null;
  confirmDelete: boolean;
  busy: boolean;
  error: AccountError | null;
  signOut(): Promise<void>;
  signOutAnyway(): Promise<void>;
  askDelete(): void;
  cancelDelete(): void;
  deleteForGood(): Promise<void>;
}

export function useAccount({
  ports,
  onSignedOut,
  onDeleted,
}: {
  ports: Pick<Ports, 'storage' | 'auth' | 'network' | 'analytics'>;
  onSignedOut(): void;
  onDeleted(): void;
}): AccountFlow {
  const [unsynced, setUnsynced] = useState<number | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AccountError | null>(null);

  const run = useCallback(
    async (work: () => Promise<void>, failure: AccountError) => {
      if (busy) return;
      setBusy(true);
      setError(null);
      try {
        await work();
      } catch {
        setError(failure);
      } finally {
        setBusy(false);
      }
    },
    [busy],
  );

  // Try one last upload; if rows are still waiting, say how many before signing out.
  const signOut = useCallback(
    () =>
      run(async () => {
        await ports.network.syncNow();
        const left = ports.storage.unsyncedCount();
        if (left > 0) {
          setUnsynced(left);
          return;
        }
        await ports.auth.signOut();
        onSignedOut();
      }, 'account.errSignOut'),
    [run, ports, onSignedOut],
  );

  const signOutAnyway = useCallback(
    () =>
      run(async () => {
        await ports.auth.signOut();
        onSignedOut();
      }, 'account.errSignOut'),
    [run, ports, onSignedOut],
  );

  // 005 FR-028: send what is queued so the server-side deletion covers it, then drop the rest
  // once the deletion is confirmed. A failed deletion drops nothing.
  const deleteForGood = useCallback(
    () =>
      run(async () => {
        await ports.analytics.flushAnalytics().catch(() => {});
        await ports.network.deleteAccount();
        ports.analytics.dropQueuedEvents();
        await ports.auth.signOut().catch(() => {});
        ports.storage.wipeLocal();
        onDeleted();
      }, 'account.errDelete'),
    [run, ports, onDeleted],
  );

  return {
    unsynced,
    confirmDelete,
    busy,
    error,
    signOut,
    signOutAnyway,
    askDelete: () => setConfirmDelete(true),
    cancelDelete: () => setConfirmDelete(false),
    deleteForGood,
  };
}
