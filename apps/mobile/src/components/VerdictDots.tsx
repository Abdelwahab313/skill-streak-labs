import { StyleSheet, View } from 'react-native';
import type { Verdict } from 'core';
import { colors } from '../theme';

export interface VerdictDotsProps {
  /** One entry per session card; `null` = not answered yet. */
  verdicts: Array<Verdict | null>;
  /** Index of the card on screen; it gets the 1px ring. */
  current: number;
}

// State changes are instant (FR-014): plain style swaps, no Animated.
export function VerdictDots({ verdicts, current }: VerdictDotsProps) {
  return (
    <View style={styles.row} testID="verdict-dots">
      {verdicts.map((verdict, i) => (
        <View
          key={i}
          testID={`dot-${i}`}
          accessibilityState={{ selected: i === current }}
          style={[
            styles.dot,
            verdict === 'pass' && styles.pass,
            verdict === 'fail' && styles.fail,
            i === current && styles.current,
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 5, borderWidth: 1, borderColor: colors.hairline },
  pass: { backgroundColor: colors.accent, borderColor: colors.accent },
  fail: { backgroundColor: colors.error, borderColor: colors.error },
  current: { borderColor: colors.text },
});
