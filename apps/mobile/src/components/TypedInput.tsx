import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import type { Card } from 'core';
import { colors, fonts, ring } from '../theme';
import { ActionButton } from './OrderInput';

export interface TypedInputProps {
  card: Card;
  /** Called once with the typed text, whitespace-normalized like `grade`. */
  onSubmit: (response: string, meta?: { selfGraded?: boolean }) => void;
}

const normalize = (s: string) => s.trim().replace(/\s+/g, ' ');

export function TypedInput({ onSubmit }: TypedInputProps) {
  const [text, setText] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const response = normalize(text);

  const submit = () => {
    if (submitted || response === '') return;
    setSubmitted(true);
    onSubmit(response);
  };

  return (
    <View style={styles.stack}>
      <TextInput
        testID="typed"
        value={text}
        onChangeText={setText}
        onSubmitEditing={submit}
        editable={!submitted}
        autoCorrect={false}
        autoCapitalize="none"
        autoComplete="off"
        spellCheck={false}
        multiline={false}
        returnKeyType="done"
        blurOnSubmit
        placeholder="answer"
        placeholderTextColor={colors.textMuted}
        style={styles.field}
      />
      <ActionButton testID="submit" label="submit" disabled={submitted || response === ''} onPress={submit} />
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 8 },
  field: {
    ...ring,
    backgroundColor: colors.surface,
    borderRadius: 6,
    padding: 12,
    fontFamily: fonts.mono,
    fontSize: 14,
    color: colors.text,
  },
});
