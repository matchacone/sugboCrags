import React, { useCallback, useDeferredValue, useMemo, useState } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { CragDetailsButton } from './CragDetailsButton';
import { GymDetailsButton } from './GymDetailsButton';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronRight, X } from 'lucide-react-native';
import { formatGrade } from '../../lib/grades';
import type { MapPin } from '../../lib/ph-regions';
import { createPlaceSearch, PLACES, searchPlaces, type Place } from '../../lib/places';
import { referenceGrade, searchListedRoutes } from '../../lib/route-list';
import { useTheme } from '../../theme/ThemeProvider';
import { tabBarSpace } from '../../theme/layout';
import { shape } from '../../theme/shape';
import { primitives, typography } from '../../theme/tokens';
import { LinkChip, instagramUrl, isHttpUrl, mapsUrl, urlHost } from '../field/parts';
import { Chip } from '../routes/Chip';
import { SearchField } from '../ui/SearchField';

const ROUTE_LIMIT = 8;
const categories = ['All', 'Crags', 'Gyms', 'Routes'] as const;
type Category = typeof categories[number];
const disciplines = { bouldering: 'Bouldering', 'top-rope': 'Top rope', lead: 'Lead' } as const;
type Discipline = keyof typeof disciplines;

const placeLinks = ({ crag, gym, name, where }: Place): { label: string; url: string }[] => [
  { label: 'Maps', url: mapsUrl(gym?.googleMapsQuery ?? `${name} ${where} Philippines`) },
  ...(gym?.websiteUrl ? [{ label: 'Website', url: gym.websiteUrl }] : []),
  ...(gym?.instagramHandle ? [{ label: 'Instagram', url: instagramUrl(gym.instagramHandle) }] : []),
  ...(crag?.sources ?? []).filter(isHttpUrl).slice(0, 2).map((url) => ({ label: urlHost(url), url })),
];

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
  const { scrollRate, tokens, gradeSystem } = useTheme();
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

  const pinById = useMemo(() => new Map(pins.map((p) => [`${p.kind === 'gym' ? 'gym' : 'crag'}-${p.id}`, p])), [pins]);

  // Scope the index first so an excluded exact match cannot suppress suggestions.
  const findPlaces = useMemo(() => {
    if (category === 'All') return searchPlaces;
    if (category === 'Routes') return null;
    return createPlaceSearch(PLACES.filter((p) => {
      if (category === 'Crags') return p.kind === 'crag';
      return p.kind === 'gym' && (!discipline || p.gym?.disciplines.includes(discipline)) &&
        (!onMap || pinById.has(`gym-${p.id}`));
    }));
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
      <Text accessibilityRole="header" style={[typography.microLabel, { color: tokens.text.secondary }]}>
        {text}
      </Text>
      <Text style={[typography.specMono, { color: tokens.text.secondary }]}>{count}</Text>
    </View>
  );

  const placeRow = (place: Place) => {
    const key = `${place.kind}-${place.id}`;
    const pin = pinById.get(key);
    const where = place.where.toUpperCase();
    const body = (
      <View style={styles.body}>
        <Text style={[typography.routeTitle, { color: tokens.text.primary }]}>{place.name}</Text>
        <Text style={[typography.specMono, { color: tokens.text.secondary }]} numberOfLines={1}>
          {where}
        </Text>
      </View>
    );
    if (pin) {
      return (
        <View
          key={key}
          style={[
            styles.result,
            { borderBottomColor: tokens.border.hairline },
            (place.gym || place.crag) && styles.gymResult,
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
              pressed && { backgroundColor: tokens.bg.surfaceRaised },
            ]}
          >
            {body}
            <ChevronRight size={18} strokeWidth={1.5} color={tokens.text.secondary} />
          </Pressable>
          {place.gym ? <GymDetailsButton gym={place.gym} /> : null}
          {place.crag ? <CragDetailsButton crag={place.crag} /> : null}
        </View>
      );
    }
    return (
      <View key={key} testID={`result-${key}`} style={[styles.offMap, { borderBottomColor: tokens.border.hairline }]}>
        <View style={styles.offMapTop}>
          {body}
          <Text style={[typography.microLabel, { color: tokens.accent.alert }]}>{place.caveat ?? 'Not on map'}</Text>
        </View>
        {place.crag?.accessNotes ? (
          <Text style={[typography.bodyEditorial, { color: tokens.text.secondary }]}>{place.crag.accessNotes}</Text>
        ) : null}
        <View style={styles.links}>
          {place.gym ? <GymDetailsButton gym={place.gym} /> : null}
          {place.crag ? <CragDetailsButton crag={place.crag} /> : null}
          {placeLinks(place).map((link) => (
            <LinkChip key={link.url} label={link.label} url={link.url} accessibilityLabel={`${link.label}, ${place.name}`} />
          ))}
        </View>
      </View>
    );
  };

  const places = (title: string, list: Place[]) =>
    list.length ? (
      <View>
        {heading(title, list.length)}
        {list.map(placeRow)}
      </View>
    ) : null;

  const routeSection = routes.length ? (
    <View>
      {heading('Routes', routes.length)}
      {routes.slice(0, ROUTE_LIMIT).map((route) => {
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
              { borderBottomColor: tokens.border.hairline },
              pressed && { backgroundColor: tokens.bg.surfaceRaised },
            ]}
          >
            <View style={styles.body}>
              <Text style={[typography.routeTitle, { color: tokens.text.primary }]}>{route.name}</Text>
              <Text style={[typography.specMono, { color: tokens.text.secondary }]} numberOfLines={1}>
                {grade} · {place.toUpperCase()}
              </Text>
            </View>
            <ChevronRight size={18} strokeWidth={1.5} color={tokens.text.secondary} />
          </Pressable>
        );
      })}
      {routes.length > ROUTE_LIMIT ? (
        <Pressable
          testID="search-all-routes"
          onPress={() => onSeeAllRoutes(shown.trim())}
          accessibilityRole="button"
          style={({ pressed }) => [styles.seeAll, pressed && { backgroundColor: tokens.bg.surfaceRaised }]}
        >
          <Text style={[typography.microLabel, { color: tokens.text.primary }]}>See all {routes.length} routes</Text>
        </Pressable>
      ) : null}
    </View>
  ) : null;

  const nothing = !crags.length && !gyms.length && !routes.length;

  return (
    <View testID="place-search" style={[styles.screen, { backgroundColor: tokens.bg.canvas, paddingTop: insets.top }]}>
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
        <Pressable
          testID="place-search-close"
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close search"
          style={({ pressed }) => [styles.close, pressed && { backgroundColor: tokens.bg.surfaceRaised }]}
        >
          <X size={22} strokeWidth={1.5} color={tokens.text.primary} />
        </Pressable>
      </View>
      <ScrollView
        decelerationRate={scrollRate}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingBottom: tabBarSpace(insets.bottom) + primitives.spacing.xl }}
      >
        <View style={styles.filters}>
          {categories.map((item) => (
            <Chip key={item} testID={`scope-${item}`} label={item} selected={category === item}
              onPress={() => chooseCategory(item)} />
          ))}
        </View>
        {category === 'Gyms' ? (
          <View style={styles.filters}>
            {(Object.keys(disciplines) as Discipline[]).map((item) => (
              <Chip key={item} testID={`discipline-${item}`} label={disciplines[item]} selected={discipline === item}
                onPress={() => setDiscipline(discipline === item ? null : item)} />
            ))}
            <Chip testID="gym-on-map" label="On map" selected={onMap} onPress={() => setOnMap(!onMap)} />
          </View>
        ) : null}
        {initialQuery && shown === initialQuery ? (
          <Text style={[typography.bodyEditorial, styles.note, { color: tokens.text.secondary }]}>
            No confirmed map pins in {initialQuery}. Check each listing before visiting.
          </Text>
        ) : null}
        {similar ? (
          <Text testID="search-similar" style={[typography.bodyEditorial, styles.note, { color: tokens.text.secondary }]}>
            No exact match. Similar names:
          </Text>
        ) : null}
        {nothing ? (
          <Text style={[typography.bodyEditorial, styles.note, { color: tokens.text.secondary }]}>
            {category === 'All' ? 'No crag, gym or route matches.' : `No ${category.toLowerCase()} match these filters.`}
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
  close: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', ...shape.control },
  note: { paddingHorizontal: primitives.spacing.lg, paddingTop: primitives.spacing.md },
  filters: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: primitives.spacing.sm,
    paddingHorizontal: primitives.spacing.lg,
    paddingTop: primitives.spacing.sm,
  },
  heading: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    paddingHorizontal: primitives.spacing.lg,
    paddingTop: primitives.spacing.lg,
    paddingBottom: primitives.spacing.sm,
  },
  result: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1 },
  gymResult: { paddingRight: primitives.spacing.md },
  pinAction: { flex: 1, borderBottomWidth: 0 },
  row: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.md,
    paddingHorizontal: primitives.spacing.lg,
    paddingVertical: primitives.spacing.sm,
    borderBottomWidth: 1,
  },
  offMap: {
    gap: primitives.spacing.sm,
    paddingHorizontal: primitives.spacing.lg,
    paddingVertical: primitives.spacing.sm,
    borderBottomWidth: 1,
  },
  offMapTop: { flexDirection: 'row', alignItems: 'flex-start', gap: primitives.spacing.md },
  body: { flex: 1, gap: 2 },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: primitives.spacing.sm },
  seeAll: { minHeight: 48, justifyContent: 'center', paddingHorizontal: primitives.spacing.lg },
});
