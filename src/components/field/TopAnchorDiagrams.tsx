import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Rect } from 'react-native-svg';
import { useTheme } from '../../theme/ThemeProvider';
import { primitives, typography } from '../../theme/tokens';

/**
 * Schematics of the two anchor setups, drawn only from the guidebook's wording
 * (community.json topAnchorSetup). Not to scale; not a substitute for inspecting the anchor.
 */
export function TopAnchorDiagrams({ setupTypes }: { setupTypes: { name: string; description: string }[] }) {
  const { tokens } = useTheme();
  const ink = tokens.text.primary;
  const soft = tokens.text.secondary;

  return (
    <View style={styles.wrap}>
      {setupTypes.map((t) => {
        const sling = /sling/i.test(t.name);
        return (
          <View key={t.name} style={[styles.item, { borderColor: tokens.border.hairline }]}>
            <Svg
              testID={`anchor-diagram-${sling ? 'sling' : 'maillon'}`}
              width={96}
              height={96}
              viewBox="0 0 96 96"
              accessibilityLabel={`${t.name} schematic`}
            >
              {/* Two bolts */}
              <Circle cx={26} cy={14} r={5} stroke={ink} strokeWidth={1.5} fill="none" />
              <Circle cx={70} cy={14} r={5} stroke={ink} strokeWidth={1.5} fill="none" />
              <Circle cx={26} cy={14} r={1.2} fill={ink} />
              <Circle cx={70} cy={14} r={1.2} fill={ink} />
              {sling ? (
                <>
                  {/* Sling from both bolts, knotted to one central ring */}
                  <Line x1={26} y1={19} x2={48} y2={58} stroke={soft} strokeWidth={3} strokeLinecap="round" />
                  <Line x1={70} y1={19} x2={48} y2={58} stroke={soft} strokeWidth={3} strokeLinecap="round" />
                  <Circle cx={48} cy={58} r={3.5} fill={ink} />
                  <Circle cx={48} cy={74} r={11} stroke={ink} strokeWidth={2} fill="none" />
                </>
              ) : (
                <>
                  {/* Each bolt: quicklink, then its own ring */}
                  <Rect x={21} y={21} width={10} height={24} rx={5} stroke={ink} strokeWidth={1.5} fill="none" />
                  <Rect x={65} y={21} width={10} height={24} rx={5} stroke={ink} strokeWidth={1.5} fill="none" />
                  <Circle cx={26} cy={58} r={11} stroke={ink} strokeWidth={2} fill="none" />
                  <Circle cx={70} cy={58} r={11} stroke={ink} strokeWidth={2} fill="none" />
                </>
              )}
            </Svg>
            <View style={styles.text}>
              <Text style={[typography.microLabel, { color: tokens.text.primary }]}>{t.name}</Text>
              <Text style={[typography.bodyEditorial, styles.desc, { color: tokens.text.secondary }]}>{t.description}</Text>
            </View>
          </View>
        );
      })}
      <Text style={[typography.microLabel, { color: tokens.text.secondary }]}>Schematic only. Inspect the real anchor.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: primitives.spacing.md, paddingHorizontal: primitives.spacing.lg },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.lg,
    borderTopWidth: 1,
    paddingTop: primitives.spacing.md,
  },
  text: { flex: 1, gap: 4 },
  desc: { fontSize: 13, lineHeight: 19 },
});
