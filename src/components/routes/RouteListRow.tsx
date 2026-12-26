import React, { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Check, Circle } from 'lucide-react-native';
import type { Route } from '../../data/schema';
import { referenceGrade, referenceSpecs, type ListedRoute } from '../../lib/route-list';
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
    r.lengthMeters ? `${r.lengthMeters} m` : '',
    r.isMultiPitch ? `${r.pitchCount}P` : '',
  ].filter(Boolean);
}

interface RowProps {
  tickState: RouteTickState;
  onPress: (routeId: string) => void;
  onLog?: (routeId: string) => void;
}

/** M3 ListItem row: grade badge, title, metadata, rope tag, tick state, quick Log action. */
function RowFrame({
  id,
  name,
  badge,
  meta,
  label,
  logLabel,
  rope = false,
  tickState,
  onPress,
  onLog,
}: RowProps & {
  id: string;
  name: string;
  badge: React.ReactNode;
  meta: string;
  label: string;
  logLabel: string;
  rope?: boolean;
}) {
  const { colorScheme, tokens } = useTheme();
  return (
    <View style={[styles.container, { borderBottomColor: colorScheme.outlineVariant }]}>
      <Pressable
        testID={`route-row-${id}`}
        onPress={() => onPress(id)}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={({ pressed }) => [
          styles.row,
          { backgroundColor: pressed ? colorScheme.surfaceContainerHigh : 'transparent' },
        ]}
      >
        {badge}
        <View style={styles.body}>
          <View style={styles.titleRow}>
            <Text style={[m3Typography.titleMedium, styles.name, { color: colorScheme.onSurface }]} numberOfLines={2}>
              {name}
            </Text>
            {rope ? (
              <View
                testID={`rope-tag-${id}`}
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
          {meta ? (
            <Text style={[m3Typography.bodySmall, { color: colorScheme.onSurfaceVariant }]}>
              {meta}
            </Text>
          ) : null}
        </View>
        {tickState === 'sent' ? <Check size={18} strokeWidth={2.1} color={tokens.accent.sent} /> : null}
        {tickState === 'project' ? <Circle size={16} strokeWidth={2.1} color={tokens.accent.season} /> : null}
      </Pressable>
      {onLog ? (
        <Pressable
          testID={`quick-log-${id}`}
          accessibilityLabel={logLabel}
          accessibilityRole="button"
          onPress={() => onLog(id)}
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
}

/** A guidebook route. */
export const RouteListRow = memo(function RouteListRow({
  route,
  place,
  ...row
}: RowProps & {
  route: Route;
  /** e.g. "Cantabaco · Area 5", or less when a heading already says it. */
  place: string;
}) {
  const tickLabel = row.tickState === 'sent' ? 'sent' : row.tickState === 'project' ? 'project' : '';
  return (
    <RowFrame
      {...row}
      id={route.id}
      name={route.name}
      badge={<GradeBadge gradeFr={route.gradeFr} />}
      meta={[place, ...routeSpecs(route)].filter(Boolean).join(' · ')}
      label={[route.name, route.gradeFr, place, route.ropeWarning ? 'rope warning' : '', tickLabel].filter(Boolean).join(', ')}
      logLabel={['Log ' + route.name, place].filter(Boolean).join(', ')}
      rope={!!route.ropeWarning}
    />
  );
});

/** Any route in the nationwide list. A reference route looks the same, with only the details its source has. */
export const ListedRouteRow = memo(function ListedRouteRow({
  listed,
  place,
  ...row
}: RowProps & { listed: ListedRoute; place: string }) {
  const { gradeSystem } = useTheme();
  if (listed.guide) return <RouteListRow {...row} route={listed.guide} place={place} />;
  if (!listed.reference) return null;
  const grade = referenceGrade(listed.reference, gradeSystem);
  const specs = referenceSpecs(listed.reference);
  return (
    <RowFrame
      {...row}
      id={listed.id}
      name={listed.name}
      badge={<GradeBadge label={grade} band={listed.band} />}
      meta={[place, specs].filter(Boolean).join(' · ')}
      label={[listed.name, grade || 'no grade', place, specs].filter(Boolean).join(', ')}
      logLabel={['Log ' + listed.name, place].filter(Boolean).join(', ')}
    />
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
