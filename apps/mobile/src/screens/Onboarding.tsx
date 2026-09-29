import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MAX_TRACKS, useCopy, useOnboarding } from 'app';
import { GoalChoice } from '../components/GoalChoice';
import { Button } from '../components/Button';
import { clock } from '../clock';
import * as db from '../db';
import { colors, radius, ring, space, typeStyle } from '../theme';

export { MAX_TRACKS };

export interface OnboardingProps {
  /** Pickable tracks: the bundle's tracks (002 FR-002). */
  tracks: string[];
  /** Called after the picks are stored. Nothing is saved before confirm (002 edge case). */
  onConfirmed: () => void;
  /** 003 US3: a learner with an account restores it instead of picking again. */
  onSignIn?: () => void;
}

// A renderer of `useOnboarding` (011 FR-018): the flow owns picks, the cap, goals and confirm.
export function Onboarding({ tracks, onConfirmed, onSignIn }: OnboardingProps) {
  const flow = useOnboarding({ ports: { storage: db, clock }, onConfirmed });
  const { t, labelFont } = useCopy();
  const { picked, atCap, goals, step } = flow.state;
  const rowText = typeStyle('row', labelFont);

  if (step === 'tracks') {
    return (
      <View style={styles.screen}>
        <View style={styles.header}>
          <Text style={styles.heading}>{t('onboarding.pick')}</Text>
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
                onPress={() => flow.toggle(track)}
                style={[styles.track, on && styles.trackOn]}
              >
                <Text style={[rowText, styles.trackName, on && styles.trackNameOn]}>{track}</Text>
                {on && <Text style={styles.order}>{picked.indexOf(track) + 1}</Text>}
              </Pressable>
            );
          })}
        </ScrollView>
        <View style={styles.footer}>
          {atCap && (
            <Text testID="cap" style={styles.cap}>
              {t('onboarding.cap', { n: MAX_TRACKS })}
            </Text>
          )}
          <Button testID="continue" label={t('action.continue')} primary block disabled={picked.length === 0} onPress={flow.next} />
          {onSignIn && (
            <Pressable testID="onboarding-signin" accessibilityRole="button" onPress={onSignIn} style={styles.back}>
              <Text style={styles.backText}>{t('onboarding.haveAccount')}</Text>
            </Pressable>
          )}
        </View>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.heading}>{t('onboarding.goals')}</Text>
      </View>
      <ScrollView contentContainerStyle={styles.goals}>
        {picked.map((track) => (
          <View key={track} testID={`goals-${track}`} style={styles.goalBlock}>
            <Text style={[rowText, styles.trackName]}>{track}</Text>
            <GoalChoice value={goals[track] ?? null} onChange={(goal) => flow.setGoal(track, goal)} />
          </View>
        ))}
      </ScrollView>
      <View style={styles.footer}>
        <Pressable testID="back" accessibilityRole="button" onPress={flow.back} style={styles.back}>
          <Text style={styles.backText}>{t('action.back')}</Text>
        </Pressable>
        <Button testID="confirm" label={t('action.startSession')} primary block disabled={!flow.ready} onPress={flow.confirm} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  header: { paddingTop: space[12], paddingHorizontal: space[8], paddingBottom: space[5], flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  heading: { ...typeStyle('display'), color: colors.text },
  count: { ...typeStyle('meta'), color: colors.textMuted },
  list: { paddingHorizontal: space[8], paddingBottom: space[5], gap: space[2] },
  track: { ...ring, flexDirection: 'row', justifyContent: 'space-between', paddingVertical: space[5], paddingHorizontal: space[5], borderRadius: radius.md },
  trackOn: { borderColor: colors.accent },
  trackName: { color: colors.text },
  trackNameOn: { color: colors.accent },
  order: { ...typeStyle('small'), lineHeight: 22, color: colors.accent },
  goals: { paddingHorizontal: space[8], paddingBottom: space[5], gap: space[8] },
  goalBlock: { gap: space[3] },
  footer: { paddingHorizontal: space[8], paddingTop: space[3], paddingBottom: space[10], gap: space[4], borderTopWidth: 1, borderTopColor: colors.hairline },
  cap: { ...typeStyle('small'), color: colors.textMuted },
  back: { alignSelf: 'flex-start', paddingVertical: space[1] },
  backText: { ...typeStyle('meta'), color: colors.textMuted },
});
