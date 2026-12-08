import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Trash } from 'lucide-react-native';
import type { Route, TickEntry } from '../../data/schema';
import { formatGrade } from '../../lib/grades';
import { TICK_STYLE_LABEL } from '../../lib/ticks';
import { useTheme } from '../../theme/ThemeProvider';
import { primitives, typography } from '../../theme/tokens';
import { GradeBadge } from '../routes/GradeBadge';
import { formatDate } from './dates';

/**
 * One logged tick. With `route` it leads with the grade and route name (Logbook);
 * without it, with the style (inside a route sheet).
 */
export function TickRow({
  tick,
  route,
  place,
  onPress,
  onDelete,
}: {
  tick: TickEntry;
  route?: Route;
  place?: string;
  onPress?: () => void;
  onDelete: (tick: TickEntry) => void;
}) {
  const { tokens, gradeSystem } = useTheme();
  const style = TICK_STYLE_LABEL[tick.style];
  const meta = [
    route ? style : '',
    formatDate(tick.dateIso),
    tick.pitchLabel ?? '',
    tick.stars ? `${tick.stars}/5` : '',
    tick.perceivedGradeFr ? `FELT ${formatGrade(tick.perceivedGradeFr, gradeSystem)}` : '',
    place ?? '',
  ]
    .filter(Boolean)
    .join(' · ')
    .toUpperCase();
  const title = route ? route.name : style;

  return (
    <View style={[styles.row, { borderBottomColor: tokens.border.hairline }]}>
      <Pressable
        testID={`tick-${tick.id}`}
        onPress={onPress}
        disabled={!onPress}
        accessibilityRole={onPress ? 'button' : undefined}
        accessibilityLabel={`${title}, ${style}, ${formatDate(tick.dateIso)}`}
        style={({ pressed }) => [styles.main, pressed && { backgroundColor: tokens.bg.surfaceRaised }]}
      >
        {route ? <GradeBadge gradeFr={route.gradeFr} /> : null}
        <View style={styles.body}>
          <Text style={[typography.routeTitle, { color: tokens.text.primary }]} numberOfLines={1}>
            {title}
          </Text>
          <Text style={[typography.specMono, styles.meta, { color: tokens.text.secondary }]} numberOfLines={1}>
            {meta}
          </Text>
          {tick.betaNotes ? (
            <Text style={[typography.bodyEditorial, styles.note, { color: tokens.text.secondary }]} numberOfLines={2}>
              {tick.betaNotes}
            </Text>
          ) : null}
        </View>
      </Pressable>
      <Pressable
        testID={`tick-delete-${tick.id}`}
        onPress={() => onDelete(tick)}
        accessibilityRole="button"
        accessibilityLabel={`Delete ${title} tick`}
        style={styles.delete}
      >
        <Trash size={18} strokeWidth={1.5} color={tokens.text.secondary} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'stretch', borderBottomWidth: 1 },
  main: {
    flex: 1,
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.md,
    paddingLeft: primitives.spacing.lg,
    paddingVertical: primitives.spacing.sm,
  },
  body: { flex: 1, gap: 2 },
  meta: { fontSize: 11, lineHeight: 14 },
  note: { fontSize: 13, lineHeight: 18 },
  delete: { width: 56, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
});
