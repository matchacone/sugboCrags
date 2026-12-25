import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronRight, MapPin as MapPinIcon } from 'lucide-react-native';
import type { GymStatus } from '../../data/schema';
import type { MapPin, RegionSummary } from '../../lib/ph-regions';
import { useTheme } from '../../theme/ThemeProvider';
import { tabBarSpace } from '../../theme/layout';
import { m3Shape } from '../../theme/shape';
import { m3Typography, primitives, typography, type M3ColorScheme } from '../../theme/tokens';
import { CragCard } from '../crags/CragCard';
import { GYM_STATUS_LABEL } from '../field/GymsList';
import { BrandMark } from '../ui/BrandMark';
import { OutlinedButton } from '../ui/M3';
import { PosterHeader } from '../ui/PosterHeader';
import { InstrumentButton, PrimaryButton } from '../ui/Primitives';
import { HomeModeToggle, type HomeViewMode } from './HomeModeToggle';
import { HomeSearchButton } from './HomeSearchButton';

export interface CragsListViewProps {
  selectedSummary: RegionSummary | null;
  onChangeMode: (next: HomeViewMode) => void;
  onSearch: () => void;
  onOpenCrag: (cragId: string) => void;
}

function gymStatusTone(status: GymStatus, colorScheme: M3ColorScheme) {
  if (status === 'open') {
    return { bg: colorScheme.secondaryContainer, fg: colorScheme.onSecondaryContainer, dot: colorScheme.secondary };
  }
  if (status === 'coming-soon') {
    return { bg: colorScheme.tertiaryContainer, fg: colorScheme.onTertiaryContainer, dot: colorScheme.tertiary };
  }
  return { bg: colorScheme.errorContainer, fg: colorScheme.onErrorContainer, dot: colorScheme.error };
}

