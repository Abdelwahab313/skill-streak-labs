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
import { formatElapsed, nextSessionAt, payoffTimeline, summary, useCopy } from 'app';
import type { Verdict } from 'core';
import { Avatar } from '../components/Avatar';
import { getReviews } from '../db';
import { colors, radius, space, typeStyle } from '../theme';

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
  const { t, labelFont } = useCopy();
  const s = useMemo(() => summary(getReviews(localDay)), [localDay]);
  const seal = t('done.seal');
  return (
    <Frame onProfile={onProfile}>
      {reduceMotion ? <StaticSeal verdicts={s.verdicts} text={seal} /> : <Seal verdicts={s.verdicts} text={seal} />}
      <Text testID="summary" style={[typeStyle('summary', labelFont), styles.summary]}>
        {t('done.summary', { time: formatElapsed(s.elapsedSeconds), accuracy: s.accuracyPct })}
      </Text>
      <Text style={[typeStyle('meta', labelFont), styles.muted]}>{t('done.today')}</Text>
      <Text testID="next-session" style={[typeStyle('meta', labelFont), styles.muted]}>
        {t('done.next', { time: nextSessionLabel(timeZone) })}
      </Text>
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
  screen: { flex: 1, backgroundColor: colors.canvas, justifyContent: 'center', padding: space[9], gap: space[5] },
  top: { position: 'absolute', top: space[12], right: space[8] },
  seal: { gap: space[7], marginBottom: space[5] },
  dots: { flexDirection: 'row', gap: space[2] },
  dot: { width: 10, height: 10, borderRadius: radius.dot },
  pass: { backgroundColor: colors.accent },
  fail: { backgroundColor: colors.error },
  sealText: { ...typeStyle('seal'), color: colors.accent, minHeight: 28 },
  summary: { color: colors.text },
  muted: { color: colors.textMuted },
});
