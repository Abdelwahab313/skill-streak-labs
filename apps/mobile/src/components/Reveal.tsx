import { StyleSheet, Text, View } from 'react-native';
import type { Block, Card, Verdict } from 'core';
import { colors, fonts } from '../theme';
import { ActionButton } from './OrderInput';
import { Blocks } from './Blocks';

export interface RevealProps {
  card: Card;
  verdict: Verdict;
  /** What the learner submitted, in the same form the input's `onSubmit` gave. */
  response: string;
  onNext: () => void;
  /**
   * "I was right" (FR-005). The button shows only on a typed fail; once the caller flips
   * `verdict` to `pass` it disappears, so an overruled card needs no extra state here.
   */
  onOverrule?: () => void;
}

function correctAnswer(card: Card): string {
  return card.input === 'typed' ? (card.answer.accepted?.[0] ?? '') : (card.answer.key ?? '');
}

function Section({ title, blocks }: { title: string; blocks?: Block[] }) {
  if (!blocks || blocks.length === 0) return null;
  return (
    <View style={styles.section}>
      <Text style={styles.heading}>{title}</Text>
      <Blocks blocks={blocks} />
    </View>
  );
}

// FR-007 order: verdict, chosen/correct diff on a fail, Why, Why not, Handle, Deeper or Probe.
export function Reveal({ card, verdict, response, onNext, onOverrule }: RevealProps) {
  const showDiff = verdict === 'fail' && card.input !== 'reveal';
  const canOverrule = verdict === 'fail' && card.input === 'typed' && onOverrule !== undefined;
  return (
    <View style={styles.stack}>
      <Text testID="verdict" style={[styles.verdict, verdict === 'pass' ? styles.pass : styles.fail]}>
        {verdict}
      </Text>
      {showDiff && (
        <View style={styles.diff}>
          <Text testID="diff-chosen" style={[styles.diffLine, styles.fail]}>
            {`- ${response}`}
          </Text>
          <Text testID="diff-correct" style={[styles.diffLine, styles.pass]}>
            {`+ ${correctAnswer(card)}`}
          </Text>
        </View>
      )}
      <Section title="Why" blocks={card.why} />
      <Section title="Why not" blocks={card.whyNot} />
      <Section title="Handle" blocks={card.handle} />
      <Section title={card.deeperKind === 'probe' ? 'Probe' : 'Deeper'} blocks={card.deeper} />
      <View style={styles.actions}>
        <ActionButton testID="next" label="next" onPress={onNext} />
        {canOverrule && <ActionButton testID="overrule" label="I was right" onPress={onOverrule} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 16 },
  verdict: { fontFamily: fonts.monoSemiBold, fontSize: 16, lineHeight: 24 },
  pass: { color: colors.accent },
  fail: { color: colors.error },
  diff: { gap: 2 },
  diffLine: { fontFamily: fonts.mono, fontSize: 14, lineHeight: 20 },
  section: { gap: 8 },
  heading: { fontFamily: fonts.sansSemiBold, fontSize: 13, lineHeight: 20, color: colors.textMuted },
  actions: { flexDirection: 'row', gap: 8 },
});
