import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { StyleSheet, Text, View } from 'react-native';
import { CORE_VERSION } from 'core';
import { colors, fonts } from './src/theme';
import { openDb } from './src/db';

openDb();

export default function App() {
  const [fontsLoaded] = useFonts({
    [fonts.sans]: require('./assets/fonts/Inter_400Regular.ttf'),
    [fonts.sansSemiBold]: require('./assets/fonts/Inter_600SemiBold.ttf'),
    [fonts.mono]: require('./assets/fonts/JetBrainsMono_400Regular.ttf'),
    [fonts.monoSemiBold]: require('./assets/fonts/JetBrainsMono_600SemiBold.ttf'),
  });

  if (!fontsLoaded) return null;

  return (
    <View style={styles.container}>
      <Text style={styles.version}>{CORE_VERSION}</Text>
      <StatusBar style="light" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
  },
  version: {
    fontFamily: fonts.mono,
    color: colors.text,
  },
});
