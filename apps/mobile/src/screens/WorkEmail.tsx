import { StyleSheet, Text, TextInput, View } from 'react-native';
import { useCopy, useWorkEmail } from 'app';
import * as auth from '../auth';
import { Button } from '../components/Button';
import * as db from '../db';
import { colors, radius, ring, space, typeStyle } from '../theme';

export interface WorkEmailProps {
  /** Opened from the Account row: the second button reads `action.back` (FR-012). */
  fromAccount?: boolean;
  /** Saved or skipped; the client returns to where the learner came from. */
  onDone: () => void;
}

/** 006 FR-009–FR-012: one field, save, skip. A renderer of `useWorkEmail`; only the domain leaves it. */
export function WorkEmail({ fromAccount, onDone }: WorkEmailProps) {
  const flow = useWorkEmail({ ports: { storage: db, auth }, onDone });
  const { t, labelFont } = useCopy();

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.heading}>{t('work.title')}</Text>
        <Text style={styles.sub}>{t('work.reason')}</Text>
      </View>

      <View style={styles.body}>
        <TextInput
          testID="work-email"
          value={flow.email}
          onChangeText={flow.setEmail}
          placeholder={t('work.placeholder')}
          placeholderTextColor={colors.textMuted}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          keyboardType="email-address"
          style={styles.input}
        />
        <Button testID="work-save" label={t('work.save')} primary block onPress={flow.save} />
        <Button testID="work-skip" label={t(fromAccount ? 'action.back' : 'work.skip')} block onPress={flow.skip} />
        {flow.error && (
          <Text testID="work-error" style={[typeStyle('small', labelFont), styles.error]}>
            {t(flow.error)}
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  header: { paddingTop: space[12], paddingHorizontal: space[8], paddingBottom: space[8], gap: space[2] },
  heading: { ...typeStyle('display'), color: colors.text },
  sub: { ...typeStyle('meaning'), color: colors.textMuted },
  body: { flex: 1, paddingHorizontal: space[8], gap: space[4] },
  input: { ...ring, borderRadius: radius.md, paddingVertical: space[5], paddingHorizontal: space[5], ...typeStyle('row'), color: colors.text, backgroundColor: colors.surface },
  error: { color: colors.error },
});
