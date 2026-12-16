import React, { useCallback, useDeferredValue, useMemo, useRef, useState } from 'react';
import { FlatList, StyleSheet, Text, View, type LayoutChangeEvent, type ListRenderItem } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ALL_ROUTES, ALL_SECTORS, CRAGS } from '../../src/data';
import type { Route } from '../../src/data/schema';
import { findRoutes, ROUTES_BY_GRADE, type RouteFilter } from '../../src/lib/filters';
import { useAppState } from '../../src/state/AppState';
import { useTheme } from '../../src/theme/ThemeProvider';
import { primitives, typography } from '../../src/theme/tokens';
import { tabBarSpace } from '../../src/theme/layout';
import { InstrumentButton, OfflinePill } from '../../src/components/ui/Primitives';
import { GlassSurface } from '../../src/components/ui/Glass';
import { RouteFilterBar } from '../../src/components/routes/RouteFilterBar';
import { ROUTE_ROW_HEIGHT, RouteListRow } from '../../src/components/routes/RouteListRow';
import { activeFilterCount, filterFromParams } from '../../src/components/routes/filterState';

const CRAG_NAMES = new Map(CRAGS.map((c) => [c.id, c.name]));
const SECTOR_NAMES = new Map(ALL_SECTORS.map((s) => [s.id, s.name]));

/** Filter bar height before its first layout: search, chips and count rows. */
const FILTER_BAR_ESTIMATE = 170;

const keyExtractor = (r: Route) => r.id;
const getItemLayout = (_: unknown, index: number) => ({
  length: ROUTE_ROW_HEIGHT,
  offset: ROUTE_ROW_HEIGHT * index,
  index,
});

export default function RoutesScreen() {
  const { tokens } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { sent, projects } = useAppState();

  // Deep links (e.g. /routes?cragId=cantabaco&band=intermediate) replace the current filter.
  const params = useLocalSearchParams();
  const paramsKey = JSON.stringify(params);
  const [filter, setFilter] = useState<RouteFilter>(() => filterFromParams(params));
  const [seenParamsKey, setSeenParamsKey] = useState(paramsKey);
  if (paramsKey !== seenParamsKey) {
    setSeenParamsKey(paramsKey);
    setFilter(filterFromParams(params));
  }

  // A new filter is a new list: start it from the top.
  const listRef = useRef<React.ComponentRef<typeof FlatList<Route>>>(null);
  const applyFilter = useCallback((next: RouteFilter) => {
    setFilter(next);
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, []);

  // Typing is never held up by the list.
  const shown = useDeferredValue(filter);
  const { items: results, similar } = useMemo(
    () => findRoutes(ROUTES_BY_GRADE, shown, { sentRouteIds: sent, projectRouteIds: projects }),
    [shown, sent, projects],
  );
  // The text is in the guidebook, but the other filters hide it.
  const hidden = useMemo(
    () => (!results.length && shown.query?.trim() && activeFilterCount(shown) ? findRoutes(ROUTES_BY_GRADE, { query: shown.query }).items.length : 0),
    [results, shown],
  );

  const openRoute = useCallback(
    (routeId: string) => router.push({ pathname: '/route/[routeId]', params: { routeId } }),
    [router],
  );

  // The glass filter bar floats over the top of the list; the list starts below it and scrolls under.
  const [barHeight, setBarHeight] = useState(FILTER_BAR_ESTIMATE);
  const onBarLayout = useCallback((e: LayoutChangeEvent) => setBarHeight(Math.round(e.nativeEvent.layout.height)), []);
  const bottomSpace = tabBarSpace(insets.bottom);

  // With one crag filtered, every row would repeat its name: show the sector only.
  const oneCrag = filter.cragIds?.length === 1;

  const renderItem = useCallback<ListRenderItem<Route>>(
    ({ item }) => {
      const sector = SECTOR_NAMES.get(item.sectorId) ?? '';
      return (
        <RouteListRow
          route={item}
          place={oneCrag ? sector : `${CRAG_NAMES.get(item.cragId) ?? ''} · ${sector}`}
          tickState={sent.has(item.id) ? 'sent' : projects.has(item.id) ? 'project' : 'none'}
          onPress={openRoute}
        />
      );
    },
    [sent, projects, openRoute, oneCrag],
  );

  return (
    <View style={[styles.screen, { backgroundColor: tokens.bg.canvas, paddingTop: insets.top }]}>
      <View style={styles.headerTop}>
        <OfflinePill />
        <Text style={[typography.displayHero, styles.title, { color: tokens.text.primary }]}>Routes</Text>
      </View>
      <View style={styles.body}>
        <FlatList
          ref={listRef}
          data={results}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          getItemLayout={getItemLayout}
          initialNumToRender={12}
          windowSize={9}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={[typography.bodyEditorial, { color: tokens.text.secondary }]}>
                {hidden ? `No routes match with these filters. ${hidden} without them.` : 'No routes match.'}
              </Text>
              {hidden ? (
                <InstrumentButton testID="search-without-filters" label="Clear filters" onPress={() => applyFilter({ query: shown.query })} />
              ) : null}
            </View>
          }
          contentContainerStyle={{ paddingTop: barHeight, paddingBottom: bottomSpace + primitives.spacing.lg }}
          scrollIndicatorInsets={{ top: barHeight, bottom: bottomSpace }}
        />
        {/* Pinned glass: search, grade chips and the count stay put while rows pass under. */}
        <GlassSurface edge="both" style={styles.bar} onLayout={onBarLayout}>
          <RouteFilterBar
            filter={filter}
            onChange={applyFilter}
            matchCount={results.length}
            totalCount={ALL_ROUTES.length}
            similar={similar && results.length > 0}
          />
        </GlassSurface>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  headerTop: {
    paddingTop: primitives.spacing.lg,
    paddingBottom: primitives.spacing.md,
    paddingHorizontal: primitives.spacing.lg,
  },
  title: { marginTop: primitives.spacing.md, paddingTop: 4 },
  body: { flex: 1 },
  bar: { position: 'absolute', top: 0, left: 0, right: 0, paddingBottom: 4 },
  empty: { paddingHorizontal: primitives.spacing.lg, paddingTop: primitives.spacing.lg, gap: primitives.spacing.md },
});
