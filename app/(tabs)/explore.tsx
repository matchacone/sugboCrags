import React, { useCallback, useMemo, useState } from 'react';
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
import {
  buildRegionSummaries,
  filterRegionPins,
  sortActiveRegionsForQuickBar,
  type MapPin,
  type PinFilter,
} from '../../src/lib/ph-regions';
import { PHILIPPINES } from '../../src/data';
import { useTheme } from '../../src/theme/ThemeProvider';
import { tabBarSpace } from '../../src/theme/layout';
import { shape } from '../../src/theme/shape';
import { primitives, typography } from '../../src/theme/tokens';
import { BrandMark } from '../../src/components/ui/BrandMark';
import { GlassSurface } from '../../src/components/ui/Glass';
import {
  PhilippinesMapCanvas,
  type CameraFocusRequest,
} from '../../src/components/map/PhilippinesMapCanvas';
import { RegionPinPanel } from '../../src/components/map/RegionPinPanel';
import { HomeSearchButton } from '../../src/components/map/HomeSearchButton';
import { PlaceSearch } from '../../src/components/map/PlaceSearch';
import { CragsListView } from '../../src/components/map/CragsListView';
import {
  HomeModeToggle,
  type HomeViewMode,
} from '../../src/components/map/HomeModeToggle';

/** Makes every "See all routes" link new, so the Routes tab applies a search it has shown before. */
let searchCount = 0;

const listedRegions = new Set<string>([...PHILIPPINES.crags, ...PHILIPPINES.gyms].map((place) => place.region));

const QUICK_CHIP_HIT_SLOP = { top: 6, bottom: 6 };

