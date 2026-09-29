import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { SKINS, useCopy, type Skin } from 'app';
import { SITE_URL } from '../config';
import { colors, radius, ring, space, typeStyle } from '../theme';

export interface ProfileProps {
  onTracks: () => void;
  /** Signed out: SignIn. Signed in: the Account screen. */
  onAccount: () => void;
  /** The signed-in account's email, or null. */
  email: string | null;
  /** The skin in use and its setter (011 FR-013); App owns the state through `useSkin`. */
  skin: Skin;
  onSkin: (skin: Skin) => void;
  onBack: () => void;
}

/** The profile menu (002 FR-012): tracks, account, skin, privacy. 004 adds its reminder row here. */
export function Profile({ onTracks, onAccount, email, skin, onSkin, onBack }: ProfileProps) {
  const { t, labelFont } = useCopy();
  const label = [typeStyle('row', labelFont), styles.label];
  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Pressable testID="profile-back" accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} hitSlop={8} style={styles.close}>
          <Text style={styles.closeText}>{t('glyph.back')}</Text>
        </Pressable>
        <Text style={styles.heading}>{t('profile.title')}</Text>
      </View>
      <View style={styles.card}>
        <Pressable testID="profile-tracks" accessibilityRole="button" onPress={onTracks} style={styles.row}>
          <View>
            <Text style={label}>{t('profile.tracks')}</Text>
            <Text style={styles.sub}>{t('profile.tracksSub')}</Text>
          </View>
          <Text style={styles.value}>{t('glyph.forward')}</Text>
        </Pressable>
        <View style={styles.divider} />
        <Pressable testID="profile-account" accessibilityRole="button" onPress={onAccount} style={styles.row}>
          <View style={styles.rowText}>
            <Text style={label}>{t('profile.account')}</Text>
            <Text style={styles.sub} numberOfLines={1}>
              {email ?? t('profile.accountSub')}
            </Text>
          </View>
          <Text style={styles.value}>{t('glyph.forward')}</Text>
        </Pressable>
        <View style={styles.divider} />
        {/* 011 FR-013: a two-way control; the skin changes words, glyphs and fonts, never behaviour. */}
        <View style={styles.row}>
          <Text style={label}>{t('profile.skin')}</Text>
          <View style={styles.segment} accessibilityRole="radiogroup">
            {SKINS.map((s) => (
              <Pressable
                key={s}
                testID={`skin-${s}`}
                accessibilityRole="radio"
                accessibilityState={{ selected: skin === s }}
                onPress={() => onSkin(s)}
                style={[styles.segmentOption, skin === s && styles.segmentOn]}
              >
                <Text style={[typeStyle('small', labelFont), { color: skin === s ? colors.accent : colors.textMuted }]}>
                  {t(s === 'terminal' ? 'profile.skinTerminal' : 'profile.skinPlain')}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
        <View style={styles.divider} />
        {/* 007 T018 / 011 FR-020: the privacy policy is on the site. */}
        <Pressable testID="profile-privacy" accessibilityRole="link" onPress={() => Linking.openURL(`${SITE_URL}/privacy`)} style={styles.row}>
          <Text style={label}>{t('profile.privacy')}</Text>
          <Text style={styles.value}>{t('glyph.forward')}</Text>
        </Pressable>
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
  card: { ...ring, marginHorizontal: space[8], borderRadius: radius.lg, backgroundColor: colors.surface, paddingHorizontal: space[7], paddingVertical: space[1] },
  divider: { height: 1, backgroundColor: colors.hairline },
  rowText: { flexShrink: 1 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space[5], paddingVertical: space[5] },
  label: { color: colors.text },
  sub: { ...typeStyle('caption'), color: colors.textMuted },
  value: { ...typeStyle('row'), color: colors.textMuted },
  segment: { flexDirection: 'row', ...ring, borderRadius: radius.md, overflow: 'hidden' },
  segmentOption: { paddingVertical: space[2], paddingHorizontal: space[5] },
  segmentOn: { backgroundColor: colors.accentTint },
});
