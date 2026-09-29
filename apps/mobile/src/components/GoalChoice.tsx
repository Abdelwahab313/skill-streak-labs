import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useCopy, type CopyKey } from 'app';
import type { Goal } from 'core';
import { colors, radius, ring, space, typeStyle } from '../theme';

// Copy from CONTEXT.md, Goal, through the skin's copy map.
const GOALS: { goal: Goal; label: CopyKey; meaning: CopyKey }[] = [
  { goal: 'learn', label: 'goal.learn', meaning: 'goal.learnMeaning' },
  { goal: 'refresh', label: 'goal.refresh', meaning: 'goal.refreshMeaning' },
  { goal: 'polish', label: 'goal.polish', meaning: 'goal.polishMeaning' },
];

export interface GoalChoiceProps {
  /** `null` until the learner picks; nothing is preselected (002 FR-003). */
  value: Goal | null;
  onChange: (goal: Goal) => void;
}

export function GoalChoice({ value, onChange }: GoalChoiceProps) {
  const { t, labelFont } = useCopy();
  return (
    <View style={styles.list}>
      {GOALS.map(({ goal, label, meaning }) => (
        <Pressable
          key={goal}
          testID={`goal-${goal}`}
          accessibilityRole="radio"
          accessibilityState={{ selected: value === goal }}
          onPress={() => onChange(goal)}
          style={[styles.row, value === goal && styles.selected]}
        >
          <Text style={[typeStyle('meta', labelFont), styles.goal, value === goal && styles.goalSelected]}>{t(label)}</Text>
          <Text style={styles.meaning}>{t(meaning)}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: space[2] },
  row: { ...ring, flexDirection: 'row', alignItems: 'baseline', gap: space[5], paddingVertical: space[4], paddingHorizontal: space[5], borderRadius: radius.md },
  selected: { borderColor: colors.accent },
  goal: { color: colors.text, width: 64 },
  goalSelected: { color: colors.accent },
  meaning: { flex: 1, ...typeStyle('meaning'), color: colors.textMuted },
});
