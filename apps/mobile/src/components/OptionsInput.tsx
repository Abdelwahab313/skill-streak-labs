import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Card } from 'core';
import { colors, radius, ring, space, typeStyle } from '../theme';
import { Blocks } from './Blocks';

export interface OptionsInputProps {
  card: Card;
  /** The selected letter, or null. Selection is flow state (011 FR-007). */
  chosen: string | null;
  /** After Check the rows show the verdict and can no longer change (011 FR-011). */
  checked: boolean;
  onSelect: (letter: string) => void;
}

const letter = (i: number) => String.fromCharCode(65 + i);

// Row states (011 FR-011): idle, selected (accent ring + tint), and after Check: the correct
// row (accent ring + tint), a wrong chosen row (error ring + tint), the rest muted. All instant.
export function OptionsInput({ card, chosen, checked, onSelect }: OptionsInputProps) {
  const key = card.answer.key;
  return (
    <View style={styles.list}>
      {(card.options ?? []).map((blocks, i) => {
        const l = letter(i);
        const selected = chosen === l;
        const correct = checked && l === key;
        const wrong = checked && selected && l !== key;
        const dimmed = checked && !correct && !wrong;
        return (
          <Pressable
            key={l}
            testID={`option-${l}`}
            accessibilityRole="radio"
            accessibilityState={{ selected, disabled: checked }}
            disabled={checked}
            onPress={() => onSelect(l)}
            style={[styles.option, selected && !checked && styles.selected, correct && styles.correct, wrong && styles.wrong]}
          >
            <Text style={[styles.letter, dimmed && styles.dimmed]}>{l}</Text>
            <View style={styles.body}>
              <Blocks blocks={blocks} muted={dimmed} />
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: space[3] },
  option: { ...ring, flexDirection: 'row', gap: space[5], padding: space[5], borderRadius: radius.md },
  selected: { borderColor: colors.accent, backgroundColor: colors.accentTint },
  correct: { borderColor: colors.accent, backgroundColor: colors.accentTint },
  wrong: { borderColor: colors.error, backgroundColor: colors.errorTint },
  letter: { ...typeStyle('meta'), lineHeight: 24, color: colors.textMuted },
  dimmed: { color: colors.textDim },
  body: { flex: 1 },
});
