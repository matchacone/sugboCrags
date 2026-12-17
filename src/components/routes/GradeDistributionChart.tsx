import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import type { Crag } from '../../data/schema';
import { sortByGrade } from '../../lib/filters';
import { formatGrade, gradeBand } from '../../lib/grades';
import { useTheme } from '../../theme/ThemeProvider';
import { primitives, typography } from '../../theme/tokens';

let gradeSearchCount = 0;

export function GradeDistributionChart({ crag }: { crag: Crag }) {
  const router = useRouter();
  const { tokens, gradeSystem } = useTheme();
  const routes = sortByGrade(crag.sectors.flatMap((sector) => sector.routes));
  const counts = new Map<string, number>();
  for (const { gradeFr } of routes) {
    counts.set(gradeFr, (counts.get(gradeFr) ?? 0) + 1);
  }
  if (!counts.size) return null;

  const maxCount = Math.max(...counts.values());

  return (
    <ScrollView horizontal contentContainerStyle={styles.chart}>
      {[...counts].map(([gradeFr, count]) => {
        const label = formatGrade(gradeFr, gradeSystem) || 'Ungraded';
        return (
          <Pressable
            key={gradeFr}
            testID={`grade-distribution-${gradeFr}`}
            accessibilityRole="button"
            accessibilityLabel={`${label}, ${count} ${count === 1 ? 'route' : 'routes'}`}
            accessibilityHint="Browse routes at this grade"
            onPress={() => router.push({
              pathname: '/routes',
              params: { cragId: crag.id, gradeFr, search: `grade-${++gradeSearchCount}` },
            })}
            style={({ pressed }) => [styles.column, pressed && { backgroundColor: tokens.bg.surfaceRaised }]}
          >
            <View style={styles.plot}>
              <Text style={[typography.specMono, { color: tokens.text.secondary }]}>{count}</Text>
              <View
                style={[
                  styles.bar,
                  { height: 76 * count / maxCount, backgroundColor: tokens.grade[gradeBand(gradeFr)] },
                ]}
              />
            </View>
            <Text style={[typography.gradeMono, { color: tokens.text.primary }]}>{label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  chart: { gap: primitives.spacing.xs, paddingBottom: primitives.spacing.sm },
  column: { alignItems: 'center', minWidth: 48, paddingHorizontal: primitives.spacing.xs, gap: primitives.spacing.xs },
  plot: { height: 104, alignItems: 'center', justifyContent: 'flex-end', gap: primitives.spacing.xs },
  bar: { width: 24 },
});
