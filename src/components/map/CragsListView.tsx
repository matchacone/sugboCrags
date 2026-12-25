import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { CragDetailsButton } from './CragDetailsButton';
import { GymDetailsButton } from './GymDetailsButton';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MapPin as MapPinIcon } from 'lucide-react-native';
import type { MapPin, RegionSummary } from '../../lib/ph-regions';
import { useTheme } from '../../theme/ThemeProvider';
import { tabBarSpace } from '../../theme/layout';
import { m3Shape } from '../../theme/shape';
import { m3Typography, primitives, typography } from '../../theme/tokens';
import { CragCard } from '../crags/CragCard';
import { GYM_STATUS_LABEL, gymStatusColor } from '../field/GymsList';
import { LinkChip, instagramUrl, isHttpUrl, mapsUrl, urlHost } from '../field/parts';
import { BrandMark } from '../ui/BrandMark';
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

export function CragsListView({
  selectedSummary,
  onChangeMode,
  onSearch,
  onOpenCrag,
}: CragsListViewProps) {
  const { scrollRate, tokens, colorScheme } = useTheme();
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
  const regionCounts = [
    selectedSummary && selectedSummary.cragCount > 0
      ? `${selectedSummary.cragCount} ${selectedSummary.cragCount === 1 ? 'CRAG' : 'CRAGS'}`
      : null,
    selectedSummary && selectedSummary.gymCount > 0
      ? `${selectedSummary.gymCount} ${selectedSummary.gymCount === 1 ? 'GYM' : 'GYMS'}`
      : null,
  ].filter((x): x is string => Boolean(x));

  return (
    <View
      testID="crags-list-view"
      style={[styles.screen, { backgroundColor: tokens.bg.canvas }]}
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
              { borderColor: tokens.border.strong },
            ]}
          >
            <MapPinIcon size={22} strokeWidth={1.5} color={tokens.text.secondary} />
          </View>

          <Text style={[typography.microLabel, { color: tokens.text.secondary }]}>
            LIST VIEW
          </Text>
          <Text
            style={[
              typography.sectionHeader,
              styles.emptyTitle,
              { color: tokens.text.primary },
            ]}
          >
            No region picked yet
          </Text>
          <Text
            style={[
              typography.bodyEditorial,
              styles.emptyBody,
              { color: tokens.text.secondary },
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
                styles.regionHeader,
                {
                  paddingTop: insets.top + 68,
                  borderBottomColor: tokens.border.hairline,
                },
              ]}
            >
              <Text style={[typography.microLabel, { color: tokens.text.secondary }]}>
                {selectedSummary.region.islandGroup.toUpperCase()}
              </Text>
              <Text
                style={[
                  typography.displayHero,
                  styles.regionTitle,
                  { color: tokens.text.primary },
                ]}
              >
                {selectedSummary.region.name}
              </Text>
              <View style={styles.regionMetaRow}>
                {totalCrags > 0 && gymPins.length > 0 ? (
                  <Text style={[typography.specMono, { color: tokens.text.secondary }]}>
                    {regionCounts.join(' · ')}
                  </Text>
                ) : null}
                <InstrumentButton
                  testID="list-change-region"
                  label="Change region"
                  compact
                  onPress={() => onChangeMode('map')}
                  style={styles.changeRegionBtn}
                />
              </View>
            </View>
          )}

          {totalCrags > 0 ? (
            <View style={styles.listSection}>
              <View style={styles.sectionHeaderRow}>
                <Text style={[typography.microLabel, { color: tokens.text.secondary }]}>
                  {hasCebuFull ? 'CEBU CRAGS' : 'OUTDOOR CRAGS'}
                </Text>
                <Text style={[typography.specMono, { color: tokens.text.secondary }]}>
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
                    const httpSources = crag.sources.filter(isHttpUrl).slice(0, 2);
                    const meta = [
                      pin.locationLabel,
                      crag.disciplines.join(' / '),
                      crag.approxRouteCount ?? null,
                    ]
                      .filter(Boolean)
                      .join(' · ')
                      .toUpperCase();

                    return (
                      <View
                        key={pin.id}
                        testID={`list-crag-${pin.id}`}
                        style={[
                          styles.itemRow,
                          {
                            borderColor: colorScheme.outlineVariant,
                            backgroundColor: colorScheme.surfaceContainerLow,
                          },
                        ]}
                      >
                        <View style={styles.itemBadgeRow}>
                          <Text
                            style={[typography.microLabel, { color: tokens.text.secondary }]}
                          >
                            OVERVIEW
                          </Text>
                          <Text
                            style={[typography.microLabel, { color: tokens.text.secondary }]}
                          >
                            {crag.status.toUpperCase()} · {crag.confidence.toUpperCase()}
                          </Text>
                        </View>
                        <Text
                          style={[typography.routeTitle, { color: tokens.text.primary }]}
                        >
                          {crag.name}
                        </Text>
                        <Text
                          style={[typography.specMono, { color: tokens.text.secondary }]}
                          numberOfLines={1}
                        >
                          {meta}
                        </Text>
                        <Text
                          style={[typography.bodyEditorial, { color: tokens.text.secondary }]}
                        >
                          {crag.summary}
                        </Text>
                        <ScrollView
                          horizontal
                          showsHorizontalScrollIndicator={false}
                          contentContainerStyle={styles.linksRow}
                        >
                          <CragDetailsButton crag={crag} />
                          <LinkChip
                            label="Maps"
                            url={mapsUrl(`${crag.name} ${crag.province} Philippines`)}
                          />
                          {httpSources.map((src) => (
                            <LinkChip key={src} label={urlHost(src)} url={src} />
                          ))}
                        </ScrollView>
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
                <Text style={[typography.microLabel, { color: tokens.text.secondary }]}>
                  INDOOR GYMS
                </Text>
                <Text style={[typography.specMono, { color: tokens.text.secondary }]}>
                  {gymPins.length} {gymPins.length === 1 ? 'GYM' : 'GYMS'}
                </Text>
              </View>

              <View style={styles.cardList}>
                {gymPins.map((pin) => {
                  const gym = pin.gym!;
                  const statusColor = gymStatusColor(gym.status, tokens);
                  const meta = [...gym.disciplines, gym.locationSummary || gym.city]
                    .join(' · ')
                    .toUpperCase();

                  return (
                    <View
                      key={pin.id}
                      testID={`list-gym-${pin.id}`}
                      style={[
                        styles.itemRow,
                        {
                          borderColor: colorScheme.outlineVariant,
                          backgroundColor: colorScheme.surfaceContainerLow,
                        },
                      ]}
                    >
                      <View style={styles.itemBadgeRow}>
                        <Text
                          style={[
                            typography.routeTitle,
                            styles.gymTitle,
                            { color: tokens.text.primary },
                          ]}
                        >
                          {gym.name}
                        </Text>
                        <Text style={[typography.microLabel, { color: statusColor }]}>
                          {GYM_STATUS_LABEL[gym.status].toUpperCase()}
                        </Text>
                      </View>
                      <Text
                        style={[typography.specMono, { color: tokens.text.secondary }]}
                        numberOfLines={1}
                      >
                        {meta}
                      </Text>
                      {gym.description ? (
                        <Text
                          style={[typography.bodyEditorial, { color: tokens.text.secondary }]}
                        >
                          {gym.description}
                        </Text>
                      ) : null}
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.linksRow}
                      >
                        <GymDetailsButton gym={gym} />
                        <LinkChip label="Maps" url={mapsUrl(gym.googleMapsQuery)} />
                        {gym.websiteUrl ? (
                          <LinkChip label="Website" url={gym.websiteUrl} />
                        ) : null}
                        {gym.instagramHandle ? (
                          <LinkChip
                            label="Instagram"
                            url={instagramUrl(gym.instagramHandle)}
                          />
                        ) : null}
                      </ScrollView>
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
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: primitives.spacing.xs,
  },
  emptyTitle: {
    ...m3Typography.headlineSmall,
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
  regionHeader: {
    paddingHorizontal: primitives.spacing.lg,
    paddingBottom: primitives.spacing.lg,
    borderBottomWidth: 1,
  },
  regionTitle: {
    marginTop: primitives.spacing.xs,
  },
  regionMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: primitives.spacing.sm,
    gap: primitives.spacing.sm,
  },
  changeRegionBtn: {
    marginLeft: 'auto',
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
  table: {
    borderBottomWidth: 1,
  },
  tableAfterCards: {
    marginTop: primitives.spacing.md,
  },
  itemRow: {
    borderWidth: 1,
    ...m3Shape.large,
    padding: primitives.spacing.lg,
    gap: primitives.spacing.xs,
  },
  itemBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: primitives.spacing.sm,
  },
  gymTitle: {
    flex: 1,
  },
  linksRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.xs,
    paddingTop: primitives.spacing.xs,
  },
});
