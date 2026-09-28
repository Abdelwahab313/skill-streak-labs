import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, ring } from '../theme';

export interface ProfileProps {
  onTracks: () => void;
  /** Signed out: SignIn. Signed in: the Account screen. */
  onAccount: () => void;
  /** The signed-in account's email, or null. */
  email: string | null;
  onBack: () => void;
}

/** The profile menu (FR-012). Later features add their rows here (account 003, reminder 004). */
export function Profile({ onTracks, onAccount, email, onBack }: ProfileProps) {
  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Pressable testID="profile-back" accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} hitSlop={8} style={styles.close}>
          <Text style={styles.closeText}>‹</Text>
        </Pressable>
        <Text style={styles.heading}>profile</Text>
      </View>
      <View style={styles.card}>
        <Pressable testID="profile-tracks" accessibilityRole="button" onPress={onTracks} style={styles.row}>
          <View>
            <Text style={styles.label}>tracks</Text>
            <Text style={styles.sub}>skills and goals</Text>
          </View>
          <Text style={styles.value}>›</Text>
        </Pressable>
        <View style={styles.divider} />
        <Pressable testID="profile-account" accessibilityRole="button" onPress={onAccount} style={styles.row}>
          <View style={styles.rowText}>
            <Text style={styles.label}>account</Text>
            <Text style={styles.sub} numberOfLines={1}>
              {email ?? 'sign in to back up your progress'}
            </Text>
          </View>
          <Text style={styles.value}>›</Text>
        </Pressable>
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
  card: { ...ring, marginHorizontal: 20, borderRadius: 8, backgroundColor: colors.surface, paddingHorizontal: 16, paddingVertical: 4 },
  divider: { height: 1, backgroundColor: colors.hairline },
  rowText: { flexShrink: 1 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 12 },
  label: { fontFamily: fonts.mono, fontSize: 15, lineHeight: 22, color: colors.text },
  sub: { fontFamily: fonts.sans, fontSize: 12, lineHeight: 16, color: colors.textMuted },
  value: { fontFamily: fonts.mono, fontSize: 16, lineHeight: 22, color: colors.textMuted },
});