export default function CragsScreen() {
  const { tokens, showToast } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [mode, setMode] = useState<HomeViewMode>('map');
  const [searchQuery, setSearchQuery] = useState<string | null>(null);
  const [selectedRegionId, setSelectedRegionId] = useState<string | null>(null);
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);
  const [pinFilter, setPinFilter] = useState<PinFilter>('all');
  const [panelHeight, setPanelHeight] = useState(250);
  const [cameraFocus, setCameraFocus] = useState<CameraFocusRequest | null>(null);

  const summaries = useMemo(() => buildRegionSummaries(), []);
  const allPins = useMemo(() => summaries.flatMap((s) => s.pins), [summaries]);
  const quickRegions = useMemo(
    () => sortActiveRegionsForQuickBar(summaries),
    [summaries],
  );

  const totals = useMemo(() => {
    let crags = 0;
    let gyms = 0;
    for (const s of quickRegions) {
      crags += s.cragCount;
      gyms += s.gymCount;
    }
    return { regions: quickRegions.length, crags, gyms };
  }, [quickRegions]);

  const selectedSummary = useMemo(
    () => summaries.find((s) => s.region.id === selectedRegionId) ?? null,
    [summaries, selectedRegionId],
  );

  const selectedPin = useMemo(() => {
    if (!selectedSummary) return null;
    const visible = filterRegionPins(selectedSummary.pins, pinFilter);
    return visible.find((p) => p.id === selectedPinId) ?? visible[0] ?? null;
  }, [selectedSummary, pinFilter, selectedPinId]);

  const openRegion = useCallback(
    (regionId: string) => {
      const target = summaries.find((s) => s.region.id === regionId);
      if (!target || !target.hasClimbing) return;
      setSelectedRegionId(regionId);
      setPinFilter('all');
      setSelectedPinId(target.pins[0]?.id ?? null);
      setCameraFocus((prev) => ({ regionId, nonce: (prev?.nonce ?? 0) + 1 }));
    },
    [summaries],
  );

  const handleSelectInactiveRegion = useCallback(
    (regionName: string) => {
      if (listedRegions.has(regionName)) {
        setSearchQuery(regionName);
        return;
      }
      showToast({ message: `No crags or gyms catalogued in ${regionName} yet.` });
    },
    [showToast],
  );

  const handleChangeFilter = useCallback(
    (next: PinFilter) => {
      setPinFilter(next);
      if (!selectedSummary) return;
      const nextPins = filterRegionPins(selectedSummary.pins, next);
      if (!nextPins.some((p) => p.id === selectedPinId)) {
        setSelectedPinId(nextPins[0]?.id ?? null);
      }
    },
    [selectedSummary, selectedPinId],
  );

  const handleSelectPin = useCallback((pin: MapPin) => {
    if (pin.regionId !== selectedRegionId) setPinFilter('all');
    setSelectedRegionId(pin.regionId);
    setSelectedPinId(pin.id);
  }, [selectedRegionId]);

  const handleZoomOut = useCallback(() => {
    setSelectedRegionId(null);
    setSelectedPinId(null);
    setPinFilter('all');
    setCameraFocus((prev) => ({ regionId: null, nonce: (prev?.nonce ?? 0) + 1 }));
  }, []);

  const handleBrowseRoutes = useCallback(
    (cragId: string) => {
      router.push({ pathname: '/routes', params: { cragId } });
    },
    [router],
  );

  // Pin taps leave the camera alone. On remount, restore the region the panel now shows.
  const restoreRegion = useCallback(() => {
    if (selectedRegionId) {
      setCameraFocus((prev) => ({ regionId: selectedRegionId, nonce: (prev?.nonce ?? 0) + 1 }));
    }
  }, [selectedRegionId]);
  const openSearch = useCallback(() => setSearchQuery(''), []);
  const closeSearch = useCallback(() => {
    restoreRegion();
    setSearchQuery(null);
  }, [restoreRegion]);
  const changeMode = useCallback((next: HomeViewMode) => {
    if (mode === 'list' && next === 'map') restoreRegion();
    setMode(next);
  }, [mode, restoreRegion]);
  const handleOpenResult = useCallback((pin: MapPin) => {
    setSelectedRegionId(pin.regionId);
    setSelectedPinId(pin.id);
    setPinFilter('all');
    setCameraFocus((prev) => ({ regionId: pin.regionId, nonce: (prev?.nonce ?? 0) + 1 }));
    setMode('map');
    setSearchQuery(null);
  }, []);
  const handleOpenRoute = useCallback(
    (routeId: string) => router.push({ pathname: '/route/[routeId]', params: { routeId } }),
    [router],
  );
  const handleSeeAllRoutes = useCallback(
    (q: string) => router.push({ pathname: '/routes', params: { q, search: String(++searchCount) } }),
    [router],
  );

  const onPanelLayout = useCallback((e: LayoutChangeEvent) => {
    const h = Math.round(e.nativeEvent.layout.height);
    if (h > 0) setPanelHeight(h);
  }, []);

  if (searchQuery !== null) {
    return (
      <PlaceSearch
        initialQuery={searchQuery}
        pins={allPins}
        onClose={closeSearch}
        onOpenPin={handleOpenResult}
        onOpenRoute={handleOpenRoute}
        onSeeAllRoutes={handleSeeAllRoutes}
      />
    );
  }

  if (mode === 'list') {
    return (
      <CragsListView
        selectedSummary={selectedSummary}
        onChangeMode={changeMode}
        onSearch={openSearch}
        onOpenCrag={(cragId) => router.push({ pathname: '/crag/[cragId]', params: { cragId } })}
      />
    );
  }

  const bottomSpace = tabBarSpace(insets.bottom);
  const topInset = insets.top + 68;
  const bottomReserved = selectedSummary
    ? bottomSpace + panelHeight + primitives.spacing.md
    : bottomSpace + 96;

  return (
    <View style={[styles.screen, { backgroundColor: tokens.bg.canvas }]}>
      <PhilippinesMapCanvas
        summaries={summaries}
        allPins={allPins}
        selectedRegionId={selectedRegionId}
        selectedPinId={selectedPin?.id ?? null}
        pinFilter={pinFilter}
        cameraFocus={cameraFocus}
        topInset={topInset}
        bottomReserved={bottomReserved}
        onSelectRegion={openRegion}
        onSelectInactiveRegion={handleSelectInactiveRegion}
        onSelectPin={handleSelectPin}
      />

      {/* Floating logo on top left + segmented Map / List toggle on top right */}
      <View
        pointerEvents="box-none"
        style={[
          styles.topBar,
          { top: insets.top + primitives.spacing.sm },
        ]}
      >
        <BrandMark size={30} />

        <View style={styles.topActions}>
          <HomeSearchButton onPress={openSearch} />
          <GlassSurface style={shape.control}>
            <HomeModeToggle mode={mode} onChange={setMode} borderless />
          </GlassSurface>
        </View>
      </View>

      {/* Overview bottom bar or zoomed region preview panel */}
      {selectedSummary ? (
        <RegionPinPanel
          summary={selectedSummary}
          selectedPin={selectedPin}
          pinFilter={pinFilter}
          onChangeFilter={handleChangeFilter}
          onSelectPin={handleSelectPin}
          onZoomOut={handleZoomOut}
          onBrowseRoutes={handleBrowseRoutes}
          onLayout={onPanelLayout}
        />
      ) : (
        <View
          style={[
            styles.overviewBottom,
            { bottom: bottomSpace + primitives.spacing.sm },
          ]}
          pointerEvents="box-none"
        >
          <View
            style={[
              styles.legendCard,
              shape.control,
              {
                backgroundColor: tokens.bg.surface,
                borderColor: tokens.border.strong,
              },
            ]}
          >
            <View style={styles.legendRow}>
              <View style={styles.legendLeft}>
                <View
                  style={[styles.legendDot, { backgroundColor: tokens.accent.primary }]}
                />
                <Text style={[typography.microLabel, { color: tokens.text.primary }]}>
                  TAP A REGION TO EXPLORE
                </Text>
              </View>
              <Text style={[typography.specMono, { color: tokens.text.secondary }]}>
                {totals.regions} REG · {totals.crags} CRAGS · {totals.gyms} GYMS
              </Text>
            </View>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.quickStrip}
          >
            {quickRegions.map((summary) => (
              <Pressable
                key={summary.region.id}
                testID={`region-chip-${summary.region.id}`}
                accessibilityRole="button"
                accessibilityLabel={`Zoom to ${summary.region.name}`}
                hitSlop={QUICK_CHIP_HIT_SLOP}
                onPress={() => openRegion(summary.region.id)}
                style={({ pressed }) => [
                  styles.quickChip,
                  shape.control,
                  {
                    backgroundColor: pressed
                      ? tokens.bg.surfaceRaised
                      : tokens.bg.surface,
                    borderColor: tokens.border.strong,
                  },
                ]}
              >
                <View
                  style={[
                    styles.quickDot,
                    { backgroundColor: tokens.accent.primary },
                  ]}
                />
                <Text
                  style={[typography.microLabel, { color: tokens.text.primary }]}
                  numberOfLines={1}
                >
                  {summary.region.shortName}
                </Text>
                <Text style={[typography.specMono, { color: tokens.text.secondary }]}>
                  {summary.pins.length}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  topBar: {
    position: 'absolute',
    left: primitives.spacing.lg,
    right: primitives.spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: primitives.spacing.sm,
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.sm,
  },
  overviewBottom: {
    position: 'absolute',
    left: 0,
    right: 0,
    gap: primitives.spacing.sm,
  },
  legendCard: {
    marginHorizontal: primitives.spacing.lg,
    borderWidth: 1,
    paddingHorizontal: primitives.spacing.md,
    paddingVertical: primitives.spacing.sm,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: primitives.spacing.sm,
    flexWrap: 'wrap',
  },
  legendLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  quickStrip: {
    paddingHorizontal: primitives.spacing.lg,
    gap: primitives.spacing.sm,
  },
  quickChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  quickDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
});
