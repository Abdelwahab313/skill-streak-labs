import { Pressable, StyleSheet, Text } from 'react-native';
import { colors, fonts, ring } from '../theme';

/** Opens the profile menu (FR-012). No account yet, so a glyph stands in for initials. */
export function Avatar({ onPress }: { onPress: () => void }) {
  return (
    <Pressable testID="avatar" accessibilityRole="button" accessibilityLabel="Profile" onPress={onPress} hitSlop={8} style={styles.avatar}>
      <Text style={styles.glyph}>~</Text>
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
});
