import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronRight, Map as MapIcon, Moon, Sun } from 'lucide-react-native';
import { CRAGS } from '../../data';
import type { GradeSystem } from '../../data/schema';
import type { RegionSummary } from '../../lib/ph-regions';
import { useTheme } from '../../theme/ThemeProvider';
import { tabBarSpace } from '../../theme/layout';
import { primitives, typography } from '../../theme/tokens';
import { CragCard } from '../crags/CragCard';
import { PosterHeader } from '../ui/PosterHeader';
import { InstrumentButton, OfflinePill } from '../ui/Primitives';

const CRAG_ORDER = ['cantabaco', 'poog', 'danao', 'mansorela'];

export interface CragsListViewProps {
  activeRegions: RegionSummary[];
  onSwitchToMap: () => void;
  onOpenCrag: (cragId: string) => void;
  onJumpToRegionOnMap: (regionId: string) => void;
  onCycleGradeSystem: () => void;
  gradeSystem: GradeSystem;
}

export function CragsListView({
  activeRegions,
  onSwitchToMap,
  onOpenCrag,
  onJumpToRegionOnMap,
  onCycleGradeSystem,
  gradeSystem,
}: CragsListViewProps) {
  const { tokens, themeName, toggleTheme } = useTheme();
  const insets = useSafeAreaInsets();

  const orderedCrags = useMemo(() => {
    const rank = new Map(CRAG_ORDER.map((id, i) => [id, i]));
    return [...CRAGS].sort(
      (a, b) => (rank.get(a.id) ?? 99) - (rank.get(b.id) ?? 99),
    );
  }, []);

  return (
    <ScrollView
      testID="crags-list-view"
      style={[styles.screen, { backgroundColor: tokens.bg.canvas }]}
      contentContainerStyle={{
        paddingBottom: tabBarSpace(insets.bottom) + primitives.spacing.xl,
      }}
    >
      <PosterHeader
        imageKey="hero-cebu"
        kicker="SUGBOCRAGS · FIELD GUIDEBOOK"
        title="CEBU"
        accentLine="LIMESTONE"
        specs={['4 CRAGS', '23 SECTORS', '250 ROUTES', '279 PITCHES']}
        topLeft={<OfflinePill onDarkPoster />}
        topRight={
          <>
            <InstrumentButton
              label="MAP"
              onPress={onSwitchToMap}
              compact
              onDarkPoster
              icon={<MapIcon size={12} strokeWidth={1.5} color={primitives.chalk[200]} />}
              testID="home-mode-map"
            />
            <InstrumentButton
              label={gradeSystem}
              onPress={onCycleGradeSystem}
              compact
              onDarkPoster
              testID="grade-system-toggle"
            />
            <InstrumentButton
              label={themeName === 'canopy-dark' ? 'CHALK' : 'DARK'}
              onPress={toggleTheme}
              compact
              onDarkPoster
              icon={
                themeName === 'canopy-dark' ? (
                  <Sun size={12} strokeWidth={1.5} color={primitives.chalk[200]} />
                ) : (
                  <Moon size={12} strokeWidth={1.5} color={primitives.chalk[200]} />
                )
              }
              testID="theme-toggle"
            />
          </>
        }
      />

      <View style={styles.listSection}>
        <View style={styles.sectionHeaderRow}>
          <Text style={[typography.microLabel, { color: tokens.text.secondary }]}>
            CEBU CRAGS
          </Text>
          <Text style={[typography.specMono, { color: tokens.text.secondary }]}>
            {orderedCrags.length} AREAS
          </Text>
        </View>

        <View style={styles.cardList}>
          {orderedCrags.map((crag) => (
            <CragCard
              key={crag.id}
              crag={crag}
              onPress={() => onOpenCrag(crag.id)}
            />
          ))}
        </View>
      </View>

      <View style={styles.listSection}>
        <View style={styles.sectionHeaderRow}>
          <Text style={[typography.microLabel, { color: tokens.text.secondary }]}>
            PHILIPPINES REGIONS
          </Text>
          <Text style={[typography.specMono, { color: tokens.text.secondary }]}>
            {activeRegions.length} ACTIVE
          </Text>
        </View>

        <View style={[styles.regionTable, { borderBottomColor: tokens.border.hairline }]}>
          {activeRegions.map((summary) => {
            const counts = [
              summary.cragCount > 0
                ? `${summary.cragCount} ${summary.cragCount === 1 ? 'CRAG' : 'CRAGS'}`
                : null,
              summary.gymCount > 0
                ? `${summary.gymCount} ${summary.gymCount === 1 ? 'GYM' : 'GYMS'}`
                : null,
            ]
              .filter(Boolean)
              .join(' · ');

            return (
              <Pressable
                key={summary.region.id}
                testID={`list-region-${summary.region.id}`}
                accessibilityRole="button"
                accessibilityLabel={`${summary.region.name}, ${counts}`}
                onPress={() => onJumpToRegionOnMap(summary.region.id)}
                style={({ pressed }) => [
                  styles.regionRow,
                  {
                    borderTopColor: tokens.border.hairline,
                    backgroundColor: pressed ? tokens.bg.surfaceRaised : tokens.bg.surface,
                  },
                ]}
              >
                <View style={styles.regionMain}>
                  <Text
                    style={[typography.routeTitle, { color: tokens.text.primary }]}
                    numberOfLines={1}
                  >
                    {summary.region.name}
                  </Text>
                  <Text style={[typography.specMono, { color: tokens.text.secondary }]}>
                    {summary.region.islandGroup.toUpperCase()} · {counts}
                  </Text>
                </View>
                <ChevronRight size={16} strokeWidth={1.6} color={tokens.text.secondary} />
              </Pressable>
            );
          })}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  listSection: {
    paddingHorizontal: primitives.spacing.lg,
    paddingTop: primitives.spacing.xl,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: primitives.spacing.md,
  },
  cardList: {
    gap: primitives.spacing.md,
  },
  regionTable: {
    borderBottomWidth: 1,
  },
  regionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 56,
    paddingHorizontal: primitives.spacing.md,
    paddingVertical: primitives.spacing.sm,
    borderTopWidth: 1,
    gap: primitives.spacing.sm,
  },
  regionMain: {
    flex: 1,
    gap: 2,
  },
});