export function CragsListView({
  selectedSummary,
  onChangeMode,
  onSearch,
  onOpenCrag,
}: CragsListViewProps) {
  const { scrollRate, colorScheme } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const bottomSpace = tabBarSpace(insets.bottom);

  const { fullCragPins, overviewCragPins, gymPins } = useMemo(() => {
    const full: MapPin[] = [];
    const overview: MapPin[] = [];
    const gyms: MapPin[] = [];

    for (const pin of selectedSummary?.pins ?? []) {
      if (pin.kind === 'crag-full' && pin.fullCrag) {
        full.push(pin);
      } else if (pin.kind === 'crag-overview' && pin.regionalCrag) {
        overview.push(pin);
      } else if (pin.kind === 'gym' && pin.gym) {
        gyms.push(pin);
      }
    }

    return { fullCragPins: full, overviewCragPins: overview, gymPins: gyms };
  }, [selectedSummary]);

  const hasCebuFull = fullCragPins.length > 0;
  const totalCrags = fullCragPins.length + overviewCragPins.length;

  return (
    <View
      testID="crags-list-view"
      style={[styles.screen, { backgroundColor: colorScheme.surface }]}
    >
      {!selectedSummary ? (
        <View
          testID="crags-list-empty"
          style={[
            styles.emptyContainer,
            {
              paddingTop: insets.top + 68,
              paddingBottom: bottomSpace + primitives.spacing.xl,
            },
          ]}
        >
          <View
            style={[
              styles.emptyIconCircle,
              {
                backgroundColor: colorScheme.surfaceContainerHigh,
                borderColor: colorScheme.outlineVariant,
              },
            ]}
          >
            <MapPinIcon size={22} strokeWidth={1.75} color={colorScheme.onSurfaceVariant} />
          </View>

          <Text style={[m3Typography.labelMedium, { color: colorScheme.onSurfaceVariant }]}>
            LIST VIEW
          </Text>
          <Text
            style={[
              m3Typography.headlineSmall,
              styles.emptyTitle,
              { color: colorScheme.onSurface },
            ]}
          >
            No region picked yet
          </Text>
          <Text
            style={[
              m3Typography.bodyMedium,
              styles.emptyBody,
              { color: colorScheme.onSurfaceVariant },
            ]}
          >
            Pick a highlighted region on the map to see its crags and gyms.
          </Text>

          <PrimaryButton
            testID="list-open-map"
            label="Pick a region on map"
            onPress={() => onChangeMode('map')}
            style={styles.emptyCta}
          />
        </View>
      ) : (
        <ScrollView
          decelerationRate={scrollRate}
          style={styles.screen}
          contentContainerStyle={{
            paddingBottom: bottomSpace + primitives.spacing.xl,
          }}
        >
          {hasCebuFull ? (
            <PosterHeader
              imageKey="hero-cebu"
              kicker={`${selectedSummary.region.islandGroup.toUpperCase()} · ${selectedSummary.region.name.toUpperCase()}`}
              title="CEBU"
              accentLine="LIMESTONE"
              specs={['4 CRAGS', '23 SECTORS', '250 ROUTES', '279 PITCHES']}
              topLeft={<View style={styles.posterTopSpacer} />}
              minHeight={260}
            >
              <View style={styles.posterActionRow}>
                <InstrumentButton
                  testID="list-change-region"
                  label="Change region"
                  compact
                  onDarkPoster
                  onPress={() => onChangeMode('map')}
                />
              </View>
            </PosterHeader>
          ) : (
            <View
              style={[
                styles.regionHeaderWrap,
                { paddingTop: insets.top + 68 },
              ]}
            >
              <View
                style={[
                  styles.regionHeaderCard,
                  {
                    backgroundColor: colorScheme.surfaceContainerLow,
                    borderColor: colorScheme.outlineVariant,
                  },
                ]}
              >
                <View style={styles.regionBadges}>
                  <View
                    style={[
                      styles.countPill,
                      { backgroundColor: colorScheme.primaryContainer },
                    ]}
                  >
                    <Text
                      style={[
                        m3Typography.labelSmall,
                        { color: colorScheme.onPrimaryContainer },
                      ]}
                    >
                      {selectedSummary.region.islandGroup}
                    </Text>
                  </View>
                  {selectedSummary.cragCount > 0 ? (
                    <View
                      style={[
                        styles.countPill,
                        { backgroundColor: colorScheme.surfaceContainerHigh },
                      ]}
                    >
                      <Text
                        style={[
                          m3Typography.labelSmall,
                          { color: colorScheme.onSurfaceVariant },
                        ]}
                      >
                        {selectedSummary.cragCount}{' '}
                        {selectedSummary.cragCount === 1 ? 'crag' : 'crags'}
                      </Text>
                    </View>
                  ) : null}
                  {selectedSummary.gymCount > 0 ? (
                    <View
                      style={[
                        styles.countPill,
                        { backgroundColor: colorScheme.surfaceContainerHigh },
                      ]}
                    >
                      <Text
                        style={[
                          m3Typography.labelSmall,
                          { color: colorScheme.onSurfaceVariant },
                        ]}
                      >
                        {selectedSummary.gymCount}{' '}
                        {selectedSummary.gymCount === 1 ? 'gym' : 'gyms'}
                      </Text>
                    </View>
                  ) : null}
                </View>

                <Text
                  accessibilityRole="header"
                  style={[m3Typography.headlineMedium, { color: colorScheme.onSurface }]}
                >
                  {selectedSummary.region.name}
                </Text>

                <View style={styles.regionActionRow}>
                  <OutlinedButton
                    testID="list-change-region"
                    label="Change region"
                    compact
                    onPress={() => onChangeMode('map')}
                  />
                </View>
              </View>
            </View>
          )}

          {totalCrags > 0 ? (
            <View style={styles.listSection}>
              <View style={styles.sectionHeaderRow}>
                <Text style={[m3Typography.titleSmall, { color: colorScheme.onSurfaceVariant }]}>
                  {hasCebuFull ? 'Cebu crags' : 'Outdoor crags'}
                </Text>
                <Text style={[typography.specMono, { color: colorScheme.onSurfaceVariant }]}>
                  {totalCrags} {totalCrags === 1 ? 'CRAG' : 'CRAGS'}
                </Text>
              </View>

              {fullCragPins.length > 0 ? (
                <View style={styles.cardList}>
                  {fullCragPins.map((pin) =>
                    pin.fullCrag ? (
                      <CragCard
                        key={pin.id}
                        crag={pin.fullCrag}
                        onPress={() => onOpenCrag(pin.fullCrag!.id)}
                      />
                    ) : null,
                  )}
                </View>
              ) : null}

              {overviewCragPins.length > 0 ? (
                <View
                  style={[
                    styles.cardList,
                    fullCragPins.length > 0 && styles.tableAfterCards,
                  ]}
                >
                  {overviewCragPins.map((pin) => {
                    const crag = pin.regionalCrag!;
                    const isActive = crag.status === 'active';
                    const meta = [
                      pin.locationLabel,
                      crag.approxRouteCount ?? null,
                    ]
                      .filter(Boolean)
                      .join(' · ')
                      .toUpperCase();

                    return (
                      <View key={pin.id} testID={`list-crag-${pin.id}`}>
                        <Pressable
                          testID={`crag-info-${crag.id}`}
                          accessibilityRole="button"
                          accessibilityLabel={`Details for ${crag.name}`}
                          onPress={() =>
                            router.push({
                              pathname: '/crag-overview',
                              params: { cragId: crag.id },
                            })
                          }
                          style={({ pressed }) => [
                            styles.itemCard,
                            {
                              borderColor: colorScheme.outlineVariant,
                              backgroundColor: pressed
                                ? colorScheme.surfaceContainerHigh
                                : colorScheme.surfaceContainerLow,
                            },
                          ]}
                        >
                          <View style={styles.itemTopRow}>
                            <View style={styles.pillRow}>
                              <View
                                style={[
                                  styles.statusPill,
                                  {
                                    backgroundColor: isActive
                                      ? colorScheme.secondaryContainer
                                      : colorScheme.errorContainer,
                                  },
                                ]}
                              >
                                <View
                                  style={[
                                    styles.statusDot,
                                    {
                                      backgroundColor: isActive
                                        ? colorScheme.secondary
                                        : colorScheme.error,
                                    },
                                  ]}
                                />
                                <Text
                                  style={[
                                    m3Typography.labelSmall,
                                    {
                                      color: isActive
                                        ? colorScheme.onSecondaryContainer
                                        : colorScheme.onErrorContainer,
                                    },
                                  ]}
                                >
                                  {isActive ? 'Active' : crag.status === 'closed' ? 'Closed' : 'Unverified'}
                                </Text>
                              </View>
                              <View
                                style={[
                                  styles.tagPill,
                                  {
                                    backgroundColor: colorScheme.surfaceContainerHigh,
                                    borderColor: colorScheme.outlineVariant,
                                  },
                                ]}
                              >
                                <Text
                                  style={[
                                    m3Typography.labelSmall,
                                    { color: colorScheme.onSurfaceVariant },
                                  ]}
                                >
                                  Overview
                                </Text>
                              </View>
                            </View>
                            <ChevronRight
                              size={18}
                              strokeWidth={1.75}
                              color={colorScheme.onSurfaceVariant}
                            />
                          </View>

                          <Text
                            style={[m3Typography.titleMedium, { color: colorScheme.onSurface }]}
                            numberOfLines={1}
                          >
                            {crag.name}
                          </Text>

                          <Text
                            style={[typography.specMono, { color: colorScheme.onSurfaceVariant }]}
                            numberOfLines={1}
                          >
                            {meta}
                          </Text>

                          <Text
                            style={[m3Typography.bodySmall, { color: colorScheme.onSurfaceVariant }]}
                            numberOfLines={2}
                          >
                            {crag.summary}
                          </Text>

                          {crag.disciplines.length > 0 || crag.rockType ? (
                            <View style={styles.tagRow}>
                              {crag.disciplines.map((d) => (
                                <View
                                  key={d}
                                  style={[
                                    styles.tagPill,
                                    {
                                      backgroundColor: colorScheme.surfaceContainer,
                                      borderColor: colorScheme.outlineVariant,
                                    },
                                  ]}
                                >
                                  <Text
                                    style={[
                                      m3Typography.labelSmall,
                                      { color: colorScheme.onSurfaceVariant },
                                    ]}
                                  >
                                    {d.charAt(0).toUpperCase() + d.slice(1)}
                                  </Text>
                                </View>
                              ))}
                              {crag.rockType ? (
                                <View
                                  style={[
                                    styles.tagPill,
                                    {
                                      backgroundColor: colorScheme.surfaceContainer,
                                      borderColor: colorScheme.outlineVariant,
                                    },
                                  ]}
                                >
                                  <Text
                                    style={[
                                      m3Typography.labelSmall,
                                      { color: colorScheme.onSurfaceVariant },
                                    ]}
                                  >
                                    {crag.rockType.charAt(0).toUpperCase() + crag.rockType.slice(1)}
                                  </Text>
                                </View>
                              ) : null}
                            </View>
                          ) : null}
                        </Pressable>
                      </View>
                    );
                  })}
                </View>
              ) : null}
            </View>
          ) : null}

          {gymPins.length > 0 ? (
            <View style={styles.listSection}>
              <View style={styles.sectionHeaderRow}>
                <Text style={[m3Typography.titleSmall, { color: colorScheme.onSurfaceVariant }]}>
                  Indoor gyms
                </Text>
                <Text style={[typography.specMono, { color: colorScheme.onSurfaceVariant }]}>
                  {gymPins.length} {gymPins.length === 1 ? 'GYM' : 'GYMS'}
                </Text>
              </View>

              <View style={styles.cardList}>
                {gymPins.map((pin) => {
                  const gym = pin.gym!;
                  const tone = gymStatusTone(gym.status, colorScheme);

                  return (
                    <View key={pin.id} testID={`list-gym-${pin.id}`}>
                      <Pressable
                        testID={`gym-info-${gym.id}`}
                        accessibilityRole="button"
                        accessibilityLabel={`Details for ${gym.name}`}
                        onPress={() =>
                          router.push({ pathname: '/gym', params: { gymId: gym.id } })
                        }
                        style={({ pressed }) => [
                          styles.itemCard,
                          {
                            borderColor: colorScheme.outlineVariant,
                            backgroundColor: pressed
                              ? colorScheme.surfaceContainerHigh
                              : colorScheme.surfaceContainerLow,
                          },
                        ]}
                      >
                        <View style={styles.itemTopRow}>
                          <View style={styles.pillRow}>
                            <View style={[styles.statusPill, { backgroundColor: tone.bg }]}>
                              <View style={[styles.statusDot, { backgroundColor: tone.dot }]} />
                              <Text style={[m3Typography.labelSmall, { color: tone.fg }]}>
                                {GYM_STATUS_LABEL[gym.status]}
                              </Text>
                            </View>
                            {gym.disciplines.map((d) => (
                              <View
                                key={d}
                                style={[
                                  styles.tagPill,
                                  {
                                    backgroundColor: colorScheme.surfaceContainerHigh,
                                    borderColor: colorScheme.outlineVariant,
                                  },
                                ]}
                              >
                                <Text
                                  style={[
                                    m3Typography.labelSmall,
                                    { color: colorScheme.onSurfaceVariant },
                                  ]}
                                >
                                  {d === 'top-rope'
                                    ? 'Top-rope'
                                    : d.charAt(0).toUpperCase() + d.slice(1)}
                                </Text>
                              </View>
                            ))}
                          </View>
                          <ChevronRight
                            size={18}
                            strokeWidth={1.75}
                            color={colorScheme.onSurfaceVariant}
                          />
                        </View>

                        <Text
                          style={[m3Typography.titleMedium, { color: colorScheme.onSurface }]}
                          numberOfLines={1}
                        >
                          {gym.name}
                        </Text>

                        <View style={styles.locationInline}>
                          <MapPinIcon
                            size={13}
                            strokeWidth={1.75}
                            color={colorScheme.onSurfaceVariant}
                          />
                          <Text
                            style={[
                              m3Typography.bodySmall,
                              styles.locationInlineText,
                              { color: colorScheme.onSurfaceVariant },
                            ]}
                            numberOfLines={1}
                          >
                            {gym.locationSummary || gym.city}
                          </Text>
                        </View>

                        {gym.description ? (
                          <Text
                            style={[m3Typography.bodySmall, { color: colorScheme.onSurfaceVariant }]}
                            numberOfLines={2}
                          >
                            {gym.description}
                          </Text>
                        ) : null}
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            </View>
          ) : null}
        </ScrollView>
      )}

      {/* Pinned floating M3 top bar matching Map mode */}
      <View
        pointerEvents="box-none"
        style={[
          styles.floatingTopBar,
          { top: insets.top + primitives.spacing.sm },
        ]}
      >
        <View
          style={[
            m3Shape.full,
            styles.brandBadge,
            {
              backgroundColor: colorScheme.surfaceContainerHigh,
              borderColor: colorScheme.outlineVariant,
            },
          ]}
        >
          <BrandMark size={26} />
        </View>
        <View style={styles.topActions}>
          <HomeSearchButton onPress={onSearch} />
          <HomeModeToggle mode="list" onChange={onChangeMode} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  floatingTopBar: {
    position: 'absolute',
    left: primitives.spacing.lg,
    right: primitives.spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 10,
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.sm,
  },
  brandBadge: {
    width: 48,
    height: 48,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  posterTopSpacer: {
    height: 36,
  },
  posterActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: primitives.spacing.xl,
    gap: primitives.spacing.sm,
  },
  emptyIconCircle: {
    width: 52,
    height: 52,
    ...m3Shape.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: primitives.spacing.xs,
  },
  emptyTitle: {
    textAlign: 'center',
  },
  emptyBody: {
    textAlign: 'center',
    maxWidth: 300,
    marginBottom: primitives.spacing.md,
  },
  emptyCta: {
    width: '100%',
    maxWidth: 320,
  },
  regionHeaderWrap: {
    paddingHorizontal: primitives.spacing.lg,
  },
  regionHeaderCard: {
    borderWidth: 1,
    ...m3Shape.extraLarge,
    padding: primitives.spacing.lg,
    gap: primitives.spacing.sm,
  },
  regionBadges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: primitives.spacing.xs,
  },
  countPill: {
    paddingHorizontal: primitives.spacing.sm + 2,
    paddingVertical: 4,
    ...m3Shape.full,
  },
  regionActionRow: {
    flexDirection: 'row',
    marginTop: primitives.spacing.xs,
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
  tableAfterCards: {
    marginTop: primitives.spacing.md,
  },
  itemCard: {
    borderWidth: 1,
    ...m3Shape.large,
    padding: primitives.spacing.lg,
    gap: primitives.spacing.xs + 2,
  },
  itemTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: primitives.spacing.sm,
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: primitives.spacing.xs,
    flex: 1,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: primitives.spacing.sm + 2,
    paddingVertical: 3,
    ...m3Shape.full,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: primitives.spacing.xs,
    marginTop: 2,
  },
  tagPill: {
    borderWidth: 1,
    paddingHorizontal: primitives.spacing.sm,
    paddingVertical: 2,
    ...m3Shape.small,
  },
  locationInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  locationInlineText: {
    flex: 1,
  },
});
