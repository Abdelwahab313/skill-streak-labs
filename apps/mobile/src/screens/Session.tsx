import { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { grade, type Bundle, type Card, type Verdict } from 'core';
import { answer, getReviews, overrule, type Review } from '../db';
import { colors, fonts } from '../theme';
import { Avatar } from '../components/Avatar';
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
  /** Opens the profile menu (FR-012). */
  onProfile?: () => void;
}

interface Answered {
  verdict: Verdict;
  response: string;
  /** The `review` row id, or null when `answer` refused a duplicate. */
  reviewId: number | null;
}

const INPUTS = { options: OptionsInput, order: OrderInput, typed: TypedInput, reveal: RevealInput } as const;

/** One verdict per session card from the day's reviews; `null` where the card has no review yet. */
function seedVerdicts(cardIds: string[], reviews: Review[]): Array<Verdict | null> {
  const byCard = new Map(reviews.map((r) => [r.cardId, r]));
  return cardIds.map((id) => {
    const r = byCard.get(id);
    return r ? (r.overruled ? 'pass' : r.verdict) : null;
  });
}

export function Session({ bundle, session, timeZone, onDone, onProfile }: SessionProps) {
  const cards = useMemo(() => new Map(bundle.cards.map((c) => [c.id, c])), [bundle]);
  const { cardIds, localDay } = session;

  // Session progress, seeded from the day's reviews so a relaunch resumes at the first
  // unanswered card (US4 AS1). `index` is -1 when every card already has a review.
  const [verdicts, setVerdicts] = useState(() => seedVerdicts(cardIds, getReviews(localDay)));
  const [index, setIndex] = useState(() => verdicts.indexOf(null));
  const [answered, setAnswered] = useState<Answered | null>(null);

  const shownAt = useRef(Date.now());
  const submittedAt = useRef(0);

  // SC-003: time from the submit tap to the verdict being on screen. Logged once per
  // submit; an overrule replaces `answered` without a new submit and must not re-log.
  const loggedFor = useRef(0);
  useEffect(() => {
    if (!answered || loggedFor.current === submittedAt.current) return;
    loggedFor.current = submittedAt.current;
    console.log('verdict_ms', Date.now() - submittedAt.current);
  }, [answered]);

  // Nothing left to show (all answered before this mount): hand off instead of a 13th card.
  useEffect(() => {
    if (index < 0) onDone();
  }, [index, onDone]);
  if (index < 0) return null;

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
      bundleVersion: bundle.version,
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
        {onProfile && <Avatar onPress={onProfile} />}
      </View>
      {/* Keyed by card so each card opens scrolled to its top, not where "next" was tapped. */}
      <ScrollView key={card.id} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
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
  header: { paddingTop: 56, paddingHorizontal: 20, paddingBottom: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  content: { padding: 20, paddingBottom: 48, gap: 24 },
  card: { gap: 12 },
  title: { fontFamily: fonts.sansSemiBold, fontSize: 13, lineHeight: 20, color: colors.textMuted },
});
