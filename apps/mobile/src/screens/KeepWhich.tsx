import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { localSummary, markAllUnsynced, setKv } from '../db';
import { deleteData, restore, syncNow, type Me } from '../sync';
import { colors, fonts, ring } from '../theme';

export type Kept = 'phone' | 'account';

export interface KeepWhichProps {
  /** `PUT /v1/me` for the account just signed in to. */
  me: Me;
  /** Called once the chosen side is in place. */
  onDone: (kept: Kept) => void;
}

interface Side {
  daysDone: number;
  activeTracks: string[];
}

function Summary({ side }: { side: Side }) {
  return (
    <>
      <Text style={styles.days}>
        {side.daysDone} {side.daysDone === 1 ? 'day' : 'days'} done
      </Text>
      <Text style={styles.tracks}>{side.activeTracks.length > 0 ? side.activeTracks.join(', ') : 'no tracks'}</Text>
    </>
  );
}

/** FR-012: the phone and the account both hold progress; the learner keeps one. Nothing changes before a pick. */
export function KeepWhich({ me, onDone }: KeepWhichProps) {
  const [phone] = useState(localSummary);
  const account: Side = { daysDone: me.summary.days_done, activeTracks: me.summary.active_tracks };
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const choose = async (kept: Kept) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      if (kept === 'phone') {
        await deleteData();
        markAllUnsynced();
        setKv('learner_id', me.learner_id);
        syncNow();
      } else {
        await restore(me.learner_id);
      }
      onDone(kept);
    } catch {
      setError('the server did not answer, nothing was changed, try again');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.heading}>which progress do you keep?</Text>
        <Text style={styles.sub}>this phone and your account both have progress. the one you don't pick is replaced.</Text>
      </View>
      <View style={styles.body}>
        <Pressable testID="keep-phone" accessibilityRole="button" onPress={() => choose('phone')} style={styles.option}>
          <Text style={styles.label}>this phone</Text>
          <Summary side={phone} />
        </Pressable>
        <Pressable testID="keep-account" accessibilityRole="button" onPress={() => choose('account')} style={styles.option}>
          <Text style={styles.label}>the account</Text>
          <Summary side={account} />
        </Pressable>
        {error && (
          <Text testID="keep-error" style={styles.error}>
            {error}
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  header: { paddingTop: 56, paddingHorizontal: 20, paddingBottom: 20, gap: 6 },
  heading: { fontFamily: fonts.sansSemiBold, fontSize: 20, lineHeight: 28, color: colors.text },
  sub: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, color: colors.textMuted },
  body: { paddingHorizontal: 20, gap: 12 },
  option: { ...ring, borderRadius: 8, backgroundColor: colors.surface, padding: 16, gap: 4 },
  label: { fontFamily: fonts.monoSemiBold, fontSize: 15, lineHeight: 22, color: colors.accent, marginBottom: 4 },
  days: { fontFamily: fonts.mono, fontSize: 15, lineHeight: 22, color: colors.text },
  tracks: { fontFamily: fonts.sans, fontSize: 13, lineHeight: 18, color: colors.textMuted },
  error: { fontFamily: fonts.mono, fontSize: 13, lineHeight: 18, color: colors.error },
});
