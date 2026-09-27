import { useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { buildSession, localDay, type Bundle } from 'core';
import { fonts } from './src/theme';
import { getActiveTracks, getCardStates, getSession, openDb, saveSession, type Session as SessionRow } from './src/db';
import { Done, NothingDue } from './src/screens/Done';
import { Session } from './src/screens/Session';

const bundle = require('./assets/content.json') as Bundle;
const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

openDb();

/** Today's session row, built and saved on first open of the day. T031 re-runs this when the day changes. */
function loadToday(): SessionRow {
  const day = localDay(new Date(), timeZone);
  const existing = getSession(day);
  if (existing) return existing;
  saveSession(day, buildSession(bundle, getActiveTracks(), getCardStates(), day, timeZone));
  return getSession(day)!;
}

export default function App() {
  const [fontsLoaded] = useFonts({
    [fonts.sans]: require('./assets/fonts/Inter_400Regular.ttf'),
    [fonts.sansSemiBold]: require('./assets/fonts/Inter_600SemiBold.ttf'),
    [fonts.mono]: require('./assets/fonts/JetBrainsMono_400Regular.ttf'),
    [fonts.monoSemiBold]: require('./assets/fonts/JetBrainsMono_600SemiBold.ttf'),
  });
  const [session] = useState(loadToday);
  const [done, setDone] = useState(() => session.doneAt !== null);

  if (!fontsLoaded) return null;

  let screen;
  if (session.cardIds.length === 0) screen = <NothingDue timeZone={timeZone} />;
  else if (done) screen = <Done localDay={session.localDay} timeZone={timeZone} />;
  else screen = <Session bundle={bundle} session={session} timeZone={timeZone} onDone={() => setDone(true)} />;

  return (
    <>
      {screen}
      <StatusBar style="light" />
    </>
  );
}
