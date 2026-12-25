import React, { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Check, Circle } from 'lucide-react-native';
import type { Route } from '../../data/schema';
import { useTheme } from '../../theme/ThemeProvider';
import { m3Typography, primitives } from '../../theme/tokens';
import { m3Shape, shape } from '../../theme/shape';
import { TOUCH_TARGET_MIN } from '../../theme/layout';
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

/** M3 ListItem row for island-wide route lists: grade badge, title, metadata, rope tag, tick state, quick Log action. */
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
  const { colorScheme, tokens } = useTheme();
  const meta = [place, ...routeSpecs(route)].filter(Boolean).join(' · ');
  const tickLabel = tickState === 'sent' ? ', sent' : tickState === 'project' ? ', project' : '';
  const ropeLabel = route.ropeWarning ? ', rope warning' : '';

  return (
    <View style={[styles.container, { borderBottomColor: colorScheme.outlineVariant }]}>
      <Pressable
        testID={`route-row-${route.id}`}
        onPress={() => onPress(route.id)}
        accessibilityRole="button"
        accessibilityLabel={`${route.name}, ${route.gradeFr}, ${place}${ropeLabel}${tickLabel}`}
        style={({ pressed }) => [
          styles.row,
          { backgroundColor: pressed ? colorScheme.surfaceContainerHigh : 'transparent' },
        ]}
      >
        <GradeBadge gradeFr={route.gradeFr} />
        <View style={styles.body}>
          <View style={styles.titleRow}>
            <Text style={[m3Typography.titleMedium, styles.name, { color: colorScheme.onSurface }]} numberOfLines={2}>
              {route.name}
            </Text>
            {route.ropeWarning ? (
              <View
                testID={`rope-tag-${route.id}`}
                style={[
                  styles.rope,
                  {
                    backgroundColor: colorScheme.errorContainer,
                    borderColor: colorScheme.error,
                  },
                ]}
              >
                <Text style={[m3Typography.labelSmall, styles.ropeText, { color: colorScheme.onErrorContainer }]}>
                  Rope
                </Text>
              </View>
            ) : null}
          </View>
          <Text style={[m3Typography.bodySmall, { color: colorScheme.onSurfaceVariant }]} numberOfLines={2}>
            {meta}
          </Text>
        </View>
        {tickState === 'sent' ? <Check size={18} strokeWidth={2.1} color={tokens.accent.sent} /> : null}
        {tickState === 'project' ? <Circle size={16} strokeWidth={2.1} color={tokens.accent.season} /> : null}
      </Pressable>
      {onLog ? (
        <Pressable
          testID={`quick-log-${route.id}`}
          accessibilityLabel={`Log ${route.name}, ${place}`}
          accessibilityRole="button"
          onPress={() => onLog(route.id)}
          style={({ pressed }) => [
            styles.log,
            {
              backgroundColor: pressed
                ? colorScheme.primaryContainer
                : colorScheme.surfaceContainerLow,
              borderColor: colorScheme.outlineVariant,
            },
          ]}
        >
          <Text style={[m3Typography.labelLarge, { color: colorScheme.primary }]}>Log</Text>
        </Pressable>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingRight: primitives.spacing.md,
  },
  log: {
    minWidth: 56,
    minHeight: TOUCH_TARGET_MIN,
    paddingHorizontal: primitives.spacing.md,
    borderWidth: 1,
    ...m3Shape.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    flex: 1,
    minHeight: 72,
    paddingVertical: primitives.spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.md,
    paddingLeft: primitives.spacing.lg,
    paddingRight: primitives.spacing.sm,
  },
  body: { flex: 1, gap: 2 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: primitives.spacing.sm },
  name: { flexShrink: 1 },
  rope: {
    borderWidth: 1,
    ...shape.tag,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  ropeText: { fontSize: 10, lineHeight: 12 },
});
