import React, { useMemo } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { useRouter } from 'expo-router';
import { InstrumentButton } from '../ui/Primitives';
import { CragDetailsButton } from './CragDetailsButton';
import { GymDetailsButton } from './GymDetailsButton';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Building2, ChevronLeft, Mountain } from 'lucide-react-native';
import type { Crag, GradeSystem, Gym, RegionalCrag } from '../../data/schema';
import { formatGrade } from '../../lib/grades';
import { bestMonthsLabel, getSeasonStatus } from '../../lib/seasonality';
import {
  filterRegionPins,
  type MapPin,
  type PinFilter,
  type RegionSummary,
} from '../../lib/ph-regions';
import { useTheme } from '../../theme/ThemeProvider';
import { tabBarSpace } from '../../theme/layout';
import { shape } from '../../theme/shape';
import { m3Typography, primitives, typography } from '../../theme/tokens';
import { Chip } from '../routes/Chip';
import { GYM_STATUS_LABEL, gymStatusColor } from '../field/GymsList';
import { LinkChip, instagramUrl, isHttpUrl, mapsUrl, urlHost } from '../field/parts';

export interface RegionPinPanelProps {
  summary: RegionSummary;
  selectedPin: MapPin | null;
  pinFilter: PinFilter;
  onChangeFilter: (next: PinFilter) => void;
  onSelectPin: (pin: MapPin) => void;
  onZoomOut: () => void;
  onBrowseRoutes: (cragId: string) => void;
  onLayout?: (e: LayoutChangeEvent) => void;
}

