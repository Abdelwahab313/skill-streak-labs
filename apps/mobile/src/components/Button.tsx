import { Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';
import { useCopy } from 'app';
import { colors, fontFor, radius, ring, space, type } from '../theme';

export interface ButtonProps {
  label: string;
  onPress: () => void;
  /** The screen's one primary action: accent ring and accent label (001 FR-016). */
  primary?: boolean;
  disabled?: boolean;
  /** Full width, centred, the `button` type role; otherwise an in-loop action (`action` role). */
  block?: boolean;
  tone?: 'default' | 'pass' | 'fail';
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

// The one button of the app: a 1 px hairline ring and a label in the skin's label font. No fill,
// no shadow. The primary action uses the accent for ring and label; disabled buttons keep the
// hairline and mute the label (011 FR-010).
export function Button({ label, onPress, primary, disabled, block, tone = 'default', testID, style }: ButtonProps) {
  const { labelFont } = useCopy();
  const role = block ? 'button' : 'action';
  const weight = primary ? 600 : (type[role].weight as 400 | 600);
  const color = disabled ? colors.textMuted : tone === 'pass' ? colors.accent : tone === 'fail' ? colors.error : primary ? colors.accent : colors.text;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled === true }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.base, block ? styles.block : styles.action, primary && !disabled && styles.primary, style]}
    >
      <Text style={{ fontFamily: fontFor(labelFont, weight), fontSize: type[role].size, lineHeight: type[role].line, color }}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { ...ring, borderRadius: radius.md },
  action: { paddingVertical: space[4], paddingHorizontal: space[7] },
  block: { paddingVertical: space[6], alignItems: 'center' },
  primary: { borderColor: colors.accent },
});
