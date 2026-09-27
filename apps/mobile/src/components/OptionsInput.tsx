import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Card } from 'core';
import { colors, fonts, ring } from '../theme';
import { Blocks } from './Blocks';

export interface OptionsInputProps {
  card: Card;
  /** Called once with the chosen letter (`"A"`…`"D"`). */
  onSubmit: (response: string, meta?: { selfGraded?: boolean }) => void;
}

const letter = (i: number) => String.fromCharCode(65 + i);

export function OptionsInput({ card, onSubmit }: OptionsInputProps) {
  const [chosen, setChosen] = useState<string | null>(null);

  const choose = (l: string) => {
    if (chosen !== null) return;
    setChosen(l);
    onSubmit(l);
  };

  return (
    <View style={styles.list}>
      {(card.options ?? []).map((blocks, i) => {
        const l = letter(i);
        return (
          <Pressable
            key={l}
            testID={`option-${l}`}
            disabled={chosen !== null}
            onPress={() => choose(l)}
            style={[styles.option, chosen === l && styles.chosen]}
          >
            <Text style={styles.letter}>{l}</Text>
            <View style={styles.body}>
              <Blocks blocks={blocks} />
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 8 },
  option: { ...ring, flexDirection: 'row', gap: 12, padding: 12, borderRadius: 6 },
  chosen: { borderColor: colors.text },
  letter: { fontFamily: fonts.mono, fontSize: 14, lineHeight: 24, color: colors.textMuted },
  body: { flex: 1 },
});
