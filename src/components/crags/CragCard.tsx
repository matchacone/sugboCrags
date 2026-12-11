import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { ChevronRight } from 'lucide-react-native';
import type { Crag } from '../../data/schema';
import { formatGrade } from '../../lib/grades';
import { bestMonthsLabel, getSeasonStatus } from '../../lib/seasonality';
import { useTheme } from '../../theme/ThemeProvider';
import { primitives, typography } from '../../theme/tokens';
import { shape } from '../../theme/shape';
import { POSTER_IMAGES, type PosterImageKey } from '../ui/PosterHeader';

function posterKeyForCrag(cragId: string): PosterImageKey {
  if (
    cragId === 'cantabaco' ||
    cragId === 'poog' ||
    cragId === 'mansorela' ||
    cragId === 'danao'
  ) {
    return cragId;
  }
  return 'hero-cebu';
}

export function CragCard({
  crag,
  onPress,
}: {
  crag: Crag;
  onPress: () => void;
}) {
  const { gradeSystem } = useTheme();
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
        { opacity: pressed ? 0.9 : 1 },
      ]}
    >
      <Image
        source={POSTER_IMAGES[posterKeyForCrag(crag.id)]}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        transition={0}
        cachePolicy="memory-disk"
      />
      <View style={[StyleSheet.absoluteFill, styles.scrimTop]} pointerEvents="none" />
      <View style={styles.scrimBottom} pointerEvents="none" />

      <View style={styles.content}>
        <View style={styles.topRow}>
          <Text style={[typography.microLabel, styles.location]} numberOfLines={1}>
            {crag.municipality} · {crag.region}
          </Text>
          <View style={styles.topRight}>
            <View
              style={[
                styles.seasonTag,
                {
                  borderColor:
                    season === 'prime'
                      ? primitives.earth.ochre400
                      : 'rgba(242, 242, 240, 0.24)',
                },
              ]}
            >
              <Text
                style={[
                  typography.microLabel,
                  styles.seasonText,
                  {
                    color:
                      season === 'prime'
                        ? primitives.earth.ochre400
                        : primitives.chalk[200],
                  },
                ]}
              >
                {season === 'prime' ? `PRIME · ${seasonWindow}` : seasonWindow}
              </Text>
            </View>
            <ChevronRight
              size={16}
              strokeWidth={1.6}
              color={primitives.chalk[200]}
            />
          </View>
        </View>

        <View style={styles.middleBlock}>
          <Text style={[typography.sectionHeader, styles.name]} numberOfLines={1}>
            {crag.name}
          </Text>
          <Text style={[typography.bodyEditorial, styles.summary]} numberOfLines={2}>
            {crag.summary}
          </Text>
        </View>

        <View style={styles.bottomRow}>
          <Text
            style={[typography.specMono, styles.specs]}
            numberOfLines={1}
          >
            {specs}
          </Text>
          <View style={styles.gradePill}>
            <Text style={[typography.gradeMono, styles.gradeText]} numberOfLines={1}>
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
    minHeight: 184,
    backgroundColor: primitives.basalt[950],
    borderWidth: 1,
    borderColor: 'rgba(242, 242, 240, 0.16)',
    ...shape.card,
    overflow: 'hidden',
  },
  scrimTop: {
    backgroundColor: 'rgba(10, 10, 10, 0.42)',
  },
  scrimBottom: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '72%',
    backgroundColor: 'rgba(10, 10, 10, 0.62)',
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
    color: primitives.chalk[200],
  },
  topRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  seasonTag: {
    borderWidth: 1,
    ...shape.tag,
    paddingHorizontal: 7,
    paddingVertical: 3,
    backgroundColor: 'rgba(10, 10, 10, 0.52)',
  },
  seasonText: {
    fontSize: 10,
    lineHeight: 12,
  },
  middleBlock: {
    gap: 4,
  },
  name: {
    color: primitives.chalk[100],
    fontSize: 24,
    lineHeight: 26,
  },
  summary: {
    color: primitives.chalk[200],
    fontSize: 13,
    lineHeight: 18,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: primitives.spacing.sm,
    paddingTop: primitives.spacing.sm,
    borderTopWidth: 1,
    borderTopColor: 'rgba(242, 242, 240, 0.14)',
  },
  specs: {
    flex: 1,
    color: primitives.chalk[200],
    fontSize: 11,
    lineHeight: 15,
  },
  gradePill: {
    borderWidth: 1,
    borderColor: 'rgba(242, 242, 240, 0.32)',
    ...shape.tag,
    paddingHorizontal: 8,
    paddingVertical: 3,
    backgroundColor: 'rgba(10, 10, 10, 0.58)',
  },
  gradeText: {
    color: primitives.chalk[100],
    fontSize: 12,
    lineHeight: 15,
  },
});
