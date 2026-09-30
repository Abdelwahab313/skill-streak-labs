import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAccount, useCopy } from 'app';
import * as analytics from '../analytics';
import * as auth from '../auth';
import { Button } from '../components/Button';
import * as db from '../db';
import * as sync from '../sync';
import { colors, radius, ring, space, typeStyle } from '../theme';

export interface AccountProps {
  email: string;
  onBack: () => void;
  /** Signed out; everything on the phone stays (003 FR-006). */
  onSignedOut: () => void;
  /** Account and local data gone; the app starts over at onboarding. */
  onDeleted: () => void;
  /** Opens the work-email step to add or change the stored domain (006 FR-012). */
  onWorkEmail: () => void;
}

/** 003 FR-006, US4: sign out (local data kept) or delete the account (two steps). A renderer of `useAccount`. */
export function Account({ email, onBack, onSignedOut, onDeleted, onWorkEmail }: AccountProps) {
  const flow = useAccount({ ports: { storage: db, auth, network: sync, analytics }, onSignedOut, onDeleted });
  const { t, labelFont } = useCopy();
  const { unsynced, confirmDelete, error } = flow;

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Pressable testID="account-back" accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} hitSlop={8} style={styles.close}>
          <Text style={styles.closeText}>{t('glyph.back')}</Text>
        </Pressable>
        <Text style={styles.heading}>{t('account.title')}</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.sub}>{t('account.signedInAs')}</Text>
        <Text testID="account-email" style={[typeStyle('row', labelFont), styles.email]}>
          {email}
        </Text>
      </View>

      <Pressable testID="account-work" accessibilityRole="button" onPress={onWorkEmail} style={[styles.card, styles.workRow]}>
        <Text style={styles.sub}>{t('account.work')}</Text>
        <Text style={[typeStyle('row', labelFont), styles.email]}>{db.getKv('work_domain') ?? t('account.workNone')}</Text>
      </Pressable>

      <View style={styles.actions}>
        {unsynced === null ? (
          <Button testID="sign-out" label={t('action.signOut')} block onPress={flow.signOut} />
        ) : (
          <View style={styles.warn}>
            <Text testID="unsynced" style={styles.warnText}>
              {t('account.unsynced', { n: unsynced, unit: t(unsynced === 1 ? 'account.changeIs' : 'account.changesAre') })}
            </Text>
            <Button testID="sign-out-anyway" label={t('action.signOutAnyway')} block onPress={flow.signOutAnyway} />
          </View>
        )}

        {!confirmDelete ? (
          <Pressable testID="delete-account" accessibilityRole="button" onPress={flow.askDelete} style={styles.link}>
            <Text style={[typeStyle('meta', labelFont), styles.danger]}>{t('action.deleteAccount')}</Text>
          </Pressable>
        ) : (
          <View style={styles.warn}>
            <Text style={styles.warnText}>{t('account.deleteWarn')}</Text>
            <Button testID="delete-account-confirm" label={t('action.deleteEverything')} tone="fail" block onPress={flow.deleteForGood} style={styles.dangerButton} />
            <Pressable testID="delete-account-cancel" accessibilityRole="button" onPress={flow.cancelDelete} style={styles.link}>
              <Text style={styles.linkText}>{t('action.keepAccount')}</Text>
            </Pressable>
          </View>
        )}

        {error && (
          <Text testID="account-error" style={styles.error}>
            {t(error)}
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  header: { paddingTop: space[12], paddingHorizontal: space[8], paddingBottom: space[6], flexDirection: 'row', alignItems: 'center', gap: space[5] },
  close: { ...ring, width: 36, height: 36, borderRadius: radius.sm, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  closeText: { ...typeStyle('display'), fontFamily: 'Inter_400Regular', lineHeight: 24, color: colors.textMuted },
  heading: { ...typeStyle('title'), color: colors.text },
  card: { ...ring, marginHorizontal: space[8], borderRadius: radius.lg, backgroundColor: colors.surface, padding: space[7], gap: space[0] },
  workRow: { marginTop: space[4] },
  sub: { ...typeStyle('caption'), color: colors.textMuted },
  email: { color: colors.text },
  actions: { paddingHorizontal: space[8], paddingTop: space[8], gap: space[6] },
  warn: { gap: space[4] },
  warnText: { ...typeStyle('meaning'), color: colors.textMuted },
  link: { alignSelf: 'flex-start', paddingVertical: space[2] },
  linkText: { ...typeStyle('meta'), color: colors.textMuted },
  danger: { color: colors.error },
  dangerButton: { borderColor: colors.error },
  error: { ...typeStyle('small'), color: colors.error },
});
