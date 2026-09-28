import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { GoalChoice } from '../components/GoalChoice';
import type { Goal } from '../db';
import { colors, fonts, ring } from '../theme';

export const MAX_TRACKS = 3;

export interface Pick {
  track: string;
  goal: Goal;
}

export interface OnboardingProps {
  /** Pickable tracks: the bundle's tracks (FR-002). */
  tracks: string[];
  /** Called once with every pick, in pick order. Nothing is saved before this (spec edge case). */
  onConfirm: (picks: Pick[]) => void;
  /** US3: a learner with an account restores it instead of picking again. */
  onSignIn?: () => void;
}

export function Onboarding({ tracks, onConfirm, onSignIn }: OnboardingProps) {
  const [picked, setPicked] = useState<string[]>([]);
  const [atCap, setAtCap] = useState(false);
  const [step, setStep] = useState<'tracks' | 'goals'>('tracks');
  const [goals, setGoals] = useState<Record<string, Goal>>({});

  const toggle = (track: string) => {
    if (picked.includes(track)) {
      setPicked(picked.filter((t) => t !== track));
      setAtCap(false);
    } else if (picked.length >= MAX_TRACKS) {
      setAtCap(true);
    } else {
      setPicked([...picked, track]);
    }
  };

  if (step === 'tracks') {
    return (
      <View style={styles.screen}>
        <View style={styles.header}>
          <Text style={styles.heading}>pick your tracks</Text>
          <Text testID="pick-count" style={styles.count}>
            {picked.length} / {MAX_TRACKS}
          </Text>
        </View>
        <ScrollView contentContainerStyle={styles.list}>
          {tracks.map((track) => {
            const on = picked.includes(track);
            return (
              <Pressable
                key={track}
                testID={`track-${track}`}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                onPress={() => toggle(track)}
                style={[styles.track, on && styles.trackOn]}
              >
                <Text style={[styles.trackName, on && styles.trackNameOn]}>{track}</Text>
                {on && <Text style={styles.order}>{picked.indexOf(track) + 1}</Text>}
              </Pressable>
            );
          })}
        </ScrollView>
        <View style={styles.footer}>
          {atCap && (
            <Text testID="cap" style={styles.cap}>
              max {MAX_TRACKS} tracks
            </Text>
          )}
          <Pressable
            testID="continue"
            accessibilityRole="button"
            accessibilityState={{ disabled: picked.length === 0 }}
            disabled={picked.length === 0}
            onPress={() => setStep('goals')}
            style={[styles.button, picked.length === 0 && styles.buttonOff]}
          >
            <Text style={[styles.buttonText, picked.length === 0 && styles.buttonTextOff]}>continue</Text>
          </Pressable>
          {onSignIn && (
            <Pressable testID="onboarding-signin" accessibilityRole="button" onPress={onSignIn} style={styles.back}>
              <Text style={styles.backText}>have an account? sign in</Text>
            </Pressable>
          )}
        </View>
      </View>
    );
  }

  const ready = picked.every((t) => goals[t] !== undefined);
  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.heading}>set a goal for each</Text>
      </View>
      <ScrollView contentContainerStyle={styles.goals}>
        {picked.map((track) => (
          <View key={track} testID={`goals-${track}`} style={styles.goalBlock}>
            <Text style={styles.trackName}>{track}</Text>
            <GoalChoice value={goals[track] ?? null} onChange={(goal) => setGoals({ ...goals, [track]: goal })} />
          </View>
        ))}
      </ScrollView>
      <View style={styles.footer}>
        <Pressable testID="back" accessibilityRole="button" onPress={() => setStep('tracks')} style={styles.back}>
          <Text style={styles.backText}>back</Text>
        </Pressable>
        <Pressable
          testID="confirm"
          accessibilityRole="button"
          accessibilityState={{ disabled: !ready }}
          disabled={!ready}
          onPress={() => onConfirm(picked.map((track) => ({ track, goal: goals[track]! })))}
          style={[styles.button, !ready && styles.buttonOff]}
        >
          <Text style={[styles.buttonText, !ready && styles.buttonTextOff]}>start today's session</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  header: { paddingTop: 56, paddingHorizontal: 20, paddingBottom: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  heading: { fontFamily: fonts.sansSemiBold, fontSize: 20, lineHeight: 28, color: colors.text },
  count: { fontFamily: fonts.mono, fontSize: 14, lineHeight: 20, color: colors.textMuted },
  list: { paddingHorizontal: 20, paddingBottom: 12, gap: 6 },
  track: { ...ring, flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 12, paddingHorizontal: 12, borderRadius: 6 },
  trackOn: { borderColor: colors.accent },
  trackName: { fontFamily: fonts.mono, fontSize: 15, lineHeight: 22, color: colors.text },
  trackNameOn: { color: colors.accent },
  order: { fontFamily: fonts.mono, fontSize: 13, lineHeight: 22, color: colors.accent },
  goals: { paddingHorizontal: 20, paddingBottom: 12, gap: 20 },
  goalBlock: { gap: 8 },
  footer: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 32, gap: 10, borderTopWidth: 1, borderTopColor: colors.hairline },
  cap: { fontFamily: fonts.mono, fontSize: 13, lineHeight: 18, color: colors.textMuted },
  button: { ...ring, borderColor: colors.accent, paddingVertical: 14, borderRadius: 6, alignItems: 'center' },
  buttonOff: { borderColor: colors.hairline },
  buttonText: { fontFamily: fonts.monoSemiBold, fontSize: 15, lineHeight: 20, color: colors.accent },
  buttonTextOff: { color: colors.textMuted },
  back: { alignSelf: 'flex-start', paddingVertical: 4 },
  backText: { fontFamily: fonts.mono, fontSize: 14, lineHeight: 20, color: colors.textMuted },
});
