import React, { useCallback, useMemo, useState } from 'react';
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

  const renderItem = useCallback<ListRenderItem<Route>>(
    ({ item }) => (
      <RouteListRow
        route={item}
        place={`${CRAG_NAMES.get(item.cragId) ?? ''} · ${SECTOR_NAMES.get(item.sectorId) ?? ''}`}
        tickState={sent.has(item.id) ? 'sent' : projects.has(item.id) ? 'project' : 'none'}
        onPress={openRoute}
      />
    ),
    [sent, projects, openRoute],
  );

  return (
    <View style={[styles.screen, { backgroundColor: tokens.bg.canvas, paddingTop: insets.top }]}>
      <FlatList
        data={results}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        getItemLayout={getItemLayout}
        initialNumToRender={12}
        windowSize={9}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.headerTop}>
              <OfflinePill />
              <Text style={[typography.displayHero, styles.title, { color: tokens.text.primary }]}>Routes</Text>
            </View>
            <RouteFilterBar
              filter={filter}
              onChange={setFilter}
              matchCount={results.length}
              totalCount={ALL_ROUTES.length}
            />
          </View>
        }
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
  header: { paddingTop: primitives.spacing.lg, paddingBottom: primitives.spacing.sm },
  headerTop: { paddingHorizontal: primitives.spacing.lg },
  title: { marginTop: primitives.spacing.lg, paddingTop: 4 },
  empty: { paddingHorizontal: primitives.spacing.lg, paddingTop: primitives.spacing.lg },
});
