import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ChevronDown, ChevronRight, ChevronUp } from 'lucide-react-native';
import { getRegionalRoutes } from '../../data';
import type { RegionalWall } from '../../data/schema';
import {
  convertFrench,
  countRegionalRoutes,
  regionalGradeLabel,
  regionalGradeRange,
  regionalRouteSpecs,
} from '../../lib/regional-routes';
import { referenceId } from '../../lib/route-list';
import { TOUCH_TARGET_MIN } from '../../theme/layout';
import { useTheme } from '../../theme/ThemeProvider';
import { m3Typography, primitives, typography } from '../../theme/tokens';
import { SourceLink } from '../field/parts';
import { ElevatedCard, FilledTonalButton } from '../ui/M3';

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

function Wall({
  wall,
  defaultOpen,
}: {
  wall: RegionalWall;
  defaultOpen: boolean;
}) {
  const { colorScheme, gradeSystem } = useTheme();
  const router = useRouter();
  const [open, setOpen] = useState(defaultOpen);
  const Chevron = open ? ChevronUp : ChevronDown;
  const divider = { borderTopColor: colorScheme.outlineVariant };

  return (
    <View style={[styles.wall, divider]}>
      <Pressable
        testID={`wall-${wall.id}`}
        accessibilityRole="button"
        accessibilityLabel={`${wall.name}, ${plural(wall.routes.length, 'route')}`}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((v) => !v)}
        style={({ pressed }) => [
          styles.wallHead,
          pressed && { backgroundColor: colorScheme.surfaceContainerHigh },
        ]}
      >
        <Text style={[m3Typography.titleMedium, styles.flex, { color: colorScheme.onSurface }]}>
          {wall.name}
        </Text>
        <Text style={[typography.specMono, { color: colorScheme.onSurfaceVariant }]}>
          {plural(wall.routes.length, 'route')}
        </Text>
        <Chevron size={18} strokeWidth={1.75} color={colorScheme.onSurfaceVariant} />
      </Pressable>
      {open
        ? wall.routes.map((route) => {
            const grade = regionalGradeLabel(route, gradeSystem);
            const specs = regionalRouteSpecs(route);
            return (
              <Pressable
                key={route.theCragId}
                testID={`regional-route-${route.theCragId}`}
                accessibilityRole="button"
                accessibilityLabel={[route.name, grade, specs].filter(Boolean).join(', ')}
                onPress={() =>
                  router.push({
                    pathname: '/route/[routeId]',
                    params: { routeId: referenceId(route.theCragId), from: 'crag' },
                  })
                }
                style={({ pressed }) => [
                  styles.route,
                  divider,
                  pressed && { backgroundColor: colorScheme.surfaceContainerHigh },
                ]}
              >
                <View style={styles.flex}>
                  <Text style={[m3Typography.bodyMedium, { color: colorScheme.onSurface }]}>
                    {route.name}
                  </Text>
                  {specs ? (
                    <Text style={[m3Typography.bodySmall, { color: colorScheme.onSurfaceVariant }]}>
                      {specs}
                    </Text>
                  ) : null}
                </View>
                <Text style={[m3Typography.labelMedium, { color: colorScheme.onSurface }]}>{grade}</Text>
                <ChevronRight size={16} strokeWidth={1.75} color={colorScheme.onSurfaceVariant} />
              </Pressable>
            );
          })
        : null}
    </View>
  );
}

/** Makes each tap a new link, so Routes applies the crag again after its filters were changed. */
let browseCount = 0;

/** Reference walls and routes for an overview crag (SPEC §5.6.1). Not guidebook data: never tickable. */
export function RegionalRoutes({ cragId, openWallId }: { cragId: string; openWallId?: string }) {
  const { colorScheme, gradeSystem } = useTheme();
  const router = useRouter();
  const list = getRegionalRoutes(cragId);
  const range = list ? regionalGradeRange(list) : null;

  return (
    <ElevatedCard
      testID="overview-crag-routes"
      style={[styles.card, { backgroundColor: colorScheme.surfaceContainer }]}
    >
      <Text
        accessibilityRole="header"
        style={[m3Typography.titleLarge, { color: colorScheme.onSurface }]}
      >
        {list ? 'Walls & routes' : 'No route list yet'}
      </Text>
      {list ? (
        <>
          <Text
            testID="overview-crag-route-stats"
            style={[typography.specMono, { color: colorScheme.onSurfaceVariant }]}
          >
            {[
              plural(countRegionalRoutes(list), 'sport route'),
              range
                ? `${convertFrench(range.min, gradeSystem)}–${convertFrench(range.max, gradeSystem)}`
                : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </Text>
          <Text style={[m3Typography.bodySmall, { color: colorScheme.onSurfaceVariant }]}>
            Listed on theCrag, not checked by SugboCrags. Some routes have hazard notes there, such as
            loose rock or worn bolts. Check them and ask local climbers before you climb.
          </Text>
          <View style={styles.credit}>
            <SourceLink
              label="Route data: theCrag"
              url={list.theCragUrl}
              accessibilityLabel="Route data from theCrag"
            />
          </View>
          <FilledTonalButton
            testID="overview-browse-routes"
            label="Browse routes"
            compact
            onPress={() =>
              router.push({ pathname: '/routes', params: { cragId, search: 'overview-' + ++browseCount } })
            }
          />
          <View>
            {list.walls.map((wall) => (
              <Wall
                key={wall.id}
                wall={wall}
                defaultOpen={list.walls.length === 1 || wall.id === openWallId}
              />
            ))}
          </View>
        </>
      ) : (
        <Text style={[m3Typography.bodyMedium, { color: colorScheme.onSurfaceVariant }]}>
          Check the sources below or ask local climbers about routes here.
        </Text>
      )}
    </ElevatedCard>
  );
}

const styles = StyleSheet.create({
  card: { gap: primitives.spacing.sm },
  credit: { flexDirection: 'row' },
  flex: { flex: 1 },
  wall: { borderTopWidth: StyleSheet.hairlineWidth },
  wallHead: {
    minHeight: TOUCH_TARGET_MIN,
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.sm,
    paddingVertical: primitives.spacing.sm,
  },
  route: {
    minHeight: TOUCH_TARGET_MIN,
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.sm,
    paddingVertical: primitives.spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
