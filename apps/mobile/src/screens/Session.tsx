import { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { grade, type Bundle, type Card, type Verdict } from 'core';
import { answer, overrule } from '../db';
import { colors, fonts } from '../theme';
import { Blocks } from '../components/Blocks';
import { OptionsInput } from '../components/OptionsInput';
import { OrderInput } from '../components/OrderInput';
import { Reveal } from '../components/Reveal';
import { RevealInput } from '../components/RevealInput';
import { TypedInput } from '../components/TypedInput';
import { VerdictDots } from '../components/VerdictDots';

export interface SessionProps {
  bundle: Bundle;
  /** Today's `session` row: the day it belongs to and its card ids in presentation order. */
  session: { localDay: string; cardIds: string[] };
  timeZone: string;
  /** Called after "next" on the last card. */
  onDone: () => void;
}

interface Answered {
  verdict: Verdict;
  response: string;
  /** The `review` row id, or null when `answer` refused a duplicate. */
  reviewId: number | null;
}

const INPUTS = { options: OptionsInput, order: OrderInput, typed: TypedInput, reveal: RevealInput } as const;

export function Session({ bundle, session, timeZone, onDone }: SessionProps) {
  const cards = useMemo(() => new Map(bundle.cards.map((c) => [c.id, c])), [bundle]);
  const { cardIds, localDay } = session;

  // Session progress. T030 seeds both from the day's existing reviews instead of empty/0.
  const [verdicts, setVerdicts] = useState<Array<Verdict | null>>(() => cardIds.map(() => null));
  const [index, setIndex] = useState(0);
  const [answered, setAnswered] = useState<Answered | null>(null);

  const shownAt = useRef(Date.now());
  const submittedAt = useRef(0);

  // SC-003: time from the submit tap to the verdict being on screen.
  useEffect(() => {
    if (answered) console.log('verdict_ms', Date.now() - submittedAt.current);
  }, [answered]);

  const card = cards.get(cardIds[index]!) as Card;
  const Input = INPUTS[card.input];

  const submit = (response: string, meta?: { selfGraded?: boolean }) => {
    if (answered) return;
    const now = new Date();
    submittedAt.current = now.getTime();
    const verdict = grade(card, response);
    const result = answer({
      cardId: card.id,
      track: card.track,
      localDay,
      verdict,
      selfGraded: meta?.selfGraded === true,
      msTaken: now.getTime() - shownAt.current,
      now,
      timeZone,
    });
    setVerdicts((v) => v.map((x, i) => (i === index ? verdict : x)));
    setAnswered({ verdict, response, reviewId: result?.reviewId ?? null });
  };

  // FR-005 "I was right": db.overrule only writes for a typed fail not yet overruled.
  const overruleAnswer = () => {
    if (!answered || answered.reviewId === null) return;
    if (!overrule(answered.reviewId, card.input, new Date())) return;
    setVerdicts((v) => v.map((x, i) => (i === index ? 'pass' : x)));
    setAnswered({ ...answered, verdict: 'pass' });
  };

  const next = () => {
    if (index + 1 >= cardIds.length) {
      onDone();
      return;
    }
    shownAt.current = Date.now();
    setAnswered(null);
    setIndex(index + 1);
  };

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <VerdictDots verdicts={verdicts} current={index} />
      </View>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View testID="card" style={styles.card}>
          {card.title && <Text style={styles.title}>{card.title}</Text>}
          <Blocks blocks={card.stem} />
          {card.code && <Blocks blocks={card.code} />}
        </View>
        <Input key={card.id} card={card} onSubmit={submit} />
        {answered && (
          <Reveal
            card={card}
            verdict={answered.verdict}
            response={answered.response}
            onNext={next}
            onOverrule={overruleAnswer}
          />
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  header: { paddingTop: 56, paddingHorizontal: 20, paddingBottom: 12 },
  content: { padding: 20, paddingBottom: 48, gap: 24 },
  card: { gap: 12 },
  title: { fontFamily: fonts.sansSemiBold, fontSize: 13, lineHeight: 20, color: colors.textMuted },
});
