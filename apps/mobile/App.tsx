import { useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';
import { addNetworkStateListener } from 'expo-network';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { buildSession, localDay, type Bundle } from 'core';
import { captureInstallLinked } from './src/analytics';
import { accessToken, currentEmail, onAuthChange, signOut } from './src/auth';
import { AccountEmail } from './src/components/Avatar';
import { colors, fonts } from './src/theme';
import {
  completeOnboarding,
  getActiveTracks,
  getCardStates,
  getKv,
  getSession,
  hasLocalData,
  openDb,
  saveSession,
  setKv,
  type Session as SessionRow,
} from './src/db';
import { decideAfterSignIn } from 'app';
import { getSyncStatus, noteTimeZone, putMe, restore, syncNow, type Me } from './src/sync';
import { Account } from './src/screens/Account';
import { Done, NothingDue } from './src/screens/Done';
import { KeepWhich, type Kept } from './src/screens/KeepWhich';
import { Onboarding, type Pick } from './src/screens/Onboarding';
import { Profile } from './src/screens/Profile';
import { Session } from './src/screens/Session';
import { SignIn } from './src/screens/SignIn';
import { Tracks } from './src/screens/Tracks';

const bundle = require('./assets/content.json') as Bundle;
const bundleIds = new Set(bundle.cards.map((c) => c.id));

/** A saved session may predate a retirement; cards no longer in the bundle are skipped, the row is kept. */
function playable(session: SessionRow): SessionRow {
  return { ...session, cardIds: session.cardIds.filter((id) => bundleIds.has(id)) };
}

// SC-001: time from app start (this module's evaluation) to the first card on screen, once per process.
const startedAt = Date.now();
let firstCardLogged = false;

openDb();

/** The session on screen and the zone it was decided in. */
interface Today {
  session: SessionRow;
  timeZone: string;
}

/** Re-read on every foreground: the learner may have changed zone while the app was backgrounded (spec edge case "timezone change"). */
function currentTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/** Active tracks still in the bundle; a retired track's row stays but is ignored (data-model.md). */
function effectiveTracks() {
  return getActiveTracks().filter((t) => bundle.tracks.includes(t.track));
}

/** The session row for `day`, built and saved on first open of that day. */
function loadDay(day: string, timeZone: string): SessionRow {
  const existing = getSession(day);
  if (existing) return existing;
  saveSession(day, buildSession(bundle, effectiveTracks(), getCardStates(), day, timeZone), timeZone);
  return getSession(day)!;
}

function loadToday(): Today {
  const timeZone = currentTimeZone();
  return { session: loadDay(localDay(new Date(), timeZone), timeZone), timeZone };
}

export default function App() {
  const [fontsLoaded] = useFonts({
    [fonts.sans]: require('./assets/fonts/Inter_400Regular.ttf'),
    [fonts.sansSemiBold]: require('./assets/fonts/Inter_600SemiBold.ttf'),
    [fonts.mono]: require('./assets/fonts/JetBrainsMono_400Regular.ttf'),
    [fonts.monoSemiBold]: require('./assets/fonts/JetBrainsMono_600SemiBold.ttf'),
  });
  // No effective track means onboarding (FR-001); no session is built until it is confirmed.
  const [today, setToday] = useState<Today | null>(() => (effectiveTracks().length === 0 ? null : loadToday()));
  // The day finished in this run; a day loaded with `doneAt` set is done regardless.
  const [doneDay, setDoneDay] = useState<string | null>(null);
  // Screens swap by state, no router. Leaving profile or tracks re-reads nothing, so today's
  // built session stays as it is (FR-006).
  const [view, setView] = useState<'today' | 'profile' | 'tracks' | 'signin' | 'keepwhich' | 'account'>('today');
  // Where SignIn returns to, on `not now` or after signing in.
  const [signinFrom, setSigninFrom] = useState<'today' | 'profile'>('today');
  const [updateRequired, setUpdateRequired] = useState(false);
  // FR-012: while the learner chooses, nothing is uploaded to the account.
  const [keepFor, setKeepFor] = useState<Me | null>(null);
  const choosing = useRef(false);
  const [email, setEmail] = useState<string | null>(null);

  useEffect(() => {
    const read = () => currentEmail().then(setEmail, () => setEmail(null));
    read();
    return onAuthChange(read);
  }, []);

  // FR-014: every trigger starts a sync without awaiting it, so nothing on screen waits on the network.
  const sync = () => {
    if (choosing.current) return;
    syncNow().then(() => setUpdateRequired(getSyncStatus() === 'update_required'));
  };

  // App open: record the zone (FR-013), sync, and sync again whenever the internet comes back.
  useEffect(() => {
    noteTimeZone(currentTimeZone(), new Date());
    sync();
    let reachable: boolean | undefined;
    const sub = addNetworkStateListener(({ isInternetReachable }) => {
      if (isInternetReachable && reachable === false) sync();
      reachable = isInternetReachable;
    });
    return () => sub.remove();
  }, []);

  // US4 AS2: on foreground, if local midnight (or a zone change) moved the calendar day,
  // switch to that day's session. The previous day's row is left as it is: `done_at`
  // stays null when it was unfinished, and its card_state updates already happened.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      const zone = currentTimeZone();
      noteTimeZone(zone, new Date());
      sync();
      if (today === null) return;
      const { session, timeZone } = today;
      const day = localDay(new Date(), zone);
      if (day === session.localDay && zone === timeZone) return;
      setToday({ session: day === session.localDay ? session : loadDay(day, zone), timeZone: zone });
    });
    return () => sub.remove();
  }, [today]);

  const cardOnScreen =
    fontsLoaded &&
    today !== null &&
    view === 'today' &&
    playable(today.session).cardIds.length > 0 &&
    today.session.doneAt === null &&
    doneDay !== today.session.localDay;
  useEffect(() => {
    if (!cardOnScreen || firstCardLogged) return;
    firstCardLogged = true;
    console.log('first_card_ms', Date.now() - startedAt);
  }, [cardOnScreen]);

  if (!fontsLoaded) return null;

  // plan.md "After sign-in": link this install to the account, then upload, restore, or ask.
  const afterSignIn = async () => {
    let me;
    try {
      me = await putMe();
    } catch (e) {
      // Without a learner row every sync would be refused, so do not stay half signed in.
      await signOut().catch(() => {});
      throw e;
    }
    captureInstallLinked(me.learner_id); // 005 FR-017: the install is now linked to this learner
    const action = decideAfterSignIn(hasLocalData(), me, getKv('learner_id'));
    if (action === 'restore') {
      await restore(me.learner_id);
      setDoneDay(null);
      setToday(effectiveTracks().length === 0 ? null : loadToday());
    } else if (action === 'keep_which') {
      choosing.current = true;
      setKeepFor(me);
      setView('keepwhich');
      return;
    } else {
      setKv('learner_id', me.learner_id);
      sync();
    }
    setView(signinFrom);
  };

  const afterKeep = (kept: Kept) => {
    choosing.current = false;
    setKeepFor(null);
    if (kept === 'account') {
      setDoneDay(null);
      setToday(effectiveTracks().length === 0 ? null : loadToday());
    }
    setView(signinFrom);
  };

  // FR-002: after a daily session is done, a signed-out learner is asked once per local day.
  const promptSignIn = async (day: string) => {
    if (getKv('signin_prompt_day') === day) return;
    if (await accessToken().catch(() => null)) return;
    setKv('signin_prompt_day', day);
    setSigninFrom('today');
    setView('signin');
  };

  const signIn =
    view === 'signin' ? (
      <SignIn onSignedIn={afterSignIn} onDismiss={() => setView(signinFrom)} />
    ) : view === 'keepwhich' && keepFor ? (
      <KeepWhich me={keepFor} onDone={afterKeep} />
    ) : null;

  if (today === null) {
    const confirm = (picks: Pick[]) => {
      completeOnboarding(picks, new Date(), currentTimeZone());
      setToday(loadToday());
    };
    const openSignIn = () => {
      setSigninFrom('today');
      setView('signin');
    };
    return (
      <>
        {signIn ?? <Onboarding tracks={bundle.tracks} onConfirm={confirm} onSignIn={openSignIn} />}
        <StatusBar style="light" />
      </>
    );
  }

  const { timeZone } = today;
  const session = playable(today.session);

  const done = session.doneAt !== null || doneDay === session.localDay;
  const openProfile = () => setView('profile');

  let screen;
  const openAccount = () => {
    if (email) return setView('account');
    setSigninFrom('profile');
    setView('signin');
  };

  // FR-006: after deletion the phone is a fresh install, so onboarding opens.
  const afterDelete = () => {
    setEmail(null);
    setDoneDay(null);
    setToday(null);
    setView('today');
  };

  if (signIn) screen = signIn;
  else if (view === 'profile')
    screen = <Profile onTracks={() => setView('tracks')} onAccount={openAccount} email={email} onBack={() => setView('today')} />;
  else if (view === 'account' && email)
    screen = (
      <Account
        email={email}
        onBack={() => setView('profile')}
        onSignedOut={() => {
          setEmail(null);
          setView('profile');
        }}
        onDeleted={afterDelete}
      />
    );
  else if (view === 'tracks') screen = <Tracks bundleTracks={bundle.tracks} onBack={() => setView('profile')} />;
  else if (session.cardIds.length === 0) screen = <NothingDue timeZone={timeZone} onProfile={openProfile} />;
  else if (done) screen = <Done localDay={session.localDay} timeZone={timeZone} onProfile={openProfile} />;
  else {
    // Keyed by day so a new day's Session starts its progress from scratch.
    screen = (
      <Session
        key={session.localDay}
        bundle={bundle}
        session={session}
        timeZone={timeZone}
        onDone={() => {
          setDoneDay(session.localDay);
          sync();
          promptSignIn(session.localDay);
        }}
        onProfile={openProfile}
      />
    );
  }

  return (
    <AccountEmail.Provider value={email}>
      {screen}
      {updateRequired && (
        <View testID="update-required" style={styles.notice}>
          <Text style={styles.noticeText}>update the app to keep your progress backed up</Text>
        </View>
      )}
      <StatusBar style="light" />
    </AccountEmail.Provider>
  );
}

const styles = StyleSheet.create({
  notice: { position: 'absolute', left: 20, right: 20, bottom: 24, borderWidth: 1, borderColor: colors.amber, borderRadius: 6, backgroundColor: colors.canvas, padding: 12 },
  noticeText: { fontFamily: fonts.mono, fontSize: 13, lineHeight: 18, color: colors.amber },
});
