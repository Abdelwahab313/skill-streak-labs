import { ScrollView, StyleSheet, Text, View } from 'react-native';
import type { Block, Span } from 'core';
import { colors, fonts, ring } from '../theme';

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

export function Blocks({ blocks }: { blocks: Block[] }) {
  return (
    <View style={styles.stack}>
      {blocks.map((block, i) => {
        if ('p' in block) {
          return (
            <Text key={i} style={styles.text}>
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
                <Text style={styles.bullet}>-</Text>
                <Text style={[styles.text, styles.itemText]}>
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
  stack: { gap: 8 },
  text: { fontFamily: fonts.sans, fontSize: 16, lineHeight: 24, color: colors.text },
  inlineCode: { fontFamily: fonts.mono, fontSize: 14, color: colors.text, backgroundColor: colors.surface },
  codeBox: { ...ring, backgroundColor: colors.surface, borderRadius: 6 },
  codeContent: { padding: 12 },
  code: { fontFamily: fonts.mono, fontSize: 13, lineHeight: 20, color: colors.text },
  item: { flexDirection: 'row', gap: 8 },
  bullet: { fontFamily: fonts.mono, fontSize: 16, lineHeight: 24, color: colors.textMuted },
  itemText: { flex: 1 },
});
