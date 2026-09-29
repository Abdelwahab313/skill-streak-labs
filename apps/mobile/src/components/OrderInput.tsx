import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useCopy } from 'app';
import type { Card } from 'core';
import { colors, radius, ring, space, typeStyle } from '../theme';
import { Blocks } from './Blocks';
import { Button } from './Button';

export interface OrderInputProps {
  card: Card;
  /** Original step indices in display order (`shuffledOrder` from the flow). */
  order: number[];
  /** Original step indices in the order the learner placed them. */
  placed: number[];
  checked: boolean;
  onPlace: (index: number) => void;
  onUndo: () => void;
}

const letter = (i: number) => String.fromCharCode(65 + i);

// Steps in a seeded shuffle; tapping places a step, undo removes the last. Check lives in Session.
export function OrderInput({ card, order, placed, checked, onPlace, onUndo }: OrderInputProps) {
  const steps = card.steps ?? [];
  const { t } = useCopy();
  return (
    <View style={styles.list}>
      {order.map((i) => {
        const rank = placed.indexOf(i);
        return (
          <Pressable
            key={i}
            testID={`step-${letter(i)}`}
            accessibilityRole="button"
            accessibilityState={{ selected: rank >= 0, disabled: checked || rank >= 0 }}
            disabled={checked || rank >= 0}
            onPress={() => onPlace(i)}
            style={[styles.step, rank >= 0 && styles.placed]}
          >
            <Text style={styles.rank}>{rank >= 0 ? String(rank + 1) : t('glyph.rankEmpty')}</Text>
            <View style={styles.body}>
              <Blocks blocks={steps[i]!} />
            </View>
          </Pressable>
        );
      })}
      <View style={styles.actions}>
        <Button testID="undo" label={t('action.undo')} disabled={checked || placed.length === 0} onPress={onUndo} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: space[3] },
  step: { ...ring, flexDirection: 'row', gap: space[5], padding: space[5], borderRadius: radius.md },
  placed: { borderColor: colors.text },
  rank: { ...typeStyle('meta'), lineHeight: 24, color: colors.textMuted, minWidth: 14 },
  body: { flex: 1 },
  actions: { flexDirection: 'row', gap: space[3], marginTop: space[1] },
});
