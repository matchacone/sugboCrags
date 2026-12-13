import React, { useCallback, useMemo } from 'react';
import { FlatList, ScrollView, StyleSheet, Text, View, type ListRenderItem } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MapPin } from 'lucide-react-native';
import { logStats } from '../../lib/journal-stats';
import { todayIso } from '../../lib/ticks';
import { useAppState } from '../../state/AppState';
import { useTheme } from '../../theme/ThemeProvider';
import { tabBarSpace } from '../../theme/layout';
import { primitives, typography } from '../../theme/tokens';
import { Chip } from '../routes/Chip';
import { formatDate } from '../ticks/dates';
import { InstrumentButton, PrimaryButton } from '../ui/Primitives';
import { Input } from './formParts';
import {
  activityItems,
  climbList,
  filterOptions,
  isFiltering,
  NO_FILTER,
  type ActivityItem,
  type ClimbSummary,
  type LogFilter,
  type Show,
} from './journalView';
import { LoadError } from './LoadError';
import { ClimbRow, LineRow, MarkRow, Row, VisitRow } from './LogRows';

export type LogView = 'activity' | 'climbs';

const SHOW: { value: Show; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'sends', label: 'Sent' },
  { value: 'attempts', label: 'Attempts' },
  { value: 'projects', label: 'Projects' },
  { value: 'visits', label: 'Sessions' },
];
const SOURCES = [
  { value: 'all', label: 'All climbs' },
  { value: 'guidebook', label: 'Guidebook' },
  { value: 'custom', label: 'Custom' },
] as const;
const plural = (n: number, word: string) => `${n} ${n === 1 ? word : `${word}S`}`;

/** "2026-12-09" -> "9 DEC 2026" (today gets a TODAY prefix). */
function dateHeading(iso: string): string {
  const date = formatDate(iso).replace(/^0/, '');
  return iso === todayIso() ? `TODAY · ${date}` : date;
}

type Item = ActivityItem | { type: 'climb'; key: string; climb: ClimbSummary };
const keyExtractor = (item: Item) => item.key;

