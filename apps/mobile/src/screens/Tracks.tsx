import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { GoalChoice } from '../components/GoalChoice';
import { addTrack, getActiveTracks, removeTrack, setGoal, type Goal } from '../db';
import { colors, fonts, ring } from '../theme';
import { MAX_TRACKS } from './Onboarding';

export interface TracksProps {
  /** The bundle's tracks; active rows for anything else (retired) are ignored. */
  bundleTracks: string[];
  onBack: () => void;
}

const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/** Track settings (FR-005). Writes only; today's built session is left alone (FR-006). */
export function Tracks({ bundleTracks, onBack }: TracksProps) {
  const read = () => getActiveTracks().filter((t) => bundleTracks.includes(t.track));
  const [active, setActive] = useState(read);
  const [adding, setAdding] = useState<string | null>(null);

  const changeGoal = (track: string, from: Goal, goal: Goal) => {
    if (goal === from) return;
    setGoal(track, goal, new Date(), zone());
    setActive(read());
  };
  const remove = (track: string) => {
    if (active.length <= 1) return;
    removeTrack(track, new Date(), zone());
    setActive(read());
  };
  const add = (track: string, goal: Goal) => {
    if (active.length >= MAX_TRACKS) return;
    addTrack(track, goal, new Date(), zone());
    setAdding(null);
    setActive(read());
  };

  const atCap = active.length >= MAX_TRACKS;
  const lastOne = active.length <= 1;
  const inactive = bundleTracks.filter((t) => !active.some((a) => a.track === t));

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Pressable testID="tracks-back" accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} hitSlop={8} style={styles.close}>
          <Text style={styles.closeText}>‹</Text>
        </Pressable>
        <Text style={styles.heading}>tracks</Text>
        <Text testID="active-count" style={styles.count}>
          {active.length} / {MAX_TRACKS}
        </Text>
      </View>
      <ScrollView contentContainerStyle={styles.body}>
        {active.map(({ track, goal }) => (
          <View key={track} testID={`active-${track}`} style={styles.block}>
            <View style={styles.blockHead}>
              <Text style={styles.trackName}>{track}</Text>
              <Pressable
                testID={`remove-${track}`}
                accessibilityRole="button"
                accessibilityState={{ disabled: lastOne }}
                disabled={lastOne}
                onPress={() => remove(track)}
                hitSlop={8}
              >
                <Text style={[styles.remove, lastOne && styles.removeOff]}>remove</Text>
              </Pressable>
            </View>
            <GoalChoice value={goal} onChange={(g) => changeGoal(track, goal, g)} />
          </View>
        ))}

        <Text style={styles.section}>add track</Text>
        {atCap ? (
          <Text testID="tracks-cap" style={styles.muted}>
            {MAX_TRACKS} / {MAX_TRACKS} active — remove one to add another
          </Text>
        ) : (
          inactive.map((track) => (
            <View key={track} style={styles.addBlock}>
              <Pressable
                testID={`add-${track}`}
                accessibilityRole="button"
                accessibilityState={{ expanded: adding === track }}
                onPress={() => setAdding(adding === track ? null : track)}
                style={[styles.addRow, adding === track && styles.addRowOn]}
              >
                <Text style={[styles.trackName, adding === track && styles.trackNameOn]}>{track}</Text>
                <Text style={styles.plus}>{adding === track ? '−' : '+'}</Text>
              </Pressable>
              {adding === track && (
                <View testID={`add-goal-${track}`}>
                  <GoalChoice value={null} onChange={(g) => add(track, g)} />
                </View>
              )}
            </View>
          ))
        )}
      </ScrollView>
      <View style={styles.footer}>
        <Text testID="tracks-note" style={styles.muted}>
          changes apply from tomorrow's session
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  header: { paddingTop: 56, paddingHorizontal: 20, paddingBottom: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  close: { ...ring, width: 36, height: 36, borderRadius: 4, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  closeText: { fontFamily: fonts.sans, fontSize: 20, lineHeight: 24, color: colors.textMuted },
  heading: { flex: 1, fontFamily: fonts.sansSemiBold, fontSize: 17, lineHeight: 24, color: colors.text },
  count: { fontFamily: fonts.mono, fontSize: 14, lineHeight: 20, color: colors.textMuted },
  body: { paddingHorizontal: 20, paddingBottom: 24, gap: 16 },
  block: { ...ring, borderRadius: 8, backgroundColor: colors.surface, padding: 12, gap: 10 },
  blockHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  trackName: { fontFamily: fonts.mono, fontSize: 15, lineHeight: 22, color: colors.text },
  trackNameOn: { color: colors.accent },
  remove: { fontFamily: fonts.mono, fontSize: 13, lineHeight: 18, color: colors.error },
  removeOff: { color: colors.textMuted, opacity: 0.5 },
  section: { fontFamily: fonts.mono, fontSize: 12, lineHeight: 16, color: colors.textMuted, marginTop: 8 },
  addBlock: { gap: 8 },
  addRow: { ...ring, flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 12, paddingHorizontal: 12, borderRadius: 6 },
  addRowOn: { borderColor: colors.accent },
  plus: { fontFamily: fonts.mono, fontSize: 15, lineHeight: 22, color: colors.textMuted },
  footer: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 32, borderTopWidth: 1, borderTopColor: colors.hairline },
  muted: { fontFamily: fonts.mono, fontSize: 13, lineHeight: 18, color: colors.textMuted },
});
