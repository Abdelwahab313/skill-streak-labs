import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { buildSession, localDay, type Bundle } from 'core';
import { fonts } from './src/theme';
import { completeOnboarding, getActiveTracks, getCardStates, getSession, openDb, saveSession, type Session as SessionRow } from './src/db';
import { Done, NothingDue } from './src/screens/Done';
import { Onboarding, type Pick } from './src/screens/Onboarding';
import { Profile } from './src/screens/Profile';
import { Session } from './src/screens/Session';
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
  const [view, setView] = useState<'today' | 'profile' | 'tracks'>('today');

  // US4 AS2: on foreground, if local midnight (or a zone change) moved the calendar day,
  // switch to that day's session. The previous day's row is left as it is: `done_at`
  // stays null when it was unfinished, and its card_state updates already happened.
  useEffect(() => {
    if (today === null) return;
    const { session, timeZone } = today;
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      const zone = currentTimeZone();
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

  if (today === null) {
    const confirm = (picks: Pick[]) => {
      completeOnboarding(picks, new Date(), currentTimeZone());
      setToday(loadToday());
    };
    return (
      <>
        <Onboarding tracks={bundle.tracks} onConfirm={confirm} />
        <StatusBar style="light" />
      </>
    );
  }

  const { timeZone } = today;
  const session = playable(today.session);

  const done = session.doneAt !== null || doneDay === session.localDay;
  const openProfile = () => setView('profile');

  let screen;
  if (view === 'profile') screen = <Profile onTracks={() => setView('tracks')} onBack={() => setView('today')} />;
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
        onDone={() => setDoneDay(session.localDay)}
        onProfile={openProfile}
      />
    );
  }

  return (
    <>
      {screen}
      <StatusBar style="light" />
    </>
  );
}
