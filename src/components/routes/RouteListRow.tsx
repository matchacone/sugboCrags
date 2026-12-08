import React, { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Check, Circle } from 'lucide-react-native';
import type { Route } from '../../data/schema';
import { useTheme } from '../../theme/ThemeProvider';
import { primitives, typography } from '../../theme/tokens';
import { GradeBadge } from './GradeBadge';

export const ROUTE_ROW_HEIGHT = 60;

export type RouteTickState = 'sent' | 'project' | 'none';

/** One-line mono spec: draws, length, pitches. Only what the data has. */
export function routeSpecs(r: Route): string[] {
  return [
    r.quickdraws != null ? `${r.quickdraws} QD` : '',
    r.lengthMeters ? `${r.lengthMeters}M` : '',
    r.isMultiPitch ? `${r.pitchCount}P` : '',
  ].filter(Boolean);
}

/** Hairline route row for island-wide lists: grade, name, place and spec, tick mark. */
export const RouteListRow = memo(function RouteListRow({
  route,
  place,
  tickState,
  onPress,
}: {
  route: Route;
  /** e.g. "Cantabaco · Area 5" */
  place: string;
  tickState: RouteTickState;
  onPress: (routeId: string) => void;
}) {
  const { tokens } = useTheme();
  const meta = [place, ...routeSpecs(route)].join(' · ').toUpperCase();
  const tickLabel = tickState === 'sent' ? ', sent' : tickState === 'project' ? ', project' : '';

  return (
    <Pressable
      testID={`route-row-${route.id}`}
      onPress={() => onPress(route.id)}
      accessibilityRole="button"
      accessibilityLabel={`${route.name}, ${route.gradeFr}, ${place}${tickLabel}`}
      style={({ pressed }) => [
        styles.row,
        { borderBottomColor: tokens.border.hairline, backgroundColor: pressed ? tokens.bg.surfaceRaised : 'transparent' },
      ]}
    >
      <GradeBadge gradeFr={route.gradeFr} />
      <View style={styles.body}>
        <Text style={[typography.routeTitle, { color: tokens.text.primary }]} numberOfLines={1}>
          {route.name}
        </Text>
        <Text style={[typography.specMono, styles.meta, { color: tokens.text.secondary }]} numberOfLines={1}>
          {meta}
          {route.ropeWarning ? <Text style={{ color: tokens.accent.alert }}> · ROPE</Text> : null}
        </Text>
      </View>
      {tickState === 'sent' ? <Check size={18} strokeWidth={2} color={tokens.accent.sent} /> : null}
      {tickState === 'project' ? <Circle size={16} strokeWidth={2} color={tokens.accent.season} /> : null}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: {
    height: ROUTE_ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.md,
    paddingHorizontal: primitives.spacing.lg,
    borderBottomWidth: 1,
  },
  body: { flex: 1, gap: 2 },
  meta: { fontSize: 11, lineHeight: 14 },
});
