import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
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
import { nextLocalMidnight, type Verdict } from 'core';
import { Avatar } from '../components/Avatar';
import { getReviews, type Review } from '../db';
import { colors, durations, fonts } from '../theme';

export interface DoneProps {
  /** The finished session's day; its reviews make the summary. */
  localDay: string;
  timeZone: string;
  /** Opens the profile menu (FR-012). */
  onProfile?: () => void;
}

const SEAL = '✔ exit 0';
// Payoff timeline as fractions of `durations.payoff`: dots flash on first, then the seal types on.
const DOTS_END = 0.4;
const TYPE_START = 0.5;

/** `real m:ss · NN% first-attempt` (tasks.md T022). Overruled reviews already carry `verdict = 'pass'`. */
export function summary(reviews: Review[]): string {
  if (reviews.length === 0) return 'real 0:00 · 0% first-attempt';
  const first = reviews[0]!;
  const last = reviews[reviews.length - 1]!;
  const elapsed = Math.max(0, last.answeredAt - (first.answeredAt - first.msTaken));
  const seconds = Math.floor(elapsed / 1000);
  const passes = reviews.filter((r) => r.verdict === 'pass').length;
  const accuracy = Math.round((100 * passes) / reviews.length);
  return `real ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')} · ${accuracy}% first-attempt`;
}

function nextSessionLine(timeZone: string): string {
  const at = nextLocalMidnight(new Date(), timeZone);
  const label = new Intl.DateTimeFormat('en', {
    timeZone,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(at);
  return `next session opens at ${label}`;
}

function Dot({ verdict, progress, start }: { verdict: Verdict; progress: SharedValue<number>; start: number }) {
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [start, start + 0.04, start + 0.12], [0.15, 1, 0.7], Extrapolation.CLAMP),
  }));
  return <Animated.View style={[styles.dot, verdict === 'pass' ? styles.pass : styles.fail, style]} />;
}

// The pipeline seal: each dot flashes in turn, then `✔ exit 0` types on. ~1.2 s in total.
function Seal({ verdicts }: { verdicts: Verdict[] }) {
  const progress = useSharedValue(0);
  const [chars, setChars] = useState(0);

  useEffect(() => {
    progress.value = withTiming(1, { duration: durations.payoff, easing: Easing.linear });
  }, [progress]);

  useAnimatedReaction(
    () => Math.round(interpolate(progress.value, [TYPE_START, 1], [0, SEAL.length], Extrapolation.CLAMP)),
    (n, prev) => {
      if (n !== prev) runOnJS(setChars)(n);
    },
  );

  const step = verdicts.length > 0 ? DOTS_END / verdicts.length : 0;
  return (
    <View style={styles.seal}>
      <View style={styles.dots}>
        {verdicts.map((v, i) => (
          <Dot key={i} verdict={v} progress={progress} start={i * step} />
        ))}
      </View>
      <Text testID="seal" style={styles.sealText}>
        {SEAL.slice(0, chars)}
      </Text>
    </View>
  );
}

function StaticSeal({ verdicts }: { verdicts: Verdict[] }) {
  return (
    <View style={styles.seal}>
      <View style={styles.dots}>
        {verdicts.map((v, i) => (
          <View key={i} style={[styles.dot, v === 'pass' ? styles.pass : styles.fail]} />
        ))}
      </View>
      <Text testID="seal" style={styles.sealText}>
        {SEAL}
      </Text>
    </View>
  );
}

function Frame({ children, onProfile }: { children: ReactNode; onProfile?: () => void }) {
  return (
    <View style={styles.screen}>
      {onProfile && (
        <View style={styles.top}>
          <Avatar onPress={onProfile} />
        </View>
      )}
      {children}
    </View>
  );
}

export function Done({ localDay, timeZone, onProfile }: DoneProps) {
  const reduceMotion = useReducedMotion();
  const reviews = useMemo(() => getReviews(localDay), [localDay]);
  const verdicts = reviews.map((r) => r.verdict);
  return (
    <Frame onProfile={onProfile}>
      {reduceMotion ? <StaticSeal verdicts={verdicts} /> : <Seal verdicts={verdicts} />}
      <Text testID="summary" style={styles.summary}>
        {summary(reviews)}
      </Text>
      <Text style={styles.muted}>done for today</Text>
      <Text testID="next-session" style={styles.muted}>
        {nextSessionLine(timeZone)}
      </Text>
    </Frame>
  );
}

/** Spec edge case "Nothing to show": the active tracks have no due and no new cards. */
export function NothingDue({ timeZone, onProfile }: { timeZone: string; onProfile?: () => void }) {
  return (
    <Frame onProfile={onProfile}>
      <Text testID="nothing-due" style={styles.summary}>
        nothing due today
      </Text>
      <Text testID="next-session" style={styles.muted}>
        {nextSessionLine(timeZone)}
      </Text>
    </Frame>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas, justifyContent: 'center', padding: 24, gap: 12 },
  top: { position: 'absolute', top: 56, right: 20 },
  seal: { gap: 16, marginBottom: 12 },
  dots: { flexDirection: 'row', gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  pass: { backgroundColor: colors.accent },
  fail: { backgroundColor: colors.error },
  sealText: { fontFamily: fonts.monoSemiBold, fontSize: 20, lineHeight: 28, color: colors.accent, minHeight: 28 },
  summary: { fontFamily: fonts.mono, fontSize: 16, lineHeight: 24, color: colors.text },
  muted: { fontFamily: fonts.mono, fontSize: 14, lineHeight: 20, color: colors.textMuted },
});
