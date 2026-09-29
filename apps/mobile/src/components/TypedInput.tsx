import { StyleSheet, TextInput } from 'react-native';
import { useCopy } from 'app';
import { colors, radius, ring, space, typeStyle } from '../theme';

export interface TypedInputProps {
  text: string;
  checked: boolean;
  onType: (text: string) => void;
  /** The keyboard's done key; Session maps it to Check. */
  onSubmitEditing: () => void;
}

export function TypedInput({ text, checked, onType, onSubmitEditing }: TypedInputProps) {
  const { t } = useCopy();
  return (
    <TextInput
      testID="typed"
      value={text}
      onChangeText={onType}
      onSubmitEditing={onSubmitEditing}
      editable={!checked}
      autoCorrect={false}
      autoCapitalize="none"
      autoComplete="off"
      spellCheck={false}
      multiline={false}
      returnKeyType="done"
      blurOnSubmit
      placeholder={t('field.answerPlaceholder')}
      placeholderTextColor={colors.textMuted}
      style={styles.field}
    />
  );
}

const styles = StyleSheet.create({
  field: {
    ...ring,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: space[5],
    ...typeStyle('inlineCode'),
    color: colors.text,
  },
});
