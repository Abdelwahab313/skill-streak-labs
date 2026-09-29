import { StyleSheet, View } from 'react-native';
import { useCopy } from 'app';
import type { Card, Verdict } from 'core';
import { space } from '../theme';
import { Blocks } from './Blocks';
import { Button } from './Button';

export interface RevealInputProps {
  card: Card;
  revealed: boolean;
  checked: boolean;
  onReveal: () => void;
  /** The self-grade tap is this card's Check (011 FR-007). */
  onSelfGrade: (verdict: Verdict) => void;
}

export function RevealInput({ card, revealed, checked, onReveal, onSelfGrade }: RevealInputProps) {
  const { t } = useCopy();
  if (!revealed) return <Button testID="reveal" label={t('action.reveal')} onPress={onReveal} />;
  return (
    <View style={styles.stack}>
      <Blocks blocks={card.answer.reveal ?? []} />
      <View style={styles.actions}>
        <Button testID="pass" label={t('action.pass')} tone="pass" disabled={checked} onPress={() => onSelfGrade('pass')} />
        <Button testID="fail" label={t('action.fail')} tone="fail" disabled={checked} onPress={() => onSelfGrade('fail')} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space[5] },
  actions: { flexDirection: 'row', gap: space[3] },
});
