import React, { useDeferredValue, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { getCrag, getSector } from '../../data';
import type { Journal, Route } from '../../data/schema';
import { ROUTES_BY_GRADE, routeSearch } from '../../lib/filters';
import { formatGrade } from '../../lib/grades';
import { useTheme } from '../../theme/ThemeProvider';
import { primitives, typography } from '../../theme/tokens';
import { SearchField } from '../ui/SearchField';
import { SHEET_HEADER_HEIGHT } from '../ui/SheetHeader';
import type { Target } from './formState';
import { climbList, matchesClimb, NO_FILTER } from './journalView';

/** Enough to scroll; anything further is found by typing. */
const LIMIT = 40;

const placeOf = (route: Route) => [getCrag(route.cragId)?.name, getSector(route.sectorId)?.name].filter(Boolean).join(' · ');

/** The climb step of the form: the user's own climbs, then guidebook routes, then a new name. */
export function RoutePicker({
  journal,
  cragId,
  keyboardHeight,
  onSelect,
}: {
  journal: Journal;
  /** Offer only this crag's climbs and routes, as a session does. */
  cragId?: string;
  keyboardHeight: number;
  /** `name` is what was typed, to start a custom climb with. */
  onSelect: (target: Target, name?: string) => void;
}) {
  const { scrollRate, tokens, gradeSystem } = useTheme();
  const [query, setQuery] = useState('');
  const own = useMemo(() => climbList(journal, { ...NO_FILTER, cragId }).filter((c) => c.custom), [journal, cragId]);
  // Typing is never held up by the list.
  const shown = useDeferredValue(query);
  const mine = own.filter((c) => matchesClimb(shown, c));
  const listed = useMemo(() => (cragId ? ROUTES_BY_GRADE.filter((r) => r.cragId === cragId) : ROUTES_BY_GRADE), [cragId]);
  const { items: found, similar } = useMemo(() => routeSearch(listed)(shown), [listed, shown]);
  const typed = query.trim();

  const heading = (text: string) => (
    <Text accessibilityRole="header" style={[typography.microLabel, styles.group, { color: tokens.text.secondary }]}>
      {text}
    </Text>
  );
  const row = (testID: string, title: string, detail: string, onPress: () => void) => (
    <Pressable
      key={testID}
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${detail}`}
      style={({ pressed }) => [
        styles.row,
        { borderBottomColor: tokens.border.hairline },
        pressed && { backgroundColor: tokens.bg.surfaceRaised },
      ]}
    >
      <Text style={[typography.routeTitle, { color: tokens.text.primary }]}>{title}</Text>
      <Text style={[typography.bodyEditorial, { color: tokens.text.secondary }]}>{detail}</Text>
    </Pressable>
  );

  return (
    <ScrollView
      decelerationRate={scrollRate}
      nestedScrollEnabled
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[styles.content, { paddingBottom: primitives.spacing.xxl + keyboardHeight }]}
    >
      <View style={styles.pad}>
        <SearchField testID="climb-search" label="Search climbs" placeholder="Route, crag or grade" value={query} onChangeText={setQuery} />
      </View>

      {row('pick-custom', typed ? `Add “${typed}” as your own climb` : 'Add your own climb', 'Outside the guidebook', () =>
        onSelect({ kind: 'custom' }, typed),
      )}

      {mine.length ? heading('Your climbs') : null}
      {mine.map((c) =>
        row(
          `pick-climb-${c.climbId}`,
          c.name,
          [c.gradeText, 'Custom', c.cragName].filter(Boolean).join(' · '),
          () => onSelect({ kind: 'climb', climbId: c.climbId }),
        ),
      )}

      {found.length ? heading(similar ? 'Similar guidebook routes' : 'Guidebook routes') : null}
      {found.slice(0, LIMIT).map((route) =>
        row(
          `pick-route-${route.id}`,
          route.name,
          `${formatGrade(route.gradeFr, gradeSystem)} · ${placeOf(route)}`,
          () => onSelect({ kind: 'route', routeId: route.id }),
        ),
      )}

      {found.length > LIMIT ? (
        <Text style={[typography.bodyEditorial, styles.pad, styles.more, { color: tokens.text.secondary }]}>
          Showing {LIMIT} of {found.length}. Type to narrow.
        </Text>
      ) : found.length ? null : (
        <Text style={[typography.bodyEditorial, styles.pad, styles.more, { color: tokens.text.secondary }]}>
          {listed.length ? 'No guidebook route matches.' : 'This crag has no guidebook routes yet.'} Add it as your own climb.
        </Text>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: SHEET_HEADER_HEIGHT + primitives.spacing.sm },
  pad: { paddingHorizontal: primitives.spacing.lg },
  more: { paddingTop: primitives.spacing.md },
  group: { paddingHorizontal: primitives.spacing.lg, paddingTop: primitives.spacing.lg, paddingBottom: primitives.spacing.sm },
  row: {
    minHeight: 56,
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: primitives.spacing.lg,
    paddingVertical: primitives.spacing.sm,
    borderBottomWidth: 1,
  },
});
