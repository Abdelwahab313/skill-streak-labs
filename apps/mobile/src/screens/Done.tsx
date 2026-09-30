import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { formatElapsed, nextSessionAt, payoffTimeline, summary, tokens, useCopy, useDoors, useStreak, type DoorsFlow, type StreakFlow } from 'app';
import type { Verdict } from 'core';
import * as auth from '../auth';
import { Avatar } from '../components/Avatar';
import { Button } from '../components/Button';
import * as db from '../db';
import { colors, radius, ring, space, typeStyle } from '../theme';

export interface DoneProps {
  /** The finished session's day; its reviews make the summary. */
  localDay: string;
  timeZone: string;
  /** Opens the profile menu (002 FR-012). */
  onProfile?: () => void;
}

function nextSessionLabel(timeZone: string): string {
  const at = nextSessionAt(new Date(), timeZone);
  return new Intl.DateTimeFormat('en', { timeZone, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(at);
}

function Dot({ verdict, progress, start }: { verdict: Verdict; progress: SharedValue<number>; start: number }) {
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [start, start + 0.04, start + 0.12], [0.15, 1, 0.7], Extrapolation.CLAMP),
  }));
  return <Animated.View style={[styles.dot, verdict === 'pass' ? styles.pass : styles.fail, style]} />;
}

// The pipeline seal: each dot flashes in turn, then the seal types on. Timeline from tokens.json.
function Seal({ verdicts, text }: { verdicts: Verdict[]; text: string }) {
  const progress = useSharedValue(0);
  const [chars, setChars] = useState(0);

  useEffect(() => {
    progress.value = withTiming(1, { duration: payoffTimeline.durationMs, easing: Easing.linear });
  }, [progress]);

  useAnimatedReaction(
    () => Math.round(interpolate(progress.value, [payoffTimeline.typeStart, 1], [0, text.length], Extrapolation.CLAMP)),
    (n, prev) => {
      if (n !== prev) runOnJS(setChars)(n);
    },
  );

  const step = verdicts.length > 0 ? payoffTimeline.dotsEnd / verdicts.length : 0;
  return (
    <View style={styles.seal}>
      <View style={styles.dots}>
        {verdicts.map((v, i) => (
          <Dot key={i} verdict={v} progress={progress} start={i * step} />
        ))}
      </View>
      <Text testID="seal" style={styles.sealText}>
        {text.slice(0, chars)}
      </Text>
    </View>
  );
}

function StaticSeal({ verdicts, text }: { verdicts: Verdict[]; text: string }) {
  return (
    <View style={styles.seal}>
      <View style={styles.dots}>
        {verdicts.map((v, i) => (
          <View key={i} style={[styles.dot, v === 'pass' ? styles.pass : styles.fail]} />
        ))}
      </View>
      <Text testID="seal" style={styles.sealText}>
        {text}
      </Text>
    </View>
  );
}

// A scrolling column that stays centred while it fits (006 research.md section 3); the avatar
// sits above it so it stays tappable.
function Frame({ children, onProfile }: { children: ReactNode; onProfile?: () => void }) {
  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.column} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
      {onProfile && (
        <View style={styles.top}>
          <Avatar onPress={onProfile} />
        </View>
      )}
    </View>
  );
}

// The uptime tick (design motion pass 2026-09-25): 750 ms after the seal, a 180 ms accent flash, no spring.
const TICK_DELAY_MS = 750;
const TICK_FLASH_MS = tokens.motion.transitionRange[1];
const log = (name: string, value: number) => console.log(name, value);

/** 004 FR-010: the streak under the summary; the number ticks once, only on the day it grew. */
function Uptime({ flow, reduceMotion }: { flow: StreakFlow; reduceMotion: boolean }) {
  const { t, labelFont } = useCopy();
  const { streak, tick, restarted, earned } = flow;
  const animate = tick && !reduceMotion;
  const [shown, setShown] = useState(animate ? streak.days - 1 : streak.days);
  const [flash, setFlash] = useState(false);
  useEffect(() => {
    if (!animate) return;
    const at = payoffTimeline.durationMs + TICK_DELAY_MS;
    const up = setTimeout(() => {
      setShown(streak.days);
      setFlash(true);
    }, at);
    const down = setTimeout(() => setFlash(false), at + TICK_FLASH_MS);
    return () => {
      clearTimeout(up);
      clearTimeout(down);
    };
  }, [animate, streak.days]);
  const rest = [restarted ? t('streak.restarted') : t('streak.longest', { days: streak.longest }), t('streak.freezes', { n: streak.freezes })];
  if (earned) rest.push(t('streak.earned'));
  return (
    <Text testID="uptime" style={[typeStyle('meta', labelFont), styles.muted]}>
      <Text testID="uptime-days" style={{ color: flash ? colors.accent : colors.text }}>
        {t('streak.uptime', { days: shown })}
      </Text>
      {rest.map((part) => ` | ${part}`).join('')}
    </Text>
  );
}

