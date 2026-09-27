import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import type { Card } from 'core';
import { colors, fonts, ring } from '../theme';
import { Blocks } from './Blocks';

export interface OrderInputProps {
  card: Card;
  /** Called once with the placed letters in `answer.key` form, e.g. `"A, C, B, D"`. */
  onSubmit: (response: string, meta?: { selfGraded?: boolean }) => void;
}

const letter = (i: number) => String.fromCharCode(65 + i);

// FNV-1a over the card id, then mulberry32: the same id always gives the same shuffle,
// so a resumed session shows the steps where the learner left them.
function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function seededRandom(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Original step indices in display order; deterministic for a given card id. */
export function shuffledOrder(cardId: string, count: number): number[] {
  const rand = seededRandom(hash(cardId));
  const order = Array.from({ length: count }, (_, i) => i);
  for (let i = count - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  return order;
}

export function OrderInput({ card, onSubmit }: OrderInputProps) {
  const steps = card.steps ?? [];
  const order = useMemo(() => shuffledOrder(card.id, steps.length), [card.id, steps.length]);
  const [placed, setPlaced] = useState<number[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const complete = placed.length === steps.length;

  const submit = () => {
    if (submitted || !complete) return;
    setSubmitted(true);
    onSubmit(placed.map(letter).join(', '));
  };

  return (
    <View style={styles.list}>
      {order.map((i) => {
        const rank = placed.indexOf(i);
        return (
          <Pressable
            key={i}
            testID={`step-${letter(i)}`}
            disabled={submitted || rank >= 0}
            onPress={() => setPlaced([...placed, i])}
            style={[styles.step, rank >= 0 && styles.placed]}
          >
            <Text style={styles.rank}>{rank >= 0 ? String(rank + 1) : '·'}</Text>
            <View style={styles.body}>
              <Blocks blocks={steps[i]!} />
            </View>
          </Pressable>
        );
      })}
      <View style={styles.actions}>
        <ActionButton
          testID="undo"
          label="undo"
          disabled={submitted || placed.length === 0}
          onPress={() => setPlaced(placed.slice(0, -1))}
        />
        <ActionButton testID="submit" label="submit" disabled={submitted || !complete} onPress={submit} />
      </View>
    </View>
  );
}

export interface ActionButtonProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  testID?: string;
  tone?: 'default' | 'pass' | 'fail';
  style?: StyleProp<ViewStyle>;
}

// The one button of the loop: hairline ring, mono lowercase label, no shadow or fill.
// Shared by the other inputs and Reveal; move to Button.tsx if a caller outside them appears.
export function ActionButton({ label, onPress, disabled, testID, tone = 'default', style }: ActionButtonProps) {
  return (
    <Pressable testID={testID} disabled={disabled} onPress={onPress} style={[styles.button, style]}>
      <Text
        style={[
          styles.buttonLabel,
          tone === 'pass' && styles.passLabel,
          tone === 'fail' && styles.failLabel,
          disabled && styles.disabledLabel,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  list: { gap: 8 },
  step: { ...ring, flexDirection: 'row', gap: 12, padding: 12, borderRadius: 6 },
  placed: { borderColor: colors.text },
  rank: { fontFamily: fonts.mono, fontSize: 14, lineHeight: 24, color: colors.textMuted, minWidth: 14 },
  body: { flex: 1 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 4 },
  button: { ...ring, paddingVertical: 10, paddingHorizontal: 16, borderRadius: 6 },
  buttonLabel: { fontFamily: fonts.mono, fontSize: 14, lineHeight: 20, color: colors.text },
  passLabel: { color: colors.accent },
  failLabel: { color: colors.error },
  disabledLabel: { color: colors.textMuted },
});
