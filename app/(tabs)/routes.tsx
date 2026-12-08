import React, { useCallback, useMemo, useRef, useState } from 'react';
import { FlatList, StyleSheet, Text, View, type ListRenderItem } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ALL_ROUTES, ALL_SECTORS, CRAGS } from '../../src/data';
import type { Route } from '../../src/data/schema';
import { filterRoutes, sortByGrade, type RouteFilter } from '../../src/lib/filters';
import { useAppState } from '../../src/state/AppState';
import { useTheme } from '../../src/theme/ThemeProvider';
import { primitives, typography } from '../../src/theme/tokens';
import { OfflinePill } from '../../src/components/ui/Primitives';
import { RouteFilterBar } from '../../src/components/routes/RouteFilterBar';
import { ROUTE_ROW_HEIGHT, RouteListRow } from '../../src/components/routes/RouteListRow';
import { filterFromParams } from '../../src/components/routes/filterState';

const SORTED_ROUTES = sortByGrade(ALL_ROUTES);
const CRAG_NAMES = new Map(CRAGS.map((c) => [c.id, c.name]));
const SECTOR_NAMES = new Map(ALL_SECTORS.map((s) => [s.id, s.name]));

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

  const results = useMemo(
    () =>
      filterRoutes(SORTED_ROUTES, filter, {
        sentRouteIds: sent,
        projectRouteIds: projects,
        sectorNameById: SECTOR_NAMES,
        cragNameById: CRAG_NAMES,
      }),
    [filter, sent, projects],
  );

  const openRoute = useCallback(
    (routeId: string) => router.push({ pathname: '/route/[routeId]', params: { routeId } }),
    [router],
  );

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
      {/* Pinned: search, grade chips and the count stay put while the list scrolls. */}
      <View style={[styles.header, { borderBottomColor: tokens.border.hairline }]}>
        <View style={styles.headerTop}>
          <OfflinePill />
          <Text style={[typography.displayHero, styles.title, { color: tokens.text.primary }]}>Routes</Text>
        </View>
        <RouteFilterBar
          filter={filter}
          onChange={applyFilter}
          matchCount={results.length}
          totalCount={ALL_ROUTES.length}
        />
      </View>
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
          <Text style={[typography.bodyEditorial, styles.empty, { color: tokens.text.secondary }]}>
            No routes match.
          </Text>
        }
        contentContainerStyle={styles.content}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingBottom: primitives.spacing.xxl },
  header: { paddingTop: primitives.spacing.lg, paddingBottom: 4, borderBottomWidth: 1 },
  headerTop: { paddingHorizontal: primitives.spacing.lg },
  title: { marginTop: primitives.spacing.md, paddingTop: 4 },
  empty: { paddingHorizontal: primitives.spacing.lg, paddingTop: primitives.spacing.lg },
});
