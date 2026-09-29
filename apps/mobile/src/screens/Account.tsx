import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { dropQueuedEvents, flushAnalytics } from '../analytics';
import { signOut } from '../auth';
import { pendingBatch, wipeLocal } from '../db';
import { deleteAccount, syncNow } from '../sync';
import { colors, fonts, ring } from '../theme';

export interface AccountProps {
  email: string;
  onBack: () => void;
  /** Signed out; everything on the phone stays (FR-006). */
  onSignedOut: () => void;
  /** Account and local data gone; the app starts over at onboarding. */
  onDeleted: () => void;
}

function unsyncedCount(): number {
  const b = pendingBatch(Number.MAX_SAFE_INTEGER);
  return b.reviews.length + b.sessions.length + b.track_events.length;
}

/** FR-006, US4: sign out (local data kept) or delete the account (two steps). */
export function Account({ email, onBack, onSignedOut, onDeleted }: AccountProps) {
  const [unsynced, setUnsynced] = useState<number | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (work: () => Promise<void>, failure: string) => {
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
  };

  // Try one last upload; if rows are still waiting, say how many before signing out.
  const startSignOut = () =>
    run(async () => {
      await syncNow();
      const left = unsyncedCount();
      if (left > 0) {
        setUnsynced(left);
        return;
      }
      await signOut();
      onSignedOut();
    }, 'could not sign out, try again');

  const signOutAnyway = () =>
    run(async () => {
      await signOut();
      onSignedOut();
    }, 'could not sign out, try again');

  // 005 FR-028: send what is queued so the server-side deletion covers it, then drop the rest once
  // the deletion is confirmed. A failed deletion drops nothing.
  const deleteForGood = () =>
    run(async () => {
      await flushAnalytics().catch(() => {});
      await deleteAccount();
      dropQueuedEvents();
      await signOut().catch(() => {});
      wipeLocal();
      onDeleted();
    }, 'the account was not deleted, nothing on this phone changed, try again');

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Pressable testID="account-back" accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} hitSlop={8} style={styles.close}>
          <Text style={styles.closeText}>‹</Text>
        </Pressable>
        <Text style={styles.heading}>account</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.sub}>signed in as</Text>
        <Text testID="account-email" style={styles.email}>
          {email}
        </Text>
      </View>

      <View style={styles.actions}>
        {unsynced === null ? (
          <Pressable testID="sign-out" accessibilityRole="button" onPress={startSignOut} style={styles.button}>
            <Text style={styles.buttonText}>sign out</Text>
          </Pressable>
        ) : (
          <View style={styles.warn}>
            <Text testID="unsynced" style={styles.warnText}>
              {unsynced} {unsynced === 1 ? 'change is' : 'changes are'} not backed up yet. they stay on this phone and upload when you sign in again.
            </Text>
            <Pressable testID="sign-out-anyway" accessibilityRole="button" onPress={signOutAnyway} style={styles.button}>
              <Text style={styles.buttonText}>sign out anyway</Text>
            </Pressable>
          </View>
        )}

        {!confirmDelete ? (
          <Pressable testID="delete-account" accessibilityRole="button" onPress={() => setConfirmDelete(true)} style={styles.link}>
            <Text style={styles.danger}>delete account</Text>
          </Pressable>
        ) : (
          <View style={styles.warn}>
            <Text style={styles.warnText}>
              this deletes your account and all its progress on the server and on this phone. it cannot be undone.
            </Text>
            <Pressable testID="delete-account-confirm" accessibilityRole="button" onPress={deleteForGood} style={[styles.button, styles.dangerButton]}>
              <Text style={[styles.buttonText, styles.danger]}>delete everything</Text>
            </Pressable>
            <Pressable testID="delete-account-cancel" accessibilityRole="button" onPress={() => setConfirmDelete(false)} style={styles.link}>
              <Text style={styles.linkText}>keep my account</Text>
            </Pressable>
          </View>
        )}

        {error && (
          <Text testID="account-error" style={styles.error}>
            {error}
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  header: { paddingTop: 56, paddingHorizontal: 20, paddingBottom: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  close: { ...ring, width: 36, height: 36, borderRadius: 4, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  closeText: { fontFamily: fonts.sans, fontSize: 20, lineHeight: 24, color: colors.textMuted },
  heading: { fontFamily: fonts.sansSemiBold, fontSize: 17, lineHeight: 24, color: colors.text },
  card: { ...ring, marginHorizontal: 20, borderRadius: 8, backgroundColor: colors.surface, padding: 16, gap: 2 },
  sub: { fontFamily: fonts.sans, fontSize: 12, lineHeight: 16, color: colors.textMuted },
  email: { fontFamily: fonts.mono, fontSize: 15, lineHeight: 22, color: colors.text },
  actions: { paddingHorizontal: 20, paddingTop: 20, gap: 14 },
  button: { ...ring, paddingVertical: 14, borderRadius: 6, alignItems: 'center', backgroundColor: colors.surface },
  buttonText: { fontFamily: fonts.mono, fontSize: 15, lineHeight: 20, color: colors.text },
  warn: { gap: 10 },
  warnText: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, color: colors.textMuted },
  link: { alignSelf: 'flex-start', paddingVertical: 6 },
  linkText: { fontFamily: fonts.mono, fontSize: 14, lineHeight: 20, color: colors.textMuted },
  danger: { fontFamily: fonts.mono, fontSize: 14, lineHeight: 20, color: colors.error },
  dangerButton: { borderColor: colors.error, backgroundColor: colors.canvas },
  error: { fontFamily: fonts.mono, fontSize: 13, lineHeight: 18, color: colors.error },
});