/** 006: one fake door, last on the screen; words, one ring button, a hide link (FR-004–FR-008). */
function DoorCard({ flow }: { flow: DoorsFlow }) {
  const { t, labelFont } = useCopy();
  const door = flow.door!;
  return (
    <View testID={`door-${door}`} style={styles.card}>
      <Text style={[typeStyle('row', labelFont), styles.cardTitle]}>{t(door === 'pro' ? 'door.pro.title' : 'door.team.title')}</Text>
      {flow.phase === 'sent' ? (
        <Text testID="door-sent" style={[typeStyle('meaning', labelFont), styles.cardBody]}>
          {t('door.sent', { email: flow.sentTo ?? '' })}
        </Text>
      ) : (
        <>
          <Text style={[typeStyle('meaning', labelFont), styles.cardBody]}>{t(door === 'pro' ? 'door.pro.body' : 'door.team.body')}</Text>
          {flow.phase === 'offer' ? (
            <Button testID="door-more" label={t('door.more')} primary block onPress={flow.tap} />
          ) : (
            <>
              <Text style={[typeStyle('meaning', labelFont), styles.cardBody]}>{t('door.soon')}</Text>
              <TextInput
                testID="door-email"
                value={flow.email}
                onChangeText={flow.setEmail}
                placeholder={t('field.emailPlaceholder')}
                placeholderTextColor={colors.textMuted}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                style={styles.input}
              />
              <Button testID="door-invite" label={t('door.invite')} primary block onPress={flow.sendInvite} />
              {flow.error && (
                <Text testID="door-error" style={styles.error}>
                  {t(flow.error)}
                </Text>
              )}
            </>
          )}
        </>
      )}
      <Pressable testID="door-hide" accessibilityRole="button" onPress={flow.hide} style={styles.link}>
        <Text style={[typeStyle('meta', labelFont), styles.muted]}>{t('door.hide')}</Text>
      </Pressable>
    </View>
  );
}

export function Done({ localDay, timeZone, onProfile }: DoneProps) {
  const reduceMotion = useReducedMotion();
  const { t, labelFont } = useCopy();
  const s = useMemo(() => summary(db.getReviews(localDay)), [localDay]);
  const doors = useDoors({ ports: { storage: db, auth }, day: localDay });
  const streak = useStreak({ ports: { storage: db, log }, today: localDay });
  const seal = t('done.seal');
  return (
    <Frame onProfile={onProfile}>
      {reduceMotion ? <StaticSeal verdicts={s.verdicts} text={seal} /> : <Seal verdicts={s.verdicts} text={seal} />}
      <Text testID="summary" style={[typeStyle('summary', labelFont), styles.summary]}>
        {t('done.summary', { time: formatElapsed(s.elapsedSeconds), accuracy: s.accuracyPct })}
      </Text>
      <Uptime flow={streak} reduceMotion={reduceMotion} />
      <Text style={[typeStyle('meta', labelFont), styles.muted]}>{t('done.today')}</Text>
      <Text testID="next-session" style={[typeStyle('meta', labelFont), styles.muted]}>
        {t('done.next', { time: nextSessionLabel(timeZone) })}
      </Text>
      {doors.door && <DoorCard flow={doors} />}
    </Frame>
  );
}

/** 001 edge case "Nothing to show": the active tracks have no due and no new cards. */
export function NothingDue({ timeZone, onProfile }: { timeZone: string; onProfile?: () => void }) {
  const { t, labelFont } = useCopy();
  return (
    <Frame onProfile={onProfile}>
      <Text testID="nothing-due" style={[typeStyle('summary', labelFont), styles.summary]}>
        {t('done.nothing')}
      </Text>
      <Text testID="next-session" style={[typeStyle('meta', labelFont), styles.muted]}>
        {t('done.next', { time: nextSessionLabel(timeZone) })}
      </Text>
    </Frame>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  column: { flexGrow: 1, justifyContent: 'center', padding: space[9], gap: space[5] },
  top: { position: 'absolute', top: space[12], right: space[8] },
  seal: { gap: space[7], marginBottom: space[5] },
  dots: { flexDirection: 'row', gap: space[2] },
  dot: { width: 10, height: 10, borderRadius: radius.dot },
  pass: { backgroundColor: colors.accent },
  fail: { backgroundColor: colors.error },
  sealText: { ...typeStyle('seal'), color: colors.accent, minHeight: 28 },
  summary: { color: colors.text },
  muted: { color: colors.textMuted },
  card: { ...ring, marginTop: space[8], borderRadius: radius.lg, backgroundColor: colors.surface, padding: space[6], gap: space[4] },
  cardTitle: { color: colors.text },
  cardBody: { color: colors.textMuted },
  input: { ...ring, borderRadius: radius.md, paddingVertical: space[5], paddingHorizontal: space[5], ...typeStyle('row'), color: colors.text, backgroundColor: colors.canvas },
  error: { ...typeStyle('small'), color: colors.error },
  link: { alignSelf: 'flex-start', paddingVertical: space[2] },
});
