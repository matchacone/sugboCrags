import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { ChevronRight } from 'lucide-react-native';
import type { Crag } from '../../data/schema';
import { formatGrade } from '../../lib/grades';
import { bestMonthsLabel, getSeasonStatus } from '../../lib/seasonality';
import { useTheme } from '../../theme/ThemeProvider';
import { m3Typography, primitives, typography } from '../../theme/tokens';
import { m3Shape, shape } from '../../theme/shape';
import { POSTER_IMAGES, posterKeyForCrag } from '../ui/PosterHeader';

export function CragCard({
  crag,
  onPress,
}: {
  crag: Crag;
  onPress: () => void;
}) {
  const { colorScheme, gradeSystem } = useTheme();
  const currentMonth = new Date().getMonth() + 1;
  const season = getSeasonStatus(crag, currentMonth);
  const seasonWindow = bestMonthsLabel(crag.bestMonths).toUpperCase();
  const routeCount = crag.sectors.reduce((sum, s) => sum + s.routes.length, 0);
  const minGrade = formatGrade(crag.gradeRangeFr.min, gradeSystem);
  const maxGrade = formatGrade(crag.gradeRangeFr.max, gradeSystem);

  const handlePress = () => {
    void Haptics.selectionAsync().catch(() => {});
    onPress();
  };

  const specs = [
    `${crag.aspect} FACE`,
    crag.access.approachTimeMinutes
      ? `${crag.access.approachTimeMinutes} MIN WALK`
      : `${crag.sectors.length} ${crag.sectors.length === 1 ? 'SECTOR' : 'SECTORS'}`,
    `${routeCount} ROUTES`,
  ]
    .join(' · ')
    .toUpperCase();

  return (
    <Pressable
      testID={`crag-card-${crag.id}`}
      accessibilityRole="button"
      accessibilityLabel={`${crag.name}, ${crag.municipality}, ${routeCount} routes, grades ${minGrade} to ${maxGrade}`}
      onPress={handlePress}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: primitives.basalt[950],
          borderColor: colorScheme.posterOutlineSubtle,
          opacity: pressed ? 0.9 : 1,
        },
      ]}
    >
      <Image
        source={POSTER_IMAGES[posterKeyForCrag(crag.id)]}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        transition={0}
        cachePolicy="memory-disk"
      />
      <View
        style={[StyleSheet.absoluteFill, { backgroundColor: colorScheme.scrimTop }]}
        pointerEvents="none"
      />
      <View
        style={[styles.scrimBottom, { backgroundColor: colorScheme.scrimBottom }]}
        pointerEvents="none"
      />

      <View style={styles.content}>
        <View style={styles.topRow}>
          <Text
            style={[m3Typography.labelSmall, styles.location, { color: colorScheme.onPosterVariant }]}
            numberOfLines={1}
          >
            {crag.municipality} · {crag.region}
          </Text>
          <View style={styles.topRight}>
            <View
              style={[
                styles.seasonTag,
                {
                  backgroundColor: colorScheme.posterSurface,
                  borderColor:
                    season === 'prime'
                      ? primitives.earth.ochre400
                      : colorScheme.posterOutline,
                },
              ]}
            >
              <Text
                style={[
                  m3Typography.labelSmall,
                  styles.seasonText,
                  {
                    color:
                      season === 'prime'
                        ? primitives.earth.ochre400
                        : colorScheme.onPosterVariant,
                  },
                ]}
              >
                {season === 'prime' ? `PRIME · ${seasonWindow}` : seasonWindow}
              </Text>
            </View>
            <ChevronRight
              size={18}
              strokeWidth={1.75}
              color={colorScheme.onPosterVariant}
            />
          </View>
        </View>

        <View style={styles.middleBlock}>
          <Text
            style={[m3Typography.headlineMedium, { color: colorScheme.onPoster }]}
            numberOfLines={1}
          >
            {crag.name}
          </Text>
          <Text
            style={[m3Typography.bodyMedium, { color: colorScheme.onPosterVariant }]}
            numberOfLines={2}
          >
            {crag.summary}
          </Text>
        </View>

        <View style={[styles.bottomRow, { borderTopColor: colorScheme.posterOutlineSubtle }]}>
          <Text
            style={[typography.specMono, styles.specs, { color: colorScheme.onPosterVariant }]}
            numberOfLines={1}
          >
            {specs}
          </Text>
          <View
            style={[
              styles.gradePill,
              {
                borderColor: colorScheme.posterOutline,
                backgroundColor: colorScheme.posterBadgeSurface,
              },
            ]}
          >
            <Text
              style={[typography.gradeMono, styles.gradeText, { color: colorScheme.onPoster }]}
              numberOfLines={1}
            >
              {minGrade}–{maxGrade}
            </Text>
          </View>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: 192,
    borderWidth: 1,
    ...m3Shape.large,
    overflow: 'hidden',
  },
  scrimBottom: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '72%',
  },
  content: {
    flex: 1,
    justifyContent: 'space-between',
    padding: primitives.spacing.lg,
    gap: primitives.spacing.md,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: primitives.spacing.sm,
  },
  location: {
    flex: 1,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  topRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.xs + 2,
  },
  seasonTag: {
    borderWidth: 1,
    ...shape.tag,
    paddingHorizontal: primitives.spacing.sm,
    paddingVertical: 3,
  },
  seasonText: {
    fontSize: 10,
    lineHeight: 12,
  },
  middleBlock: {
    gap: primitives.spacing.xs,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: primitives.spacing.sm,
    paddingTop: primitives.spacing.sm,
    borderTopWidth: 1,
  },
  specs: {
    flex: 1,
    fontSize: 11,
    lineHeight: 15,
  },
  gradePill: {
    borderWidth: 1,
    ...shape.tag,
    paddingHorizontal: primitives.spacing.sm,
    paddingVertical: 3,
  },
  gradeText: {
    fontSize: 12,
    lineHeight: 15,
  },
});
