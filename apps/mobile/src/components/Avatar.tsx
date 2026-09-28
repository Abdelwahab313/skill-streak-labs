import { createContext, useContext } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { colors, fonts, ring } from '../theme';

/** The signed-in account's email, or null when signed out. Provided once by App. */
export const AccountEmail = createContext<string | null>(null);

/** Opens the profile menu (FR-012): the account email's first letter when signed in, else a glyph. */
export function Avatar({ onPress }: { onPress: () => void }) {
  const email = useContext(AccountEmail);
  return (
    <Pressable testID="avatar" accessibilityRole="button" accessibilityLabel="Profile" onPress={onPress} hitSlop={8} style={styles.avatar}>
      <Text testID="avatar-glyph" style={[styles.glyph, email !== null && styles.initial]}>
        {email ? email[0]!.toUpperCase() : '~'}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  avatar: {
    ...ring,
    width: 30,
    height: 30,
    borderRadius: 4,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glyph: { fontFamily: fonts.monoSemiBold, fontSize: 14, lineHeight: 18, color: colors.textMuted },
  initial: { color: colors.text },
});