export function RegionPinPanel({
  summary,
  selectedPin,
  pinFilter,
  onChangeFilter,
  onSelectPin,
  onZoomOut,
  onBrowseRoutes,
  onLayout,
}: RegionPinPanelProps) {
  const { colorScheme, gradeSystem } = useTheme();
  const insets = useSafeAreaInsets();
  const filteredPins = useMemo(
    () => filterRegionPins(summary.pins, pinFilter),
    [summary.pins, pinFilter],
  );
  const currentMonth = new Date().getMonth() + 1;

  const countsLabel = [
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
    <View
      testID="region-pin-panel"
      onLayout={onLayout}
      style={[
        styles.panel,
        shape.card,
        {
          bottom: tabBarSpace(insets.bottom) + primitives.spacing.sm,
          backgroundColor: colorScheme.surfaceContainer,
          borderColor: colorScheme.outlineVariant,
        },
      ]}
    >
      {/* Header row */}
      <View style={[styles.headerRow, { borderBottomColor: colorScheme.outlineVariant }]}>
        <Pressable
          testID="map-zoom-out"
          accessibilityRole="button"
          accessibilityLabel="Zoom out to all Philippine regions"
          onPress={onZoomOut}
          hitSlop={6}
          style={({ pressed }) => [
            styles.backBtn,
            shape.pill,
            {
              borderColor: colorScheme.outline,
              backgroundColor: pressed ? colorScheme.surfaceContainerHigh : colorScheme.surfaceContainerLow,
            },
          ]}
        >
          <ChevronLeft size={16} strokeWidth={1.8} color={colorScheme.onSurface} />
          <Text style={[typography.microLabel, { color: colorScheme.onSurface }]}>
            ALL PH
          </Text>
        </Pressable>

        <View style={styles.headerText}>
          <Text
            style={[typography.microLabel, styles.regionName, { color: colorScheme.onSurface }]}
            numberOfLines={1}
            ellipsizeMode="tail"
          >
            {summary.region.name}
          </Text>
          <Text style={[typography.specMono, styles.regionCounts, { color: colorScheme.onSurfaceVariant }]}>
            {countsLabel}
          </Text>
        </View>
      </View>

      {/* Type filter row (only when region has both crags & gyms) */}
      {summary.cragCount > 0 && summary.gymCount > 0 ? (
        <View style={styles.filterRow}>
          <Chip
            testID="region-filter-all"
            label={`All (${summary.pins.length})`}
            selected={pinFilter === 'all'}
            onPress={() => onChangeFilter('all')}
          />
          <Chip
            testID="region-filter-crags"
            label={`Crags (${summary.cragCount})`}
            selected={pinFilter === 'crags'}
            onPress={() => onChangeFilter('crags')}
          />
          <Chip
            testID="region-filter-gyms"
            label={`Gyms (${summary.gymCount})`}
            selected={pinFilter === 'gyms'}
            onPress={() => onChangeFilter('gyms')}
          />
        </View>
      ) : null}

      {/* Selected pin preview */}
      {selectedPin ? (
        <View style={styles.previewBody}>
          {selectedPin.kind === 'crag-full' && selectedPin.fullCrag ? (
            <FullCragPreview
              crag={selectedPin.fullCrag}
              currentMonth={currentMonth}
              gradeSystem={gradeSystem}
              onBrowseRoutes={onBrowseRoutes}
            />
          ) : selectedPin.kind === 'crag-overview' && selectedPin.regionalCrag ? (
            <OverviewCragPreview
              crag={selectedPin.regionalCrag}
              locationLabel={selectedPin.locationLabel}
            />
          ) : selectedPin.gym ? (
            <GymPreview gym={selectedPin.gym} />
          ) : null}
        </View>
      ) : null}

      {/* Horizontal scrollable pin switcher strip */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.pinStrip}
      >
        {filteredPins.map((pin) => {
          const isSelected = pin.id === selectedPin?.id;
          const Icon = pin.kind === 'gym' ? Building2 : Mountain;
          return (
            <Pressable
              key={pin.id}
              testID={`region-pin-item-${pin.id}`}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              hitSlop={STRIP_HIT_SLOP}
              onPress={() => onSelectPin(pin)}
              style={[
                styles.stripChip,
                shape.chip,
                {
                  borderColor: isSelected ? colorScheme.primary : colorScheme.outlineVariant,
                  backgroundColor: isSelected ? colorScheme.primaryContainer : colorScheme.surfaceContainerLow,
                },
              ]}
            >
              <Icon
                size={13}
                strokeWidth={1.8}
                color={isSelected ? colorScheme.onPrimaryContainer : colorScheme.onSurfaceVariant}
              />
              <Text
                style={[
                  typography.microLabel,
                  { color: isSelected ? colorScheme.onPrimaryContainer : colorScheme.onSurfaceVariant },
                ]}
                numberOfLines={1}
              >
                {pin.name}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

function FullCragPreview({
  crag,
  currentMonth,
  gradeSystem,
  onBrowseRoutes,
}: {
  crag: Crag;
  currentMonth: number;
  gradeSystem: GradeSystem;
  onBrowseRoutes: (cragId: string) => void;
}) {
  const { tokens } = useTheme();
  const router = useRouter();
  const season = getSeasonStatus(crag, currentMonth);
  const seasonWindow = bestMonthsLabel(crag.bestMonths).toUpperCase();
  const routeCount = crag.sectors.reduce((sum, s) => sum + s.routes.length, 0);
  const minG = formatGrade(crag.gradeRangeFr.min, gradeSystem);
  const maxG = formatGrade(crag.gradeRangeFr.max, gradeSystem);

  return (
    <View style={styles.previewInner}>
      <View style={styles.badgeRow}>
        <Text style={[typography.microLabel, { color: tokens.text.secondary }]}>
          OUTDOOR CRAG · FULL GUIDE
        </Text>
        <Text
          style={[
            typography.microLabel,
            { color: season === 'prime' ? tokens.accent.season : tokens.text.secondary },
          ]}
        >
          {season === 'prime' ? `PRIME · ${seasonWindow}` : seasonWindow}
        </Text>
      </View>

      <Text
        style={[typography.sectionHeader, styles.cragTitle, { color: tokens.text.primary }]}
        numberOfLines={1}
      >
        {crag.name}
      </Text>

      <Text style={[typography.specMono, { color: tokens.text.secondary }]} numberOfLines={1}>
        {[
          `${crag.aspect} FACE`,
          crag.access.approachTimeMinutes
            ? `${crag.access.approachTimeMinutes} MIN WALK`
            : `${crag.sectors.length} SECTORS`,
          `${routeCount} ROUTES`,
          `${minG}–${maxG}`,
        ]
          .join(' · ')
          .toUpperCase()}
      </Text>

      <View style={styles.actionsRow}>
        <Pressable
          testID="pin-open-crag"
          accessibilityRole="button"
          accessibilityLabel={`Open guide for ${crag.name}`}
          onPress={() => router.push({ pathname: '/crag/[cragId]', params: { cragId: crag.id } })}
          style={({ pressed }) => [
            styles.browseBtn,
            {
              backgroundColor: tokens.accent.primary,
              opacity: pressed ? 0.88 : 1,
            },
          ]}
        >
          <Text style={[m3Typography.labelLarge, { color: tokens.accent.onPrimary }]}>
            Open guide
          </Text>
        </Pressable>

        <InstrumentButton testID="pin-browse-routes" label="Routes" onPress={() => onBrowseRoutes(crag.id)} />
        <LinkChip label="Maps" url={mapsUrl(crag.coordinates.googleMapsQuery)} />
      </View>
    </View>
  );
}

function OverviewCragPreview({
  crag,
  locationLabel,
}: {
  crag: RegionalCrag;
  locationLabel: string;
}) {
  const { tokens } = useTheme();
  const httpSources = crag.sources.filter(isHttpUrl).slice(0, 2);

  return (
    <View style={styles.previewInner}>
      <View style={styles.badgeRow}>
        <Text style={[typography.microLabel, { color: tokens.text.secondary }]}>
          OUTDOOR CRAG · OVERVIEW
        </Text>
        <Text style={[typography.microLabel, { color: tokens.text.secondary }]}>
          {crag.status.toUpperCase()} · {crag.confidence.toUpperCase()}
        </Text>
      </View>

      <Text
        style={[typography.sectionHeader, styles.cragTitle, { color: tokens.text.primary }]}
        numberOfLines={1}
      >
        {crag.name}
      </Text>

      <Text style={[typography.specMono, { color: tokens.text.secondary }]} numberOfLines={1}>
        {[
          locationLabel,
          crag.disciplines.join(' / '),
          crag.approxRouteCount ?? null,
        ]
          .filter(Boolean)
          .join(' · ')
          .toUpperCase()}
      </Text>

      <Text
        style={[typography.bodyEditorial, styles.summaryText, { color: tokens.text.secondary }]}
        numberOfLines={2}
      >
        {crag.summary}
      </Text>

      {crag.accessNotes ? (
        <Text
          style={[typography.specMono, { color: tokens.text.muted }]}
          numberOfLines={1}
        >
          {crag.accessNotes}
        </Text>
      ) : null}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.linksRow}
      >
        <CragDetailsButton crag={crag} />
        <LinkChip label="Maps" url={mapsUrl(`${crag.name} ${crag.province} Philippines`)} />
        {httpSources.map((src) => (
          <LinkChip key={src} label={urlHost(src)} url={src} />
        ))}
      </ScrollView>
    </View>
  );
}

function GymPreview({ gym }: { gym: Gym }) {
  const { tokens } = useTheme();
  const statusColor = gymStatusColor(gym.status, tokens);

  return (
    <View style={styles.previewInner}>
      <View style={styles.badgeRow}>
        <Text style={[typography.microLabel, { color: tokens.accent.multipitch }]}>
          INDOOR GYM
        </Text>
        <Text style={[typography.microLabel, { color: statusColor }]}>
          {GYM_STATUS_LABEL[gym.status].toUpperCase()}
        </Text>
      </View>

      <Text
        style={[typography.sectionHeader, styles.cragTitle, { color: tokens.text.primary }]}
        numberOfLines={1}
      >
        {gym.name}
      </Text>

      <Text style={[typography.specMono, { color: tokens.text.secondary }]} numberOfLines={1}>
        {[...gym.disciplines, gym.locationSummary || gym.city]
          .join(' · ')
          .toUpperCase()}
      </Text>

      <Text
        style={[typography.bodyEditorial, styles.summaryText, { color: tokens.text.secondary }]}
        numberOfLines={2}
      >
        {gym.approxLocation && gym.approxLocation.precision !== 'venue' ? 'Approximate pin. Use Maps for directions. ' : ''}
        {gym.description}
      </Text>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.linksRow}
      >
        <GymDetailsButton gym={gym} />
        <LinkChip label="Maps" url={mapsUrl(gym.googleMapsQuery)} />
        {gym.websiteUrl ? <LinkChip label="Website" url={gym.websiteUrl} /> : null}
        {gym.instagramHandle ? (
          <LinkChip label="Instagram" url={instagramUrl(gym.instagramHandle)} />
        ) : null}
      </ScrollView>
    </View>
  );
}

const STRIP_HIT_SLOP = { top: 6, bottom: 6 };

const styles = StyleSheet.create({
  panel: {
    position: 'absolute',
    left: primitives.spacing.lg,
    right: primitives.spacing.lg,
    borderWidth: 1,
    paddingTop: primitives.spacing.sm,
    paddingBottom: primitives.spacing.sm,
    gap: primitives.spacing.sm,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.sm,
    paddingHorizontal: primitives.spacing.md,
    paddingBottom: primitives.spacing.sm,
    borderBottomWidth: 1,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 40,
    borderWidth: 1,
    paddingHorizontal: primitives.spacing.md,
    paddingVertical: primitives.spacing.xs,
  },
  headerText: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: primitives.spacing.sm,
  },
  regionName: {
    flex: 1,
    flexShrink: 1,
  },
  regionCounts: {
    flexShrink: 0,
  },
  filterRow: {
    flexDirection: 'row',
    gap: primitives.spacing.sm,
    paddingHorizontal: primitives.spacing.md,
  },
  previewBody: {
    paddingHorizontal: primitives.spacing.md,
  },
  previewInner: {
    gap: 4,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: primitives.spacing.sm,
  },
  cragTitle: {
    fontSize: 18,
    lineHeight: 22,
  },
  summaryText: {
    fontSize: 13,
    lineHeight: 18,
  },
  actionsRow: {
    flexWrap: 'wrap',
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.sm,
    marginTop: 4,
  },
  browseBtn: {
    minWidth: 112,
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: primitives.spacing.lg,
    ...shape.pill,
  },
  linksRow: {
    flexDirection: 'row',
    gap: primitives.spacing.sm,
    paddingTop: 4,
  },
  pinStrip: {
    paddingHorizontal: primitives.spacing.md,
    gap: primitives.spacing.sm,
  },
  stripChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    borderWidth: 1,
    paddingHorizontal: primitives.spacing.md,
    paddingVertical: primitives.spacing.sm,
    maxWidth: 180,
  },
});
