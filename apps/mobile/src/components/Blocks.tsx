import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useCopy } from 'app';
import type { Block, Span } from 'core';
import { colors, radius, ring, space, typeStyle } from '../theme';

function Spans({ spans }: { spans: Span[] }) {
  return spans.map((s, i) =>
    'c' in s ? (
      <Text key={i} style={styles.inlineCode}>
        {s.c}
      </Text>
    ) : (
      s.t
    ),
  );
}

export function Blocks({ blocks, muted }: { blocks: Block[]; muted?: boolean }) {
  const { t } = useCopy();
  const text = [styles.text, muted && styles.muted];
  return (
    <View style={styles.stack}>
      {blocks.map((block, i) => {
        if ('p' in block) {
          return (
            <Text key={i} style={text}>
              <Spans spans={block.p} />
            </Text>
          );
        }
        if ('code' in block) {
          // Horizontal scroll instead of wrapping keeps long lines intact.
          return (
            <ScrollView key={i} horizontal style={styles.codeBox} contentContainerStyle={styles.codeContent}>
              <Text style={styles.code}>{block.code}</Text>
            </ScrollView>
          );
        }
        return (
          <View key={i} style={styles.stack}>
            {block.ul.map((item, j) => (
              <View key={j} style={styles.item}>
                <Text style={styles.bullet}>{t('glyph.bullet')}</Text>
                <Text style={[...text, styles.itemText]}>
                  <Spans spans={item} />
                </Text>
              </View>
            ))}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space[3] },
  text: { ...typeStyle('body'), color: colors.text },
  muted: { color: colors.textMuted },
  inlineCode: { ...typeStyle('inlineCode'), lineHeight: undefined, color: colors.text, backgroundColor: colors.surface },
  codeBox: { ...ring, backgroundColor: colors.surface, borderRadius: radius.md },
  codeContent: { padding: space[5] },
  code: { ...typeStyle('code'), color: colors.text },
  item: { flexDirection: 'row', gap: space[3] },
  bullet: { ...typeStyle('body', 'mono'), color: colors.textMuted },
  itemText: { flex: 1 },
});
