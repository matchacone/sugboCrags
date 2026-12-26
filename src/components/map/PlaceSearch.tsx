import React, { useCallback, useDeferredValue, useMemo, useState } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AlertTriangle, ChevronRight, X } from 'lucide-react-native';
import { formatGrade } from '../../lib/grades';
import type { MapPin } from '../../lib/ph-regions';
import { createPlaceSearch, PLACES, searchPlaces, type Place } from '../../lib/places';
import { referenceGrade, searchListedRoutes } from '../../lib/route-list';
import { useTheme } from '../../theme/ThemeProvider';
import { tabBarSpace, TOUCH_TARGET_MIN } from '../../theme/layout';
import { m3Shape } from '../../theme/shape';
import { m3Typography, primitives, typography } from '../../theme/tokens';
import { LinkChip, mapsUrl } from '../field/parts';
import { Chip } from '../routes/Chip';
import { IconButton } from '../ui/M3';
import { SearchField } from '../ui/SearchField';
import { CragDetailsButton } from './CragDetailsButton';
import { GymDetailsButton } from './GymDetailsButton';

const ROUTE_LIMIT = 8;
const categories = ['All', 'Crags', 'Gyms', 'Routes'] as const;
type Category = (typeof categories)[number];
const disciplines = { bouldering: 'Bouldering', 'top-rope': 'Top rope', lead: 'Lead' } as const;
type Discipline = keyof typeof disciplines;

