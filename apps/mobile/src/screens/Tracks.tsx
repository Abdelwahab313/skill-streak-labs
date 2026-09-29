import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MAX_TRACKS, useCopy, useTracks } from 'app';
import { GoalChoice } from '../components/GoalChoice';
import { clock } from '../clock';
import * as db from '../db';
import { colors, radius, ring, space, typeStyle } from '../theme';

export interface TracksProps {
  /** The bundle's tracks; active rows for anything else (retired) are ignored. */
  bundleTracks: string[];
  onBack: () => void;
}

/** Track settings (002 FR-005), a renderer of `useTracks`. Today's built session is left alone (002 FR-006). */
export function Tracks({ bundleTracks, onBack }: TracksProps) {
  const flow = useTracks({ bundleTracks, ports: { storage: db, clock } });
  const { t, labelFont } = useCopy();
  const { active, inactive, adding, atCap, lastOne } = flow;
  const rowText = typeStyle('row', labelFont);

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Pressable testID="tracks-back" accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} hitSlop={8} style={styles.close}>
          <Text style={styles.closeText}>{t('glyph.back')}</Text>
        </Pressable>
        <Text style={styles.heading}>{t('tracks.title')}</Text>
        <Text testID="active-count" style={styles.count}>
          {active.length} / {MAX_TRACKS}
        </Text>
      </View>
      <ScrollView contentContainerStyle={styles.body}>
        {active.map(({ track, goal }) => (
          <View key={track} testID={`active-${track}`} style={styles.block}>
            <View style={styles.blockHead}>
              <Text style={[rowText, styles.trackName]}>{track}</Text>
              <Pressable
                testID={`remove-${track}`}
                accessibilityRole="button"
                accessibilityState={{ disabled: lastOne }}
                disabled={lastOne}
                onPress={() => flow.remove(track)}
                hitSlop={8}
              >
                <Text style={[styles.remove, lastOne && styles.removeOff]}>{t('action.remove')}</Text>
              </Pressable>
            </View>
            <GoalChoice value={goal} onChange={(g) => flow.changeGoal(track, g)} />
          </View>
        ))}

        <Text style={styles.section}>{t('tracks.add')}</Text>
        {atCap ? (
          <Text testID="tracks-cap" style={styles.muted}>
            {t('tracks.cap', { n: MAX_TRACKS })}
          </Text>
        ) : (
          inactive.map((track) => (
            <View key={track} style={styles.addBlock}>
              <Pressable
                testID={`add-${track}`}
                accessibilityRole="button"
                accessibilityState={{ expanded: adding === track }}
                onPress={() => flow.toggleAdding(track)}
                style={[styles.addRow, adding === track && styles.addRowOn]}
              >
                <Text style={[rowText, styles.trackName, adding === track && styles.trackNameOn]}>{track}</Text>
                <Text style={styles.plus}>{adding === track ? t('glyph.collapse') : t('glyph.add')}</Text>
              </Pressable>
              {adding === track && (
                <View testID={`add-goal-${track}`}>
                  <GoalChoice value={null} onChange={(g) => flow.add(track, g)} />
                </View>
              )}
            </View>
          ))
        )}
      </ScrollView>
      <View style={styles.footer}>
        <Text testID="tracks-note" style={styles.muted}>
          {t('tracks.note')}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  header: { paddingTop: space[12], paddingHorizontal: space[8], paddingBottom: space[6], flexDirection: 'row', alignItems: 'center', gap: space[5] },
  close: { ...ring, width: 36, height: 36, borderRadius: radius.sm, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  closeText: { ...typeStyle('display'), fontFamily: 'Inter_400Regular', lineHeight: 24, color: colors.textMuted },
  heading: { flex: 1, ...typeStyle('title'), color: colors.text },
  count: { ...typeStyle('meta'), color: colors.textMuted },
  body: { paddingHorizontal: space[8], paddingBottom: space[9], gap: space[7] },
  block: { ...ring, borderRadius: radius.lg, backgroundColor: colors.surface, padding: space[5], gap: space[4] },
  blockHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  trackName: { color: colors.text },
  trackNameOn: { color: colors.accent },
  remove: { ...typeStyle('small'), color: colors.error },
  removeOff: { color: colors.textMuted, opacity: 0.5 },
  section: { ...typeStyle('section'), color: colors.textMuted, marginTop: space[3] },
  addBlock: { gap: space[3] },
  addRow: { ...ring, flexDirection: 'row', justifyContent: 'space-between', paddingVertical: space[5], paddingHorizontal: space[5], borderRadius: radius.md },
  addRowOn: { borderColor: colors.accent },
  plus: { ...typeStyle('row'), color: colors.textMuted },
  footer: { paddingHorizontal: space[8], paddingTop: space[4], paddingBottom: space[10], borderTopWidth: 1, borderTopColor: colors.hairline },
  muted: { ...typeStyle('small'), color: colors.textMuted },
});
