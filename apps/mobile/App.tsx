import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { buildSession, localDay, type Bundle } from 'core';
import { fonts } from './src/theme';
import { getActiveTracks, getCardStates, getSession, openDb, saveSession, type Session as SessionRow } from './src/db';
import { Done, NothingDue } from './src/screens/Done';
import { Session } from './src/screens/Session';

const bundle = require('./assets/content.json') as Bundle;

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

/** The session row for `day`, built and saved on first open of that day. */
function loadDay(day: string, timeZone: string): SessionRow {
  const existing = getSession(day);
  if (existing) return existing;
  saveSession(day, buildSession(bundle, getActiveTracks(), getCardStates(), day, timeZone));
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
  const [today, setToday] = useState(loadToday);
  // The day finished in this run; a day loaded with `doneAt` set is done regardless.
  const [doneDay, setDoneDay] = useState<string | null>(null);
  const { session, timeZone } = today;

  // US4 AS2: on foreground, if local midnight (or a zone change) moved the calendar day,
  // switch to that day's session. The previous day's row is left as it is: `done_at`
  // stays null when it was unfinished, and its card_state updates already happened.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      const zone = currentTimeZone();
      const day = localDay(new Date(), zone);
      if (day === session.localDay && zone === timeZone) return;
      setToday({ session: day === session.localDay ? session : loadDay(day, zone), timeZone: zone });
    });
    return () => sub.remove();
  }, [session, timeZone]);

  if (!fontsLoaded) return null;

  const done = session.doneAt !== null || doneDay === session.localDay;

  let screen;
  if (session.cardIds.length === 0) screen = <NothingDue timeZone={timeZone} />;
  else if (done) screen = <Done localDay={session.localDay} timeZone={timeZone} />;
  else {
    // Keyed by day so a new day's Session starts its progress from scratch.
    screen = (
      <Session
        key={session.localDay}
        bundle={bundle}
        session={session}
        timeZone={timeZone}
        onDone={() => setDoneDay(session.localDay)}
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
