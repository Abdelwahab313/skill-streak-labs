import { useEffect, useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useCopy, useSessionFlow } from 'app';
import type { Bundle } from 'core';
import * as db from '../db';
import { clock } from '../clock';
import { colors, space, typeStyle } from '../theme';
import { Avatar } from '../components/Avatar';
import { Blocks } from '../components/Blocks';
import { Button } from '../components/Button';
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
  /** Called after "next" on the last card. */
  onDone: () => void;
  /** Opens the profile menu (002 FR-012). */
  onProfile?: () => void;
  /** 008 FR-002: cards left, reported after each answer is stored, off the verdict path. */
  onProgress?: (remaining: number) => void;
}

// The screen is a renderer of `useSessionFlow` (011 FR-018): the flow owns selection, Check,
// the verdict, resume and overrule; this file owns layout, the inputs and the one primary button.
export function Session({ bundle, session, onDone, onProfile, onProgress }: SessionProps) {
  // 001 SC-003: `verdict_ms` is read from `adb logcat`.
  const ports = useMemo(() => ({ storage: db, clock, log: (name: string, value: number) => console.log(name, value) }), []);
  const flow = useSessionFlow({ bundle, session, ports, onDone });
  const { t } = useCopy();
  const left = flow ? flow.state.verdicts.filter((v) => v === null).length : null;
  useEffect(() => {
    if (left !== null) onProgress?.(left);
  }, [left]);
  if (!flow) return null;

  const { state, card } = flow;
  const checked = state.phase === 'checked';
  const r = state.response;

  let input;
  if (r.input === 'options') input = <OptionsInput card={card} chosen={r.chosen} checked={checked} onSelect={flow.select} />;
  else if (r.input === 'order') input = <OrderInput card={card} order={flow.order} placed={r.placed} checked={checked} onPlace={flow.place} onUndo={flow.undo} />;
  else if (r.input === 'typed') input = <TypedInput text={r.text} checked={checked} onType={flow.type} onSubmitEditing={flow.check} />;
  else input = <RevealInput card={card} revealed={r.revealed} checked={checked} onReveal={flow.reveal} onSelfGrade={flow.selfGrade} />;

  // One primary action under the input: Check while selecting (a reveal card's self-grade is its
  // Check, so none shows), next once checked. Typed cards keep the `submit` id the Maestro flows use.
  let primary = null;
  if (checked) primary = <Button testID="next" label={t('action.next')} primary block onPress={flow.next} />;
  else if (r.input !== 'reveal') {
    primary = <Button testID={r.input === 'typed' ? 'submit' : 'check'} label={t('action.check')} primary block disabled={!flow.canCheck} onPress={flow.check} />;
  }

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <VerdictDots verdicts={state.verdicts} current={state.index} />
        {onProfile && <Avatar onPress={onProfile} />}
      </View>
      {/* Keyed by card so each card opens scrolled to its top, not where "next" was tapped. */}
      <ScrollView key={card.id} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View testID="card" style={styles.card}>
          {card.title && <Text style={styles.title}>{card.title}</Text>}
          <Blocks blocks={card.stem} />
          {card.code && <Blocks blocks={card.code} />}
        </View>
        {input}
        {primary}
        {checked && state.answered && (
          <Reveal card={card} verdict={state.answered.verdict} response={state.answered.response} canOverrule={flow.canOverrule} onOverrule={flow.overrule} />
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  header: { paddingTop: space[12], paddingHorizontal: space[8], paddingBottom: space[5], flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space[5] },
  content: { padding: space[8], paddingBottom: space[11], gap: space[9] },
  card: { gap: space[5] },
  title: { ...typeStyle('label'), color: colors.textMuted },
});
