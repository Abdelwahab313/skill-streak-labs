import { useEffect, useMemo, useRef, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { SkinContext, pickDayScreen, readStreak, signInPromptDue, useAfterSignIn, useAppView, useCopy, useSkin, workEmailDue, type Me } from 'app';
import type { Bundle } from 'core';
import { accessToken, currentEmail, onAuthChange } from './src/auth';
import { AccountEmail } from './src/components/Avatar';
import { clock } from './src/clock';
import { getKv, setKv } from './src/db';
import * as db from './src/db';
import { ports } from './src/ports';
import { assertReminder, cancelAllReminders, onReminderOpened, registerPush } from './src/reminder';
import { onSynced } from './src/sync';
import { colors, fonts, radius, space, typeStyle } from './src/theme';
import { useWidgetSync } from './src/widget';
import { Account } from './src/screens/Account';
import { Done, NothingDue } from './src/screens/Done';
import { KeepWhich, type Kept } from './src/screens/KeepWhich';
import { Onboarding } from './src/screens/Onboarding';
import { Profile } from './src/screens/Profile';
import { Session } from './src/screens/Session';
import { SignIn } from './src/screens/SignIn';
import { Tracks } from './src/screens/Tracks';
import { WorkEmail } from './src/screens/WorkEmail';

const bundle = require('./assets/content.json') as Bundle;

// 002 SC-001: time from app start (this module's evaluation) to the first card on screen, once per process.
const startedAt = Date.now();
let firstCardLogged = false;

db.openDb();

type View_ = 'today' | 'profile' | 'tracks' | 'signin' | 'keepwhich' | 'account' | 'workemail';

// The mobile client (ADR-0012): the app package owns what happens inside a screen and which day
// screen is due; this file owns navigation (the view-state machine below) and rendering.
export default function App() {
  const [fontsLoaded] = useFonts({
    [fonts.sans]: require('./assets/fonts/Inter_400Regular.ttf'),
    [fonts.sansSemiBold]: require('./assets/fonts/Inter_600SemiBold.ttf'),
    [fonts.mono]: require('./assets/fonts/JetBrainsMono_400Regular.ttf'),
    [fonts.monoSemiBold]: require('./assets/fonts/JetBrainsMono_600SemiBold.ttf'),
  });
  const view = useAppView({ bundle, ports });
  const { skin, setSkin } = useSkin(db);
  const after = useAfterSignIn({ ports, reloadToday: view.reloadToday, sync: view.sync });

  // Screens swap by state, no router. Leaving profile or tracks re-reads nothing, so today's
  // built session stays as it is (002 FR-006).
  const [screen, setScreen] = useState<View_>('today');
  // Where SignIn returns to, on `not now` or after signing in.
  const [signinFrom, setSigninFrom] = useState<'today' | 'profile'>('today');
  // 003 FR-012: while the learner chooses, nothing is uploaded to the account.
  const [keepFor, setKeepFor] = useState<Me | null>(null);
  // 006 FR-009, FR-012: the work-email step opens once after the first sign-in, or from Account.
  const [workFrom, setWorkFrom] = useState<'signin' | 'account'>('signin');
  const [email, setEmail] = useState<string | null>(null);
  const screenRef = useRef(screen);
  screenRef.current = screen;

  useEffect(() => {
    const read = () => currentEmail().then(setEmail, () => setEmail(null));
    read();
    return onAuthChange(read);
  }, []);

  // 004 FR-005, FR-006, FR-013: the reminder set follows every sync, and the app syncs on open
  // and on every foreground (003 FR-014); `onSynced` fires even when offline. No-op when unchanged.
  useEffect(() => {
    const assert = () => {
      assertReminder(clock.now(), clock.timeZone());
      registerPush();
    };
    assert();
    return onSynced(assert);
  }, []);

  const session = view.today ? view.playable(view.today.session) : null;
  const dayScreen = pickDayScreen({ hasTracks: view.today !== null, session, doneDay: view.doneDay });

  // 008 FR-002: cards left today, reported by Session; reset when the day changes.
  const [progress, setProgress] = useState<{ day: string; remaining: number } | null>(null);
  const remaining = progress && session && progress.day === session.localDay ? progress.remaining : null;
  // 004: the same streak Done and Profile show; it changes only with the day or a day done.
  const streak = useMemo(() => (session ? readStreak(db, session.localDay).days : null), [session?.localDay, view.doneDay]);
  useWidgetSync({ view, session, remaining, skin, streak });

  // 008 FR-004: the widget's tap opens skillstreak://today; keep-which is never interrupted.
  useEffect(() => {
    const open = (url: string | null) => {
      if (url?.startsWith('skillstreak://today') && screenRef.current !== 'keepwhich') setScreen('today');
    };
    Linking.getInitialURL().then(open, () => {});
    const sub = Linking.addEventListener('url', (e) => open(e.url));
    // 004 SC-003: the reminder's tap lands on today's screen the same way.
    const offReminder = onReminderOpened(() => open('skillstreak://today'));
    return () => {
      sub.remove();
      offReminder();
    };
  }, []);

  const cardOnScreen = fontsLoaded && screen === 'today' && dayScreen === 'session';
  useEffect(() => {
    if (!cardOnScreen || firstCardLogged) return;
    firstCardLogged = true;
    ports.log?.('first_card_ms', Date.now() - startedAt);
  }, [cardOnScreen]);

  if (!fontsLoaded) return null;

  // Where the after-sign-in path ends: the work-email step if this install was never asked and
  // is past onboarding (006 FR-009), else where the sign-in came from.
  const finishSignIn = () => {
    if (workEmailDue(db) && db.hasLocalData()) {
      setWorkFrom('signin');
      setScreen('workemail');
    } else setScreen(signinFrom);
  };

  const afterSignIn = async () => {
    const { action, me } = await after.run();
    if (action === 'keep_which') {
      view.pauseSync(true);
      setKeepFor(me);
      setScreen('keepwhich');
      return;
    }
    finishSignIn();
  };

  const afterKeep = (kept: Kept) => {
    view.pauseSync(false);
    setKeepFor(null);
    if (kept === 'account') view.reloadToday();
    finishSignIn();
  };

  // 003 FR-002: after a daily session is done, a signed-out learner is asked once per local day.
  const promptSignIn = async (day: string) => {
    const signedIn = (await accessToken().catch(() => null)) !== null;
    if (!signInPromptDue({ signedIn, promptDay: getKv('signin_prompt_day'), day })) return;
    setKv('signin_prompt_day', day);
    setSigninFrom('today');
    setScreen('signin');
  };

  const openSignIn = (from: 'today' | 'profile') => {
    setSigninFrom(from);
    setScreen('signin');
  };
  const openProfile = () => setScreen('profile');
  const openAccount = () => (email ? setScreen('account') : openSignIn('profile'));

  // 003 FR-006: after deletion the phone is a fresh install, so onboarding opens.
  const afterDelete = () => {
    cancelAllReminders();
    setEmail(null);
    view.clear();
    setScreen('today');
  };

  let body;
  if (screen === 'signin') body = <SignIn onSignedIn={afterSignIn} onDismiss={() => setScreen(signinFrom)} />;
  else if (screen === 'keepwhich' && keepFor) body = <KeepWhich me={keepFor} onDone={afterKeep} />;
  else if (screen === 'workemail')
    body = <WorkEmail fromAccount={workFrom === 'account'} onDone={() => setScreen(workFrom === 'account' ? 'account' : signinFrom)} />;
  else if (dayScreen === 'onboarding') body = <Onboarding tracks={bundle.tracks} onConfirmed={view.reloadToday} onSignIn={() => openSignIn('today')} />;
  else if (screen === 'profile')
    body = <Profile onTracks={() => setScreen('tracks')} onAccount={openAccount} email={email} skin={skin} onSkin={setSkin} onBack={() => setScreen('today')} />;
  else if (screen === 'account' && email)
    body = (
      <Account
        email={email}
        onBack={() => setScreen('profile')}
        onSignedOut={() => {
          setEmail(null);
          setScreen('profile');
        }}
        onDeleted={afterDelete}
        onWorkEmail={() => {
          setWorkFrom('account');
          setScreen('workemail');
        }}
      />
    );
  else if (screen === 'tracks') body = <Tracks bundleTracks={bundle.tracks} onBack={() => setScreen('profile')} />;
  else if (dayScreen === 'nothing_due') body = <NothingDue timeZone={view.today!.timeZone} onProfile={openProfile} />;
  else if (dayScreen === 'done') body = <Done localDay={session!.localDay} timeZone={view.today!.timeZone} onProfile={openProfile} />;
  else {
    // Keyed by day so a new day's Session starts its progress from scratch.
    body = (
      <Session
        key={session!.localDay}
        bundle={bundle}
        session={session!}
        onDone={() => {
          view.markDone(session!.localDay);
          assertReminder(clock.now(), clock.timeZone());
          view.sync();
          promptSignIn(session!.localDay);
        }}
        onProfile={openProfile}
        onProgress={(left) => setProgress({ day: session!.localDay, remaining: left })}
      />
    );
  }

  return (
    <SkinContext.Provider value={skin}>
      <AccountEmail.Provider value={email}>
        {body}
        {view.updateRequired && <UpdateNotice />}
        <StatusBar style="light" />
      </AccountEmail.Provider>
    </SkinContext.Provider>
  );
}

function UpdateNotice() {
  const { t, labelFont } = useCopy();
  return (
    <View testID="update-required" style={styles.notice}>
      <Text style={[typeStyle('small', labelFont), styles.noticeText]}>{t('notice.update')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  notice: { position: 'absolute', left: space[8], right: space[8], bottom: space[9], borderWidth: 1, borderColor: colors.amber, borderRadius: radius.md, backgroundColor: colors.canvas, padding: space[5] },
  noticeText: { color: colors.amber },
});
