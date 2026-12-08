import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { PyramidRow } from '../../lib/ticks';
import { formatGrade, gradeBand } from '../../lib/grades';
import { useTheme } from '../../theme/ThemeProvider';
import { primitives, typography } from '../../theme/tokens';

const STYLES = [
  { key: 'onsight', short: 'OS', label: 'onsight' },
  { key: 'flash', short: 'FL', label: 'flash' },
  { key: 'redpoint', short: 'RP', label: 'redpoint' },
  { key: 'other', short: 'OTH', label: 'other' },
] as const;

/**
 * Sent routes per grade, hardest first. One solid band-colour bar per grade (length = total);
 * the style split is written out under it, e.g. "1 OS · 2 RP".
 */
export function GradePyramid({ rows }: { rows: PyramidRow[] }) {
  const { tokens, gradeSystem } = useTheme();
  const max = Math.max(1, ...rows.map((r) => r.total));

  return (
    <View style={styles.wrap}>
      {rows.map((row) => {
        const grade = formatGrade(row.gradeFr, gradeSystem);
        const parts = STYLES.filter((s) => row[s.key] > 0);
        return (
          <View
            key={row.gradeFr}
            testID={`pyramid-row-${row.gradeFr}`}
            style={styles.row}
            accessible
            accessibilityLabel={`${grade}: ${parts.map((s) => `${row[s.key]} ${s.label}`).join(', ')}`}
          >
            <Text style={[typography.gradeMono, styles.grade, { color: tokens.text.primary }]} numberOfLines={1}>
              {grade}
            </Text>
            <View style={styles.track}>
              <View
                testID={`pyramid-bar-${row.gradeFr}`}
                style={[
                  styles.bar,
                  { width: `${(row.total / max) * 100}%`, backgroundColor: tokens.grade[gradeBand(row.gradeFr)] },
                ]}
              />
              <Text
                testID={`pyramid-split-${row.gradeFr}`}
                style={[typography.specMono, styles.split, { color: tokens.text.secondary }]}
                numberOfLines={1}
              >
                {parts.map((s) => `${row[s.key]} ${s.short}`).join(' · ')}
              </Text>
            </View>
            <Text style={[typography.specMono, styles.count, { color: tokens.text.primary }]}>{row.total}</Text>
          </View>
        );
      })}
      <Text testID="pyramid-legend" style={[typography.specMono, styles.legend, { color: tokens.text.secondary }]}>
        {STYLES.map((s) => `${s.short} ${s.label}`).join(' · ')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: primitives.spacing.md },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: primitives.spacing.sm },
  grade: { width: 64 },
  track: { flex: 1, gap: 4, paddingTop: 2 },
  bar: { height: 12, minWidth: 6 },
  split: { fontSize: 11, lineHeight: 14 },
  count: { width: 24, textAlign: 'right' },
  legend: { fontSize: 11, lineHeight: 16, marginTop: primitives.spacing.xs },
});
