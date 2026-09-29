import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useCopy, useSignIn } from 'app';
import * as auth from '../auth';
import { Button } from '../components/Button';
import { colors, radius, ring, space, typeStyle } from '../theme';

export interface SignInProps {
  /** Runs after the provider signs in; a throw shows an error and keeps the learner here. */
  onSignedIn: () => void | Promise<void>;
  /** `not now`: back to where the learner came from; nothing is saved. */
  onDismiss: () => void;
}

/** Account sign-in (003 FR-001), a renderer of `useSignIn`; the methods come from the auth port. */
export function SignIn({ onSignedIn, onDismiss }: SignInProps) {
  const flow = useSignIn({ ports: { auth }, onSignedIn });
  const { t, labelFont } = useCopy();
  const { state, methods } = flow;

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.heading}>{t('signin.title')}</Text>
        <Text style={styles.sub}>{t('signin.sub')}</Text>
      </View>

      <View style={styles.body}>
        {state.step === 'choose' ? (
          <>
            {methods.includes('apple') && <Button testID="signin-apple" label={t('signin.apple')} block onPress={() => flow.social('apple')} />}
            {methods.includes('google') && <Button testID="signin-google" label={t('signin.google')} block onPress={() => flow.social('google')} />}
            {methods.includes('email') && (
              <>
                <Text style={styles.or}>{t('signin.orEmail')}</Text>
                <TextInput
                  testID="signin-email"
                  value={state.email}
                  onChangeText={flow.setEmail}
                  placeholder={t('field.emailPlaceholder')}
                  placeholderTextColor={colors.textMuted}
                  autoCapitalize="none"
                  autoComplete="email"
                  keyboardType="email-address"
                  style={styles.input}
                />
                <Button testID="signin-send" label={t('action.sendCode')} primary block onPress={flow.send} />
              </>
            )}
          </>
        ) : (
          <>
            <Text style={styles.sub}>
              {t('signin.codeSent', { email: '' })}
              <Text style={[typeStyle('meta', labelFont), styles.email]}>{state.email}</Text>
            </Text>
            <TextInput
              testID="signin-code"
              value={state.code}
              onChangeText={flow.setCode}
              placeholder={t('signin.codePlaceholder')}
              placeholderTextColor={colors.textMuted}
              keyboardType="number-pad"
              autoComplete="one-time-code"
              maxLength={6}
              style={[styles.input, styles.codeInput]}
            />
            <Button testID="signin-verify" label={t('action.signIn')} primary block onPress={flow.verify} />
            <Pressable testID="signin-change-email" accessibilityRole="button" onPress={flow.otherEmail} style={styles.link}>
              <Text style={styles.linkText}>{t('signin.otherEmail')}</Text>
            </Pressable>
          </>
        )}
        {state.error && (
          <Text testID="signin-error" style={styles.error}>
            {t(state.error)}
          </Text>
        )}
      </View>

      <View style={styles.footer}>
        <Pressable testID="signin-not-now" accessibilityRole="button" onPress={onDismiss} style={styles.link}>
          <Text style={styles.linkText}>{t('action.notNow')}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  header: { paddingTop: space[12], paddingHorizontal: space[8], paddingBottom: space[8], gap: space[2] },
  heading: { ...typeStyle('display'), color: colors.text },
  sub: { ...typeStyle('meaning'), color: colors.textMuted },
  email: { color: colors.text },
  body: { flex: 1, paddingHorizontal: space[8], gap: space[4] },
  or: { ...typeStyle('small'), color: colors.textMuted, marginTop: space[6] },
  input: { ...ring, borderRadius: radius.md, paddingVertical: space[5], paddingHorizontal: space[5], ...typeStyle('row'), color: colors.text, backgroundColor: colors.surface },
  codeInput: typeStyle('codeEntry'),
  error: { ...typeStyle('small'), color: colors.error },
  link: { alignSelf: 'flex-start', paddingVertical: space[2] },
  linkText: { ...typeStyle('meta'), color: colors.textMuted },
  footer: { paddingHorizontal: space[8], paddingTop: space[3], paddingBottom: space[10], borderTopWidth: 1, borderTopColor: colors.hairline },
});