/** Full-screen search on the Crags tab: every catalogued crag, gym and route (SPEC §5.10). */
export function PlaceSearch({
  pins,
  initialQuery = '',
  onClose,
  onOpenPin,
  onOpenRoute,
  onSeeAllRoutes,
}: {
  /** What the map can open. Anything else is listed with its status and links. */
  pins: readonly MapPin[];
  initialQuery?: string;
  onClose: () => void;
  onOpenPin: (pin: MapPin) => void;
  onOpenRoute: (routeId: string) => void;
  onSeeAllRoutes: (query: string) => void;
}) {
  const { scrollRate, colorScheme, gradeSystem } = useTheme();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState<Category>('All');
  const [discipline, setDiscipline] = useState<Discipline | null>(null);
  const [onMap, setOnMap] = useState(false);

  const chooseCategory = (next: Category) => {
    setCategory(next);
    setDiscipline(null);
    setOnMap(false);
  };
  // Typing is never held up by the results.
  const shown = useDeferredValue(query);

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        onClose();
        return true;
      });
      return () => sub.remove();
    }, [onClose]),
  );

  const pinById = useMemo(
    () => new Map(pins.map((p) => [`${p.kind === 'gym' ? 'gym' : 'crag'}-${p.id}`, p])),
    [pins],
  );

  // Scope the index first so an excluded exact match cannot suppress suggestions.
  const findPlaces = useMemo(() => {
    if (category === 'All') return searchPlaces;
    if (category === 'Routes') return null;
    return createPlaceSearch(
      PLACES.filter((p) => {
        if (category === 'Crags') return p.kind === 'crag';
        return (
          p.kind === 'gym' &&
          (!discipline || p.gym?.disciplines.includes(discipline)) &&
          (!onMap || pinById.has(`gym-${p.id}`))
        );
      }),
    );
  }, [category, discipline, onMap, pinById]);

  const { crags, gyms, routes, similar } = useMemo(() => {
    const includeRoutes = category === 'Routes' || (category === 'All' && !!shown.trim());
    const places = findPlaces?.(shown) ?? { items: [], similar: false };
    const found = includeRoutes ? searchListedRoutes(shown) : { items: [], similar: false };
    // A real match anywhere beats similar names elsewhere.
    const exact = (places.items.length > 0 && !places.similar) || (found.items.length > 0 && !found.similar);
    const placeItems = exact && places.similar ? [] : places.items;
    return {
      crags: placeItems.filter((p) => p.kind === 'crag'),
      gyms: placeItems.filter((p) => p.kind === 'gym'),
      routes: exact && found.similar ? [] : found.items,
      similar: !exact && (places.similar || found.similar),
    };
  }, [shown, category, findPlaces]);

  const heading = (text: string, count: number) => (
    <View style={styles.heading}>
      <Text accessibilityRole="header" style={[m3Typography.titleSmall, { color: colorScheme.onSurfaceVariant }]}>
        {text}
      </Text>
      <Text style={[typography.specMono, { color: colorScheme.onSurfaceVariant }]}>{count}</Text>
    </View>
  );

  const placeRow = (place: Place) => {
    const key = `${place.kind}-${place.id}`;
    const pin = pinById.get(key);
    const where = place.where.toUpperCase();
    const body = (
      <View style={styles.body}>
        <Text style={[m3Typography.titleMedium, { color: colorScheme.onSurface }]} numberOfLines={1}>
          {place.name}
        </Text>
        <Text style={[typography.specMono, { color: colorScheme.onSurfaceVariant }]} numberOfLines={1}>
          {where}
        </Text>
      </View>
    );

    if (pin) {
      return (
        <View
          key={key}
          style={[
            styles.onMapCard,
            {
              backgroundColor: colorScheme.surfaceContainerLow,
              borderColor: colorScheme.outlineVariant,
            },
          ]}
        >
          <Pressable
            testID={`result-${key}`}
            onPress={() => onOpenPin(pin)}
            accessibilityRole="button"
            accessibilityLabel={`${place.name}, ${place.where}. Show on map`}
            style={({ pressed }) => [
              styles.row,
              styles.pinAction,
              pressed && { backgroundColor: colorScheme.surfaceContainerHigh },
            ]}
          >
            {body}
            <ChevronRight size={18} strokeWidth={1.75} color={colorScheme.onSurfaceVariant} />
          </Pressable>
          {place.gym ? (
            <View style={styles.detailsSlot}>
              <GymDetailsButton gym={place.gym} />
            </View>
          ) : null}
          {place.crag ? (
            <View style={styles.detailsSlot}>
              <CragDetailsButton crag={place.crag} />
            </View>
          ) : null}
        </View>
      );
    }

    const isComingSoon = place.gym?.status === 'coming-soon';
    const mapsQuery = place.gym?.googleMapsQuery ?? `${place.name} ${place.where} Philippines`;

    return (
      <View
        key={key}
        testID={`result-${key}`}
        style={[
          styles.offMapCard,
          {
            backgroundColor: colorScheme.surfaceContainerLow,
            borderColor: colorScheme.outlineVariant,
          },
        ]}
      >
        <View style={styles.offMapTop}>
          {body}
          <View
            style={[
              styles.caveatPill,
              {
                backgroundColor: isComingSoon
                  ? colorScheme.tertiaryContainer
                  : colorScheme.errorContainer,
              },
            ]}
          >
            <Text
              style={[
                m3Typography.labelSmall,
                {
                  color: isComingSoon
                    ? colorScheme.onTertiaryContainer
                    : colorScheme.onErrorContainer,
                },
              ]}
            >
              {place.caveat ?? 'Not on map'}
            </Text>
          </View>
        </View>

        {place.crag?.accessNotes ? (
          <View
            style={[
              styles.accessNoteRow,
              { backgroundColor: colorScheme.surfaceContainer },
            ]}
          >
            <AlertTriangle size={14} strokeWidth={1.8} color={colorScheme.error} />
            <Text
              style={[
                m3Typography.bodySmall,
                styles.accessNoteText,
                { color: colorScheme.onSurfaceVariant },
              ]}
            >
              {place.crag.accessNotes}
            </Text>
          </View>
        ) : null}

        <View style={styles.links}>
          {place.gym ? <GymDetailsButton gym={place.gym} /> : null}
          {place.crag ? <CragDetailsButton crag={place.crag} /> : null}
          <LinkChip
            label="Maps"
            url={mapsUrl(mapsQuery)}
            accessibilityLabel={`Maps, ${place.name}`}
          />
        </View>
      </View>
    );
  };

  const places = (title: string, list: Place[]) =>
    list.length ? (
      <View style={styles.sectionWrap}>
        {heading(title, list.length)}
        <View style={styles.cardsStack}>{list.map(placeRow)}</View>
      </View>
    ) : null;

  const routeSection = routes.length ? (
    <View style={styles.sectionWrap}>
      {heading('Routes', routes.length)}
      <View
        style={[
          styles.routesCard,
          {
            backgroundColor: colorScheme.surfaceContainerLow,
            borderColor: colorScheme.outlineVariant,
          },
        ]}
      >
        {routes.slice(0, ROUTE_LIMIT).map((route, idx) => {
          const place = [route.cragName, route.wallName].filter(Boolean).join(' · ');
          const grade = route.guide
            ? formatGrade(route.guide.gradeFr, gradeSystem)
            : (route.reference && referenceGrade(route.reference, gradeSystem)) || 'No grade';
          return (
            <Pressable
              key={route.id}
              testID={`result-route-${route.id}`}
              onPress={() => onOpenRoute(route.id)}
              accessibilityRole="button"
              accessibilityLabel={`${route.name}, ${grade}, ${place}`}
              style={({ pressed }) => [
                styles.row,
                idx > 0 && {
                  borderTopWidth: StyleSheet.hairlineWidth,
                  borderTopColor: colorScheme.outlineVariant,
                },
                pressed && { backgroundColor: colorScheme.surfaceContainerHigh },
              ]}
            >
              <View style={styles.body}>
                <Text style={[m3Typography.titleSmall, { color: colorScheme.onSurface }]}>
                  {route.name}
                </Text>
                <Text
                  style={[typography.specMono, { color: colorScheme.onSurfaceVariant }]}
                  numberOfLines={1}
                >
                  {grade} · {place.toUpperCase()}
                </Text>
              </View>
              <ChevronRight size={18} strokeWidth={1.75} color={colorScheme.onSurfaceVariant} />
            </Pressable>
          );
        })}
        {routes.length > ROUTE_LIMIT ? (
          <Pressable
            testID="search-all-routes"
            onPress={() => onSeeAllRoutes(shown.trim())}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.seeAll,
              { borderTopColor: colorScheme.outlineVariant },
              pressed && { backgroundColor: colorScheme.surfaceContainerHigh },
            ]}
          >
            <Text style={[m3Typography.labelLarge, { color: colorScheme.primary }]}>
              See all {routes.length} routes
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  ) : null;

  const nothing = !crags.length && !gyms.length && !routes.length;

  return (
    <View
      testID="place-search"
      style={[
        styles.screen,
        { backgroundColor: colorScheme.surface, paddingTop: insets.top },
      ]}
    >
      <View style={styles.top}>
        <SearchField
          testID="place-search-input"
          label="Search crags, gyms and routes"
          placeholder="Crag, gym, province or route"
          value={query}
          onChangeText={setQuery}
          autoFocus={!initialQuery}
          style={styles.field}
        />
        <IconButton
          testID="place-search-close"
          accessibilityLabel="Close search"
          onPress={onClose}
          icon={<X size={20} strokeWidth={1.75} color={colorScheme.onSurface} />}
        />
      </View>
      <ScrollView
        decelerationRate={scrollRate}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingBottom: tabBarSpace(insets.bottom) + primitives.spacing.xl }}
      >
        <View style={styles.filters}>
          {categories.map((item) => (
            <Chip
              key={item}
              testID={`scope-${item}`}
              label={item}
              selected={category === item}
              onPress={() => chooseCategory(item)}
            />
          ))}
        </View>
        {category === 'Gyms' ? (
          <View style={styles.filters}>
            {(Object.keys(disciplines) as Discipline[]).map((item) => (
              <Chip
                key={item}
                testID={`discipline-${item}`}
                label={disciplines[item]}
                selected={discipline === item}
                onPress={() => setDiscipline(discipline === item ? null : item)}
              />
            ))}
            <Chip
              testID="gym-on-map"
              label="On map"
              selected={onMap}
              onPress={() => setOnMap(!onMap)}
            />
          </View>
        ) : null}
        {initialQuery && shown === initialQuery ? (
          <Text style={[m3Typography.bodyMedium, styles.note, { color: colorScheme.onSurfaceVariant }]}>
            No confirmed map pins in {initialQuery}. Check each listing before visiting.
          </Text>
        ) : null}
        {similar ? (
          <Text
            testID="search-similar"
            style={[m3Typography.bodyMedium, styles.note, { color: colorScheme.onSurfaceVariant }]}
          >
            No exact match. Similar names:
          </Text>
        ) : null}
        {nothing ? (
          <Text style={[m3Typography.bodyMedium, styles.note, { color: colorScheme.onSurfaceVariant }]}>
            {category === 'All'
              ? 'No crag, gym or route matches.'
              : `No ${category.toLowerCase()} match these filters.`}
          </Text>
        ) : null}
        {places('Crags', crags)}
        {places('Gyms', gyms)}
        {routeSection}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.xs,
    paddingLeft: primitives.spacing.lg,
    paddingRight: primitives.spacing.xs,
    paddingVertical: primitives.spacing.sm,
  },
  field: { flex: 1 },
  note: { paddingHorizontal: primitives.spacing.lg, paddingTop: primitives.spacing.md },
  filters: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: primitives.spacing.sm,
    paddingHorizontal: primitives.spacing.lg,
    paddingTop: primitives.spacing.sm,
  },
  sectionWrap: {
    paddingHorizontal: primitives.spacing.lg,
    paddingTop: primitives.spacing.lg,
  },
  heading: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: primitives.spacing.sm,
  },
  cardsStack: {
    gap: primitives.spacing.sm,
  },
  onMapCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    ...m3Shape.large,
    overflow: 'hidden',
  },
  detailsSlot: {
    paddingRight: primitives.spacing.sm,
  },
  pinAction: { flex: 1 },
  row: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.md,
    paddingHorizontal: primitives.spacing.lg,
    paddingVertical: primitives.spacing.sm,
  },
  offMapCard: {
    gap: primitives.spacing.sm,
    padding: primitives.spacing.md,
    borderWidth: 1,
    ...m3Shape.large,
  },
  offMapTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: primitives.spacing.sm,
  },
  caveatPill: {
    paddingHorizontal: primitives.spacing.sm + 2,
    paddingVertical: 3,
    ...m3Shape.full,
  },
  accessNoteRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: primitives.spacing.xs + 2,
    padding: primitives.spacing.sm,
    ...m3Shape.medium,
  },
  accessNoteText: {
    flex: 1,
  },
  body: { flex: 1, minWidth: 0, gap: 2 },
  links: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: primitives.spacing.sm,
  },
  routesCard: {
    borderWidth: 1,
    ...m3Shape.large,
    overflow: 'hidden',
  },
  seeAll: {
    minHeight: TOUCH_TARGET_MIN,
    borderTopWidth: StyleSheet.hairlineWidth,
    justifyContent: 'center',
    paddingHorizontal: primitives.spacing.lg,
  },
});
