import { createContext, useContext } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useCopy } from 'app';
import { colors, radius, ring, typeStyle } from '../theme';

/** The signed-in account's email, or null when signed out. Provided once by App. */
export const AccountEmail = createContext<string | null>(null);

/** Opens the profile menu (002 FR-012): the account email's first letter when signed in, else the skin's glyph. */
export function Avatar({ onPress }: { onPress: () => void }) {
  const email = useContext(AccountEmail);
  const { t } = useCopy();
  return (
    <Pressable testID="avatar" accessibilityRole="button" accessibilityLabel="Profile" onPress={onPress} hitSlop={8} style={styles.avatar}>
      <Text testID="avatar-glyph" style={[styles.glyph, email !== null && styles.initial]}>
        {email ? email[0]!.toUpperCase() : t('avatar.glyph')}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  avatar: {
    ...ring,
    width: 30,
    height: 30,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glyph: { ...typeStyle('glyph'), color: colors.textMuted },
  initial: { color: colors.text },
});
