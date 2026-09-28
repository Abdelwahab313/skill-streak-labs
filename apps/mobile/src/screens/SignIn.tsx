import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { sendEmailCode, signInWithApple, signInWithGoogle, verifyEmailCode } from '../auth';
import { colors, fonts, ring } from '../theme';

export interface SignInProps {
  /** Runs after the provider signs in; a throw shows an error and keeps the learner here. */
  onSignedIn: () => void | Promise<void>;
  /** `not now`: back to where the learner came from; nothing is saved. */
  onDismiss: () => void;
}

/** Account sign-in (FR-001): Apple on iOS, Google, or a one-time code by email. */
export function SignIn({ onSignedIn, onDismiss }: SignInProps) {
  const [step, setStep] = useState<'choose' | 'code'>('choose');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const attempt = async (work: () => Promise<boolean | void>, failure: string) => {
    if (busy) return false;
    setBusy(true);
    setError(null);
    try {
      const result = await work();
      if (result !== false) return result;
    } catch {
      setError(failure);
    } finally {
      setBusy(false);
    }
    return false;
  };

  const social = (signIn: () => Promise<boolean>) =>
    attempt(async () => {
      if (!(await signIn())) return false;
      await onSignedIn();
    }, 'sign-in failed, try again');

  const send = async () => {
    const address = email.trim();
    if (!address) return;
    if ((await attempt(() => sendEmailCode(address), 'could not send the code, check the address')) === false) return;
    setEmail(address);
    setStep('code');
  };

  const verify = async () => {
    if ((await attempt(() => verifyEmailCode(email, code.trim()), 'that code did not work, check it or send a new one')) === false) return;
    await attempt(async () => onSignedIn(), 'the server did not answer, send a new code and try again');
  };

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.heading}>keep your streak safe</Text>
        <Text style={styles.sub}>an account backs up your progress and moves it to a new phone</Text>
      </View>

      <View style={styles.body}>
        {step === 'choose' ? (
          <>
            {Platform.OS === 'ios' && (
              <Pressable testID="signin-apple" accessibilityRole="button" onPress={() => social(signInWithApple)} style={styles.button}>
                <Text style={styles.buttonText}>continue with apple</Text>
              </Pressable>
            )}
            <Pressable testID="signin-google" accessibilityRole="button" onPress={() => social(signInWithGoogle)} style={styles.button}>
              <Text style={styles.buttonText}>continue with google</Text>
            </Pressable>

            <Text style={styles.or}>or by email</Text>
            <TextInput
              testID="signin-email"
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              style={styles.input}
            />
            <Pressable testID="signin-send" accessibilityRole="button" onPress={send} style={[styles.button, styles.primary]}>
              <Text style={[styles.buttonText, styles.primaryText]}>send code</Text>
            </Pressable>
          </>
        ) : (
          <>
            <Text style={styles.sub}>
              code sent to <Text style={styles.email}>{email}</Text>
            </Text>
            <TextInput
              testID="signin-code"
              value={code}
              onChangeText={setCode}
              placeholder="6-digit code"
              placeholderTextColor={colors.textMuted}
              keyboardType="number-pad"
              autoComplete="one-time-code"
              maxLength={6}
              style={[styles.input, styles.codeInput]}
            />
            <Pressable testID="signin-verify" accessibilityRole="button" onPress={verify} style={[styles.button, styles.primary]}>
              <Text style={[styles.buttonText, styles.primaryText]}>sign in</Text>
            </Pressable>
            <Pressable testID="signin-change-email" accessibilityRole="button" onPress={() => { setStep('choose'); setCode(''); setError(null); }} style={styles.link}>
              <Text style={styles.linkText}>use another email</Text>
            </Pressable>
          </>
        )}
        {error && (
          <Text testID="signin-error" style={styles.error}>
            {error}
          </Text>
        )}
      </View>

      <View style={styles.footer}>
        <Pressable testID="signin-not-now" accessibilityRole="button" onPress={onDismiss} style={styles.link}>
          <Text style={styles.linkText}>not now</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  header: { paddingTop: 56, paddingHorizontal: 20, paddingBottom: 20, gap: 6 },
  heading: { fontFamily: fonts.sansSemiBold, fontSize: 20, lineHeight: 28, color: colors.text },
  sub: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, color: colors.textMuted },
  email: { fontFamily: fonts.mono, color: colors.text },
  body: { flex: 1, paddingHorizontal: 20, gap: 10 },
  button: { ...ring, paddingVertical: 14, borderRadius: 6, alignItems: 'center', backgroundColor: colors.surface },
  buttonText: { fontFamily: fonts.mono, fontSize: 15, lineHeight: 20, color: colors.text },
  primary: { borderColor: colors.accent, backgroundColor: colors.canvas },
  primaryText: { fontFamily: fonts.monoSemiBold, color: colors.accent },
  or: { fontFamily: fonts.mono, fontSize: 13, lineHeight: 18, color: colors.textMuted, marginTop: 14 },
  input: { ...ring, borderRadius: 6, paddingVertical: 12, paddingHorizontal: 12, fontFamily: fonts.mono, fontSize: 15, color: colors.text, backgroundColor: colors.surface },
  codeInput: { fontSize: 20, letterSpacing: 6 },
  error: { fontFamily: fonts.mono, fontSize: 13, lineHeight: 18, color: colors.error },
  link: { alignSelf: 'flex-start', paddingVertical: 6 },
  linkText: { fontFamily: fonts.mono, fontSize: 14, lineHeight: 20, color: colors.textMuted },
  footer: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 32, borderTopWidth: 1, borderTopColor: colors.hairline },
});
