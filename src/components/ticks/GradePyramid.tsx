import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { PyramidRow } from '../../lib/ticks';
import { formatGrade, gradeBand } from '../../lib/grades';
import { useTheme } from '../../theme/ThemeProvider';
import { primitives, typography } from '../../theme/tokens';

const SEGMENTS = [
  { key: 'onsight', label: 'Onsight', opacity: 1 },
  { key: 'flash', label: 'Flash', opacity: 0.7 },
  { key: 'redpoint', label: 'Redpoint', opacity: 0.45 },
  { key: 'other', label: 'Other', opacity: 0.22 },
] as const;

/** Sent routes per grade, hardest first. Bars use the band colour; shade steps down by style. */
export function GradePyramid({ rows }: { rows: PyramidRow[] }) {
  const { tokens, gradeSystem } = useTheme();
  const max = Math.max(1, ...rows.map((r) => r.total));

  return (
    <View style={styles.wrap}>
      {rows.map((row) => {
        const grade = formatGrade(row.gradeFr, gradeSystem);
        const parts = SEGMENTS.filter((s) => row[s.key] > 0);
        return (
          <View
            key={row.gradeFr}
            testID={`pyramid-row-${row.gradeFr}`}
            style={styles.row}
            accessible
            accessibilityLabel={`${grade}: ${parts.map((s) => `${row[s.key]} ${s.label.toLowerCase()}`).join(', ')}`}
          >
            <Text style={[typography.gradeMono, styles.grade, { color: tokens.text.primary }]} numberOfLines={1}>
              {grade}
            </Text>
            <View style={styles.track}>
              <View style={[styles.bar, { width: `${(row.total / max) * 100}%` }]}>
                {parts.map((s) => (
                  <View
                    key={s.key}
                    testID={`pyramid-${row.gradeFr}-${s.key}`}
                    style={{ flex: row[s.key], backgroundColor: tokens.grade[gradeBand(row.gradeFr)], opacity: s.opacity }}
                  />
                ))}
              </View>
            </View>
            <Text style={[typography.specMono, styles.count, { color: tokens.text.secondary }]}>{row.total}</Text>
          </View>
        );
      })}
      <View style={styles.legend}>
        {SEGMENTS.map((s) => (
          <View key={s.key} style={styles.legendItem}>
            <View style={[styles.legendSwatch, { backgroundColor: tokens.text.primary, opacity: s.opacity }]} />
            <Text style={[typography.microLabel, styles.legendText, { color: tokens.text.secondary }]}>{s.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: primitives.spacing.sm, minHeight: 22 },
  grade: { width: 64 },
  track: { flex: 1 },
  bar: { height: 14, flexDirection: 'row', gap: 2, minWidth: 6 },
  count: { width: 24, textAlign: 'right' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: primitives.spacing.md, marginTop: primitives.spacing.sm },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendSwatch: { width: 8, height: 8 },
  legendText: { fontSize: 10, lineHeight: 12 },
});
