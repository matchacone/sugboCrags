import React, { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Check, Circle } from 'lucide-react-native';
import type { Route } from '../../data/schema';
import { useTheme } from '../../theme/ThemeProvider';
import { primitives, typography } from '../../theme/tokens';
import { shape } from '../../theme/shape';
import { GradeBadge } from './GradeBadge';

export type RouteTickState = 'sent' | 'project' | 'none';

/** Route specs: draws, length, pitches. Only what the data has. */
export function routeSpecs(r: Route): string[] {
  return [
    r.quickdraws != null ? `${r.quickdraws} ${r.quickdraws === 1 ? 'bolt' : 'bolts'}` : '',
    r.lengthMeters ? `${r.lengthMeters}M` : '',
    r.isMultiPitch ? `${r.pitchCount}P` : '',
  ].filter(Boolean);
}

/** Hairline route row for island-wide lists: grade, name, place and spec, rope tag, tick mark. */
export const RouteListRow = memo(function RouteListRow({
  route,
  place,
  tickState,
  onPress,
  onLog,
}: {
  route: Route;
  /** e.g. "Cantabaco · Area 5", or just the sector when one crag is filtered. */
  place: string;
  tickState: RouteTickState;
  onPress: (routeId: string) => void;
  onLog?: (routeId: string) => void;
}) {
  const { tokens } = useTheme();
  const meta = [place, ...routeSpecs(route)].filter(Boolean).join(' · ');
  const tickLabel = tickState === 'sent' ? ', sent' : tickState === 'project' ? ', project' : '';
  const ropeLabel = route.ropeWarning ? ', rope warning' : '';

  return (
    <View style={[styles.container, { borderBottomColor: tokens.border.hairline }]}>
      <Pressable
        testID={`route-row-${route.id}`}
        onPress={() => onPress(route.id)}
        accessibilityRole="button"
        accessibilityLabel={`${route.name}, ${route.gradeFr}, ${place}${ropeLabel}${tickLabel}`}
        style={({ pressed }) => [
          styles.row,
          { backgroundColor: pressed ? tokens.bg.surfaceRaised : 'transparent' },
        ]}
      >
        <GradeBadge gradeFr={route.gradeFr} />
        <View style={styles.body}>
          <View style={styles.titleRow}>
            <Text style={[typography.routeTitle, styles.name, { color: tokens.text.primary }]} numberOfLines={2}>
              {route.name}
            </Text>
            {route.ropeWarning ? (
              <View testID={`rope-tag-${route.id}`} style={[styles.rope, { borderColor: tokens.accent.alert }]}>
                <Text style={[typography.microLabel, styles.ropeText, { color: tokens.accent.alert }]}>Rope</Text>
              </View>
            ) : null}
          </View>
          <Text style={[typography.bodyEditorial, styles.meta, { color: tokens.text.secondary }]} numberOfLines={2}>
            {meta}
          </Text>
        </View>
        {tickState === 'sent' ? <Check size={18} strokeWidth={2} color={tokens.accent.sent} /> : null}
        {tickState === 'project' ? <Circle size={16} strokeWidth={2} color={tokens.accent.season} /> : null}
      </Pressable>
      {onLog ? (
        <Pressable
          testID={`quick-log-${route.id}`}
          accessibilityLabel={`Log ${route.name}, ${place}`}
          accessibilityRole="button"
          onPress={() => onLog(route.id)}
          style={({ pressed }) => [styles.log, pressed && { backgroundColor: tokens.bg.surfaceRaised }]}
        >
          <Text style={[typography.routeTitle, { color: tokens.accent.primary }]}>Log</Text>
        </Pressable>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  container: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth, paddingRight: primitives.spacing.sm },
  log: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  row: {
    flex: 1,
    minHeight: 68,
    paddingVertical: primitives.spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.md,
    paddingLeft: primitives.spacing.lg,
    paddingRight: primitives.spacing.xs,
  },
  body: { flex: 1, gap: 2 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: primitives.spacing.xs },
  name: { flexShrink: 1 },
  meta: { fontSize: 13, lineHeight: 18 },
  rope: {
    borderWidth: 1,
    ...shape.tag,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  ropeText: { fontSize: 10, lineHeight: 12 },
});
