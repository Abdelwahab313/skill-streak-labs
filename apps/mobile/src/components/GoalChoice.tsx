import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Goal } from '../db';
import { colors, fonts, ring } from '../theme';

// Copy from CONTEXT.md, Goal.
const GOALS: { goal: Goal; meaning: string }[] = [
  { goal: 'learn', meaning: 'new to me' },
  { goal: 'refresh', meaning: 'knew it once, decayed' },
  { goal: 'polish', meaning: 'use it daily, keep it sharp' },
];

export interface GoalChoiceProps {
  /** `null` until the learner picks; nothing is preselected (FR-003). */
  value: Goal | null;
  onChange: (goal: Goal) => void;
}

export function GoalChoice({ value, onChange }: GoalChoiceProps) {
  return (
    <View style={styles.list}>
      {GOALS.map(({ goal, meaning }) => (
        <Pressable
          key={goal}
          testID={`goal-${goal}`}
          accessibilityRole="radio"
          accessibilityState={{ selected: value === goal }}
          onPress={() => onChange(goal)}
          style={[styles.row, value === goal && styles.selected]}
        >
          <Text style={[styles.goal, value === goal && styles.goalSelected]}>{goal}</Text>
          <Text style={styles.meaning}>{meaning}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 6 },
  row: { ...ring, flexDirection: 'row', alignItems: 'baseline', gap: 12, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 6 },
  selected: { borderColor: colors.accent },
  goal: { fontFamily: fonts.mono, fontSize: 14, lineHeight: 20, color: colors.text, width: 64 },
  goalSelected: { color: colors.accent },
  meaning: { flex: 1, fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, color: colors.textMuted },
});
