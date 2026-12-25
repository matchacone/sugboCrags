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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Building2, ChevronLeft, Compass, Mountain, Navigation } from 'lucide-react-native';
import type { Crag, GradeSystem, Gym, GymStatus, RegionalCrag } from '../../data/schema';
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
import { m3Shape, shape } from '../../theme/shape';
import { m3Typography, primitives, typography, type M3ColorScheme } from '../../theme/tokens';
import { Chip } from '../routes/Chip';
import { GYM_STATUS_LABEL } from '../field/GymsList';
import { openDirections } from '../field/parts';
import { FilledButton, FilledTonalButton, OutlinedButton } from '../ui/M3';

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

function gymTone(status: GymStatus, colorScheme: M3ColorScheme) {
  if (status === 'open') {
    return { bg: colorScheme.secondaryContainer, fg: colorScheme.onSecondaryContainer, dot: colorScheme.secondary };
  }
  if (status === 'coming-soon') {
    return { bg: colorScheme.tertiaryContainer, fg: colorScheme.onTertiaryContainer, dot: colorScheme.tertiary };
  }
  return { bg: colorScheme.errorContainer, fg: colorScheme.onErrorContainer, dot: colorScheme.error };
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
        m3Shape.extraLarge,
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
          <Text style={[m3Typography.labelSmall, { color: colorScheme.onSurface }]}>
            ALL PH
          </Text>
        </Pressable>

        <View style={styles.headerText}>
          <Text
            style={[m3Typography.titleSmall, styles.regionName, { color: colorScheme.onSurface }]}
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
                m3Shape.small,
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
                  m3Typography.labelMedium,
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
  const { colorScheme, showToast } = useTheme();
  const router = useRouter();
  const season = getSeasonStatus(crag, currentMonth);
  const seasonWindow = bestMonthsLabel(crag.bestMonths).toUpperCase();
  const routeCount = crag.sectors.reduce((sum, s) => sum + s.routes.length, 0);
  const minG = formatGrade(crag.gradeRangeFr.min, gradeSystem);
  const maxG = formatGrade(crag.gradeRangeFr.max, gradeSystem);

  return (
    <View style={styles.previewInner}>
      <View style={styles.badgeRow}>
        <View style={[styles.badgePill, { backgroundColor: colorScheme.primaryContainer }]}>
          <Text style={[m3Typography.labelSmall, { color: colorScheme.onPrimaryContainer }]}>
            Full guide
          </Text>
        </View>
        <View
          style={[
            styles.badgePill,
            {
              backgroundColor:
                season === 'prime' ? colorScheme.secondaryContainer : colorScheme.surfaceContainerHigh,
            },
          ]}
        >
          <Text
            style={[
              m3Typography.labelSmall,
              {
                color:
                  season === 'prime' ? colorScheme.onSecondaryContainer : colorScheme.onSurfaceVariant,
              },
            ]}
          >
            {season === 'prime' ? `Prime · ${seasonWindow}` : seasonWindow}
          </Text>
        </View>
      </View>

      <Text
        style={[m3Typography.titleLarge, { color: colorScheme.onSurface }]}
        numberOfLines={1}
      >
        {crag.name}
      </Text>

      <Text style={[typography.specMono, { color: colorScheme.onSurfaceVariant }]} numberOfLines={1}>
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
        <FilledButton
          testID="pin-open-crag"
          label="Open guide"
          accessibilityLabel={`Open guide for ${crag.name}`}
          compact
          icon={<Compass size={16} strokeWidth={2} color={colorScheme.onPrimary} />}
          onPress={() => router.push({ pathname: '/crag/[cragId]', params: { cragId: crag.id } })}
          style={styles.flexAction}
        />
        <FilledTonalButton
          testID="pin-browse-routes"
          label="Routes"
          tone="surface"
          compact
          onPress={() => onBrowseRoutes(crag.id)}
        />
        <OutlinedButton
          testID="pin-crag-maps"
          label="Maps"
          compact
          icon={<Navigation size={14} strokeWidth={2} color={colorScheme.onSurface} />}
          onPress={() => void openDirections(crag.coordinates.googleMapsQuery, showToast)}
        />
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
  const { colorScheme, showToast } = useTheme();
  const router = useRouter();
  const isActive = crag.status === 'active';

  return (
    <View style={styles.previewInner}>
      <View style={styles.badgeRow}>
        <View
          style={[
            styles.badgePill,
            {
              backgroundColor: isActive ? colorScheme.secondaryContainer : colorScheme.errorContainer,
            },
          ]}
        >
          <View
            style={[
              styles.statusDot,
              { backgroundColor: isActive ? colorScheme.secondary : colorScheme.error },
            ]}
          />
          <Text
            style={[
              m3Typography.labelSmall,
              { color: isActive ? colorScheme.onSecondaryContainer : colorScheme.onErrorContainer },
            ]}
          >
            {isActive ? 'Active crag' : crag.status === 'closed' ? 'Closed' : 'Unverified'}
          </Text>
        </View>
        <View style={[styles.badgePill, { backgroundColor: colorScheme.surfaceContainerHigh }]}>
          <Text style={[m3Typography.labelSmall, { color: colorScheme.onSurfaceVariant }]}>
            Overview
          </Text>
        </View>
      </View>

      <Text
        style={[m3Typography.titleLarge, { color: colorScheme.onSurface }]}
        numberOfLines={1}
      >
        {crag.name}
      </Text>

      <Text style={[typography.specMono, { color: colorScheme.onSurfaceVariant }]} numberOfLines={1}>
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
        style={[m3Typography.bodySmall, { color: colorScheme.onSurfaceVariant }]}
        numberOfLines={2}
      >
        {crag.summary}
      </Text>

      <View style={styles.actionsRow}>
        <FilledButton
          testID={`crag-info-${crag.id}`}
          label="Details"
          accessibilityLabel={`Details for ${crag.name}`}
          compact
          onPress={() => router.push({ pathname: '/crag-overview', params: { cragId: crag.id } })}
          style={styles.flexAction}
        />
        <FilledTonalButton
          testID={`crag-maps-${crag.id}`}
          label="Directions"
          tone="surface"
          compact
          icon={<Navigation size={15} strokeWidth={2} color={colorScheme.onSurface} />}
          onPress={() => void openDirections(`${crag.name} ${crag.province} Philippines`, showToast)}
          style={styles.flexAction}
        />
      </View>
    </View>
  );
}

function GymPreview({ gym }: { gym: Gym }) {
  const { colorScheme, showToast } = useTheme();
  const router = useRouter();
  const tone = gymTone(gym.status, colorScheme);

  return (
    <View style={styles.previewInner}>
      <View style={styles.badgeRow}>
        <View style={[styles.badgePill, { backgroundColor: tone.bg }]}>
          <View style={[styles.statusDot, { backgroundColor: tone.dot }]} />
          <Text style={[m3Typography.labelSmall, { color: tone.fg }]}>
            {GYM_STATUS_LABEL[gym.status]}
          </Text>
        </View>
        <View style={[styles.badgePill, { backgroundColor: colorScheme.surfaceContainerHigh }]}>
          <Text style={[m3Typography.labelSmall, { color: colorScheme.onSurfaceVariant }]}>
            Indoor gym
          </Text>
        </View>
      </View>

      <Text
        style={[m3Typography.titleLarge, { color: colorScheme.onSurface }]}
        numberOfLines={1}
      >
        {gym.name}
      </Text>

      <Text style={[typography.specMono, { color: colorScheme.onSurfaceVariant }]} numberOfLines={1}>
        {[...gym.disciplines, gym.locationSummary || gym.city]
          .join(' · ')
          .toUpperCase()}
      </Text>

      <Text
        style={[m3Typography.bodySmall, { color: colorScheme.onSurfaceVariant }]}
        numberOfLines={2}
      >
        {gym.approxLocation && gym.approxLocation.precision !== 'venue'
          ? 'Approximate pin. Use Maps for directions. '
          : ''}
        {gym.description}
      </Text>

      <View style={styles.actionsRow}>
        <FilledButton
          testID={`gym-info-${gym.id}`}
          label="Details"
          accessibilityLabel={`Details for ${gym.name}`}
          compact
          onPress={() => router.push({ pathname: '/gym', params: { gymId: gym.id } })}
          style={styles.flexAction}
        />
        <FilledTonalButton
          testID={`gym-maps-${gym.id}`}
          label="Directions"
          tone="surface"
          compact
          icon={<Navigation size={15} strokeWidth={2} color={colorScheme.onSurface} />}
          onPress={() => void openDirections(gym.googleMapsQuery, showToast)}
          style={styles.flexAction}
        />
      </View>
    </View>
  );
}

const STRIP_HIT_SLOP = { top: 6, bottom: 6 };

const styles = StyleSheet.create({
  panel: {
    position: 'absolute',
    left: primitives.spacing.md,
    right: primitives.spacing.md,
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
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 38,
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
    gap: 6,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.xs,
  },
  badgePill: {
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
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.sm,
    marginTop: 4,
  },
  flexAction: {
    flex: 1,
  },
  pinStrip: {
    paddingHorizontal: primitives.spacing.md,
    gap: primitives.spacing.sm,
  },
  stripChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 38,
    borderWidth: 1,
    paddingHorizontal: primitives.spacing.md,
    paddingVertical: primitives.spacing.xs,
    maxWidth: 180,
  },
});
