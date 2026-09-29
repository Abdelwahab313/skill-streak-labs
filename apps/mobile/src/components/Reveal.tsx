import { StyleSheet, Text, View } from 'react-native';
import { useCopy } from 'app';
import type { Block, Card, Verdict } from 'core';
import { colors, space, typeStyle } from '../theme';
import { Blocks } from './Blocks';
import { Button } from './Button';

export interface RevealProps {
  card: Card;
  verdict: Verdict;
  /** What the learner submitted, in the form the flow gave `grade`. */
  response: string;
  /** "I was right" (001 FR-005): shown while the flow allows it. */
  canOverrule?: boolean;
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

// 001 FR-007 order, inline below the input: verdict, chosen/correct diff on a fail, Why, Why not,
// Handle, Deeper or Probe. The next button belongs to Session (the screen's primary action).
export function Reveal({ card, verdict, response, canOverrule, onOverrule }: RevealProps) {
  const { t, labelFont } = useCopy();
  const showDiff = verdict === 'fail' && card.input !== 'reveal';
  return (
    <View style={styles.stack}>
      <Text testID="verdict" style={[typeStyle('verdict', labelFont), verdict === 'pass' ? styles.pass : styles.fail]}>
        {t(verdict === 'pass' ? 'verdict.pass' : 'verdict.fail')}
      </Text>
      {showDiff && (
        <View style={styles.diff}>
          <Text testID="diff-chosen" style={[styles.diffLine, styles.fail]}>
            {`${t('glyph.diffMinus')} ${response}`}
          </Text>
          <Text testID="diff-correct" style={[styles.diffLine, styles.pass]}>
            {`${t('glyph.diffPlus')} ${correctAnswer(card)}`}
          </Text>
        </View>
      )}
      <Section title={t('section.why')} blocks={card.why} />
      <Section title={t('section.whyNot')} blocks={card.whyNot} />
      <Section title={t('section.handle')} blocks={card.handle} />
      <Section title={t(card.deeperKind === 'probe' ? 'section.probe' : 'section.deeper')} blocks={card.deeper} />
      {canOverrule && onOverrule && (
        <View style={styles.actions}>
          <Button testID="overrule" label={t('action.overrule')} onPress={onOverrule} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space[7] },
  pass: { color: colors.accent },
  fail: { color: colors.error },
  diff: { gap: space[0] },
  diffLine: typeStyle('meta'),
  section: { gap: space[3] },
  heading: { ...typeStyle('label'), color: colors.textMuted },
  actions: { flexDirection: 'row', gap: space[3] },
});
