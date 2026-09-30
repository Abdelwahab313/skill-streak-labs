import { useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { readReminder, saveReminder, useCopy, type Permission, type ReminderSetting } from 'app';
import { clock } from '../clock';
import * as db from '../db';
import { assertReminder, registerPush, reminderPermission, requestReminderPermission } from '../reminder';
import { colors, radius, ring, space, typeStyle } from '../theme';

const STEP = 15;

function hhmm(minute: number): string {
  return `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
}

/** 004 FR-008: on/off and the time; the permission is asked from here only, never at first launch. */
export function ReminderRow() {
  const { t, labelFont } = useCopy();
  const [setting, setSetting] = useState<ReminderSetting>(() => readReminder(db));
  const [permission, setPermission] = useState<Permission | null>(null);

  useEffect(() => {
    let live = true;
    reminderPermission().then(
      (p) => live && setPermission(p),
      () => live && setPermission('undetermined'),
    );
    return () => {
      live = false;
    };
  }, []);

  const apply = (next: ReminderSetting) => {
    saveReminder(db, next);
    setSetting(next);
    assertReminder(clock.now(), clock.timeZone());
  };

  const on = setting.on && permission === 'granted';

  const toggle = async () => {
    if (on) return apply({ ...setting, on: false });
    let p = permission;
    if (p !== 'granted') {
      p = await requestReminderPermission().catch((): Permission => 'denied');
      setPermission(p);
    }
    if (p === 'granted') registerPush();
    apply({ ...setting, on: true });
  };

  const step = (delta: number) => apply({ ...setting, minute: (setting.minute + delta + 1440) % 1440 });
  const label = [typeStyle('row', labelFont), styles.label];

  if (permission === 'denied') {
    return (
      <View testID="reminder" style={styles.row}>
        <View style={styles.text}>
          <Text style={label}>{t('reminder.label')}</Text>
          <Text testID="reminder-denied" style={styles.sub}>
            {t('reminder.denied')}
          </Text>
        </View>
        <Pressable testID="reminder-settings" accessibilityRole="link" onPress={() => Linking.openSettings()} hitSlop={8}>
          <Text style={[typeStyle('small', labelFont), styles.link]}>{t('reminder.settings')}</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View testID="reminder" style={styles.row}>
      <Text style={label}>{t('reminder.label')}</Text>
      <View style={styles.controls}>
        {on && (
          <Pressable testID="reminder-earlier" accessibilityRole="button" accessibilityLabel={t('reminder.earlier')} onPress={() => step(-STEP)} hitSlop={8} style={styles.step}>
            <Text style={styles.stepText}>−</Text>
          </Pressable>
        )}
        <Text testID="reminder-time" style={[styles.time, !on && styles.dim]}>
          {hhmm(setting.minute)}
        </Text>
        {on && (
          <Pressable testID="reminder-later" accessibilityRole="button" accessibilityLabel={t('reminder.later')} onPress={() => step(STEP)} hitSlop={8} style={styles.step}>
            <Text style={styles.stepText}>+</Text>
          </Pressable>
        )}
        <Pressable
          testID="reminder-toggle"
          accessibilityRole="switch"
          accessibilityState={{ checked: on }}
          onPress={toggle}
          style={[styles.toggle, on && styles.toggleOn]}
        >
          <Text style={[typeStyle('small', labelFont), { color: on ? colors.accent : colors.textMuted }]}>{t(on ? 'reminder.on' : 'reminder.off')}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space[5], paddingVertical: space[5] },
  text: { flexShrink: 1 },
  label: { color: colors.text },
  sub: { ...typeStyle('caption'), color: colors.textMuted },
  link: { color: colors.accent },
  controls: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  step: { ...ring, width: 28, height: 28, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  stepText: { ...typeStyle('row'), color: colors.textMuted },
  time: { ...typeStyle('row', 'mono'), color: colors.text },
  dim: { color: colors.textMuted },
  toggle: { ...ring, borderRadius: radius.md, paddingVertical: space[2], paddingHorizontal: space[5] },
  toggleOn: { backgroundColor: colors.accentTint },
});