/** The My log half of the Logbook tab: everything recorded, searched and filtered. */
export function MyLogView({
  header,
  footer,
  view,
  onViewChange,
  filter,
  onFilterChange,
}: {
  header: React.ReactElement;
  footer: React.ReactElement;
  view: LogView;
  onViewChange: (next: LogView) => void;
  filter: LogFilter;
  onFilterChange: (next: LogFilter) => void;
}) {
  const { tokens } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { ready, loadError, journal } = useAppState();

  const loaded = ready && !loadError;
  const options = useMemo(() => filterOptions(journal), [journal]);
  const usable = useMemo<LogFilter>(
    () => ({
      ...filter,
      cragId: options.crags.some((c) => c.id === filter.cragId) ? filter.cragId : undefined,
      year: filter.year && options.years.includes(filter.year) ? filter.year : undefined,
    }),
    [filter, options],
  );
  // Sessions are not climbs, so the choice means nothing in the climb list.
  const active = useMemo<LogFilter>(
    () => (view === 'climbs' && usable.show === 'visits' ? { ...usable, show: 'all' } : usable),
    [view, usable],
  );
  const items = useMemo<Item[]>(
    () =>
      !loaded
        ? []
        : view === 'activity'
          ? activityItems(journal, active)
          : climbList(journal, active).map((climb) => ({ type: 'climb', key: climb.key, climb })),
    [loaded, view, journal, active],
  );
  const empty = !journal.sessions.length && !journal.logs.length && !journal.projectMarks.length;
  const stats = useMemo(() => logStats(journal), [journal]);
  const set = (patch: Partial<LogFilter>) => onFilterChange({ ...active, ...patch });

  const openLine = useCallback(
    (id: string) => router.push({ pathname: '/entry/[entryId]', params: { entryId: id } }),
    [router],
  );
  const openVisit = useCallback(
    (id: string) => router.push({ pathname: '/entry/[entryId]', params: { entryId: id, type: 'visit' } }),
    [router],
  );
  const openHistory = useCallback(
    (key: string) => router.push({ pathname: '/history', params: { climb: key } }),
    [router],
  );

  const renderItem: ListRenderItem<Item> = useCallback(
    ({ item }) => {
      switch (item.type) {
        case 'date':
          return (
            <Text
              testID={`log-${item.key}`}
              accessibilityRole="header"
              style={[typography.specMono, styles.date, { color: tokens.text.secondary }]}
            >
              {dateHeading(item.dateIso)}
            </Text>
          );
        case 'session':
          return (
            <Row
              testID={`session-${item.session.id}`}
              icon={MapPin}
              title={item.session.cragName}
              meta={`SESSION · ${plural(item.climbs, 'CLIMB')}`}
              note={item.session.notes}
              onPress={() => openVisit(item.session.id)}
            />
          );
        case 'visit':
          return <VisitRow session={item.session} onPress={() => openVisit(item.session.id)} />;
        case 'line':
          return <LineRow line={item.line} climb={item.climb} indent={item.inSession} onPress={() => openLine(item.line.id)} />;
        case 'mark':
          return <MarkRow mark={item.mark} climb={item.climb} onPress={() => openHistory(item.climb.key)} />;
        case 'climb':
          return <ClimbRow climb={item.climb} onPress={() => openHistory(item.climb.key)} />;
      }
    },
    [tokens.text.secondary, openVisit, openLine, openHistory],
  );

  const chipRow = (children: React.ReactNode) => (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.chips}
      style={styles.bleed}
    >
      {children}
    </ScrollView>
  );
  const note = (text: string) => <Text style={[typography.bodyEditorial, { color: tokens.text.secondary }]}>{text}</Text>;

  return (
    <FlatList
      testID="activity-list"
      data={items}
      keyExtractor={keyExtractor}
      renderItem={renderItem}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[styles.content, { paddingBottom: tabBarSpace(insets.bottom) + primitives.spacing.xl }]}
      scrollIndicatorInsets={{ bottom: tabBarSpace(insets.bottom) }}
      // The header is passed as an element, so typing in the search box keeps its focus.
      ListHeaderComponent={
        <View>
          {header}
          {loaded ? (
            <View style={[styles.pad, styles.controls]}>
              <Text testID="activity-totals" style={[typography.specMono, { color: tokens.text.secondary }]}>
                {[
                  plural(stats.climbs, 'CLIMB'),
                  `${stats.sends} SENT`,
                  plural(stats.cragDays, 'CRAG DAY'),
                ].join(' · ')}
              </Text>
              <PrimaryButton testID="log-climb" label="Log a climb" onPress={() => router.push('/entry/new')} />
              <InstrumentButton
                testID="add-visit"
                label="New session"
                onPress={() => router.push({ pathname: '/entry/new', params: { kind: 'visit' } })}
              />
              {empty && !journal.climbs.length ? null : (
                <>
                  <Input
                    testID="log-search"
                    label="Search your log"
                    placeholder="Search name, crag, grade or note"
                    value={active.query}
                    onChangeText={(query) => set({ query })}
                    autoCorrect={false}
                  />
                  {chipRow(
                    SHOW.filter((s) => view === 'activity' || s.value !== 'visits').map((s) => (
                      <Chip
                        key={s.value}
                        testID={`filter-${s.value}`}
                        label={s.label}
                        selected={active.show === s.value}
                        onPress={() => set({ show: s.value })}
                      />
                    )),
                  )}
                  {chipRow(
                    SOURCES.map((s) => (
                      <Chip
                        key={s.value}
                        testID={`filter-source-${s.value}`}
                        label={s.label}
                        selected={active.source === s.value}
                        onPress={() => set({ source: s.value })}
                      />
                    )),
                  )}
                  {chipRow(
                    [{ id: undefined, name: 'All crags' }, ...options.crags].map((c) => (
                      <Chip
                        key={c.id ?? 'all'}
                        testID={`filter-crag-${c.id ?? 'all'}`}
                        label={c.name}
                        selected={active.cragId === c.id}
                        onPress={() => set({ cragId: c.id })}
                      />
                    )),
                  )}
                  {chipRow(
                    [undefined, ...options.years].map((year) => (
                      <Chip
                        key={year ?? 'all'}
                        testID={`filter-year-${year ?? 'all'}`}
                        label={year ?? 'All years'}
                        selected={active.year === year}
                        onPress={() => set({ year })}
                      />
                    )),
                  )}
                  <View style={styles.views}>
                    <Chip testID="list-activity" label="Activity" selected={view === 'activity'} onPress={() => onViewChange('activity')} />
                    <Chip testID="list-climbs" label="Climbs" selected={view === 'climbs'} onPress={() => onViewChange('climbs')} />
                  </View>
                </>
              )}
            </View>
          ) : null}
        </View>
      }
      ListEmptyComponent={
        <View style={[styles.pad, styles.empty]}>
          {loadError ? (
            <LoadError message={loadError} />
          ) : !ready ? (
            note('Loading your log…')
          ) : isFiltering(active) ? (
            <>
              {note('Nothing matches this search and these filters.')}
              <InstrumentButton testID="filter-clear" label="Clear filters" onPress={() => onFilterChange(NO_FILTER)} />
            </>
          ) : (
            note('Nothing in your log yet. Log a climb or start a session.')
          )}
        </View>
      }
      ListFooterComponent={footer}
    />
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: primitives.spacing.lg },
  pad: { paddingHorizontal: primitives.spacing.lg, gap: primitives.spacing.md },
  controls: { marginTop: primitives.spacing.md },
  bleed: { marginHorizontal: -primitives.spacing.lg },
  chips: { gap: primitives.spacing.sm, paddingHorizontal: primitives.spacing.lg, paddingVertical: 4 },
  views: { flexDirection: 'row', gap: primitives.spacing.sm },
  date: {
    paddingHorizontal: primitives.spacing.lg,
    paddingTop: primitives.spacing.lg,
    paddingBottom: primitives.spacing.sm,
  },
  empty: { alignItems: 'flex-start', paddingTop: primitives.spacing.lg },
});
