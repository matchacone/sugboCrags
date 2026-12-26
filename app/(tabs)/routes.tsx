import React, { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, StyleSheet, Text, View, type ListRenderItem } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SearchX } from 'lucide-react-native';
import type { RouteFilter } from '../../src/lib/filters';
import { findListedRoutes, LISTED_ROUTES, withHeadings, type RouteListItem } from '../../src/lib/route-list';
import { useAppState } from '../../src/state/AppState';
import { useTheme } from '../../src/theme/ThemeProvider';
import { m3Typography, primitives } from '../../src/theme/tokens';
import { tabBarSpace } from '../../src/theme/layout';
import { StateView, TopAppBar } from '../../src/components/ui/M3';
import { RouteFilterBar } from '../../src/components/routes/RouteFilterBar';
import { ListedRouteRow } from '../../src/components/routes/RouteListRow';
import { activeFilterCount, filterFromParams } from '../../src/components/routes/filterState';

const keyExtractor = (item: RouteListItem) => item.id;

/** Every route in the country, by difficulty (SPEC §5.6.2). Explore finds places; this finds climbs. */
export default function RoutesScreen() {
  const { scrollRate, colorScheme, gradeSystem } = useTheme();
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
  const listRef = useRef<React.ComponentRef<typeof FlatList<RouteListItem>>>(null);
  useEffect(() => listRef.current?.scrollToOffset({ offset: 0, animated: false }), [paramsKey]);
  const applyFilter = useCallback((next: RouteFilter) => {
    setFilter(next);
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, []);

  // Typing is never held up by the list.
  const shown = useDeferredValue(filter);
  const { items: results, similar } = useMemo(
    () => findListedRoutes(shown, { sentRouteIds: sent, projectRouteIds: projects }),
    [shown, sent, projects],
  );
  const items = useMemo(() => withHeadings(results, shown, gradeSystem), [results, shown, gradeSystem]);
  // The text is in the list, but the other filters hide it.
  const hidden = useMemo(
    () => (!results.length && shown.query?.trim() && activeFilterCount(shown) ? findListedRoutes({ query: shown.query }).items.length : 0),
    [results, shown],
  );

  const openRoute = useCallback(
    (routeId: string) => router.push({ pathname: '/route/[routeId]', params: { routeId } }),
    [router],
  );

  const logRoute = useCallback(
    (routeId: string) => router.push({ pathname: '/log/[routeId]', params: { routeId } }),
    [router],
  );

  const bottomSpace = tabBarSpace(insets.bottom);

  // Rows leave out what is already on screen: the crag when one is chosen, its wall when that is the heading.
  const oneCrag = shown.cragIds?.length === 1;
  const searching = !!shown.query?.trim();

  const renderItem = useCallback<ListRenderItem<RouteListItem>>(
    ({ item }) => {
      if (item.type === 'heading') {
        return (
          <View
            testID={item.id}
            accessible
            accessibilityRole="header"
            accessibilityLabel={`${item.title}, ${item.count} ${item.count === 1 ? 'route' : 'routes'}`}
            style={[styles.heading, { backgroundColor: colorScheme.surfaceContainer }]}
          >
            <Text style={[m3Typography.titleSmall, styles.headingTitle, { color: colorScheme.onSurface }]}>
              {item.title}
            </Text>
            <Text style={[m3Typography.bodySmall, { color: colorScheme.onSurfaceVariant }]}>{item.count}</Text>
          </View>
        );
      }
      const { route } = item;
      const place = [oneCrag ? '' : route.cragName, oneCrag && !searching ? '' : route.wallName];
      return (
        <ListedRouteRow
          listed={route}
          place={place.filter(Boolean).join(' · ')}
          tickState={sent.has(route.id) ? 'sent' : projects.has(route.id) ? 'project' : 'none'}
          onPress={openRoute}
          onLog={logRoute}
        />
      );
    },
    [sent, projects, openRoute, logRoute, oneCrag, searching, colorScheme],
  );

  return (
    <View style={[styles.screen, { backgroundColor: colorScheme.surface }]}>
      <TopAppBar title="Routes" />
      <View style={styles.body}>
        <View
          style={[
            styles.bar,
            {
              borderBottomColor: colorScheme.outlineVariant,
            },
          ]}
        >
          <RouteFilterBar
            filter={filter}
            onChange={applyFilter}
            matchCount={results.length}
            totalCount={LISTED_ROUTES.length}
            similar={similar && results.length > 0}
          />
        </View>
        <FlatList
          decelerationRate={scrollRate}
          ref={listRef}
          testID="route-list"
          style={styles.list}
          data={items}
          // Do not add stickyHeaderIndices: headings come and go with the search, and clearing one crashed Android.
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          initialNumToRender={14}
          windowSize={9}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          ListEmptyComponent={
            <View style={styles.empty}>
              <StateView
                variant="empty"
                icon={<SearchX size={22} strokeWidth={1.75} color={colorScheme.onSurfaceVariant} />}
                title={hidden ? 'No routes match with these filters' : 'No routes match'}
                description={
                  hidden
                    ? `${hidden} ${hidden === 1 ? 'route matches' : 'routes match'} "${shown.query?.trim()}" without active filters.`
                    : 'Try another grade, crag or route name.'
                }
                actionLabel={hidden ? 'Clear filters' : undefined}
                onAction={hidden ? () => applyFilter({ query: shown.query }) : undefined}
                actionTestID={hidden ? 'search-without-filters' : undefined}
              />
            </View>
          }
          contentContainerStyle={{ paddingBottom: bottomSpace + primitives.spacing.lg }}
          scrollIndicatorInsets={{ bottom: bottomSpace }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  body: { flex: 1 },
  list: { flex: 1 },
  bar: {
    borderBottomWidth: 1,
    paddingBottom: primitives.spacing.xs,
  },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: primitives.spacing.md,
    paddingHorizontal: primitives.spacing.lg,
    paddingVertical: primitives.spacing.sm,
  },
  headingTitle: { flexShrink: 1 },
  empty: {
    paddingHorizontal: primitives.spacing.lg,
    paddingTop: primitives.spacing.xl,
  },
});
