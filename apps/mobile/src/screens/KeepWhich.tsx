import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useCopy, useKeepWhich, type Kept, type Me } from 'app';
import * as db from '../db';
import * as sync from '../sync';
import { colors, radius, ring, space, typeStyle } from '../theme';

export type { Kept };

export interface KeepWhichProps {
  /** `PUT /v1/me` for the account just signed in to. */
  me: Me;
  /** Called once the chosen side is in place. */
  onDone: (kept: Kept) => void;
}

/** 003 FR-012: the phone and the account both hold progress; the learner keeps one. A renderer of `useKeepWhich`. */
export function KeepWhich({ me, onDone }: KeepWhichProps) {
  const flow = useKeepWhich({ me, ports: { storage: db, network: sync }, onDone });
  const { t, labelFont } = useCopy();

  const side = (s: { daysDone: number; activeTracks: string[] }) => (
    <>
      <Text style={[typeStyle('row', labelFont), styles.days]}>
        {t('keep.days', { n: s.daysDone, unit: t(s.daysDone === 1 ? 'keep.day' : 'keep.dayPlural') })}
      </Text>
      <Text style={styles.tracks}>{s.activeTracks.length > 0 ? s.activeTracks.join(', ') : t('keep.noTracks')}</Text>
    </>
  );

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.heading}>{t('keep.title')}</Text>
        <Text style={styles.sub}>{t('keep.sub')}</Text>
      </View>
      <View style={styles.body}>
        <Pressable testID="keep-phone" accessibilityRole="button" onPress={() => flow.choose('phone')} style={styles.option}>
          <Text style={[typeStyle('button', labelFont), styles.label]}>{t('keep.phone')}</Text>
          {side(flow.phone)}
        </Pressable>
        <Pressable testID="keep-account" accessibilityRole="button" onPress={() => flow.choose('account')} style={styles.option}>
          <Text style={[typeStyle('button', labelFont), styles.label]}>{t('keep.account')}</Text>
          {side(flow.account)}
        </Pressable>
        {flow.error && (
          <Text testID="keep-error" style={styles.error}>
            {t(flow.error)}
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  header: { paddingTop: space[12], paddingHorizontal: space[8], paddingBottom: space[8], gap: space[2] },
  heading: { ...typeStyle('display'), color: colors.text },
  sub: { ...typeStyle('meaning'), color: colors.textMuted },
  body: { paddingHorizontal: space[8], gap: space[5] },
  option: { ...ring, borderRadius: radius.lg, backgroundColor: colors.surface, padding: space[7], gap: space[1] },
  label: { lineHeight: 22, color: colors.accent, marginBottom: space[1] },
  days: { color: colors.text },
  tracks: { ...typeStyle('label'), fontFamily: 'Inter_400Regular', lineHeight: 18, color: colors.textMuted },
  error: { ...typeStyle('small'), color: colors.error },
});
