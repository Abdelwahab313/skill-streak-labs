import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Card, Verdict } from 'core';
import { ActionButton } from './OrderInput';
import { Blocks } from './Blocks';

export interface RevealInputProps {
  card: Card;
  /** Called once with `"pass"` or `"fail"` and `{ selfGraded: true }`. */
  onSubmit: (response: string, meta?: { selfGraded?: boolean }) => void;
}

export function RevealInput({ card, onSubmit }: RevealInputProps) {
  const [revealed, setRevealed] = useState(false);
  const [graded, setGraded] = useState(false);

  const gradeSelf = (verdict: Verdict) => {
    if (graded) return;
    setGraded(true);
    onSubmit(verdict, { selfGraded: true });
  };

  if (!revealed) {
    return <ActionButton testID="reveal" label="reveal" onPress={() => setRevealed(true)} />;
  }

  return (
    <View style={styles.stack}>
      <Blocks blocks={card.answer.reveal ?? []} />
      <View style={styles.actions}>
        <ActionButton testID="pass" label="pass" tone="pass" disabled={graded} onPress={() => gradeSelf('pass')} />
        <ActionButton testID="fail" label="fail" tone="fail" disabled={graded} onPress={() => gradeSelf('fail')} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 12 },
  actions: { flexDirection: 'row', gap: 8 },
});
