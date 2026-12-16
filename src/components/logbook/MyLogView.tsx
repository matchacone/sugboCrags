import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View, type ListRenderItem } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronDown, ChevronUp, MapPin } from 'lucide-react-native';
import { formatTries, logStats, type LogStats } from '../../lib/journal-stats';
import { todayIso } from '../../lib/ticks';
import { useAppState } from '../../state/AppState';
import { useTheme } from '../../theme/ThemeProvider';
import { tabBarSpace } from '../../theme/layout';
import { shape } from '../../theme/shape';
import { primitives, typography } from '../../theme/tokens';
import { Chip } from '../routes/Chip';
import { formatDate } from '../ticks/dates';
import { InstrumentButton, PrimaryButton } from '../ui/Primitives';
import { SearchField } from '../ui/SearchField';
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
const PROJECT_STATUSES = [
  { value: undefined, label: 'All projects' },
  { value: 'active', label: 'Active' },
  { value: 'completed', label: 'Completed' },
] as const;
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

function JournalStats({ stats, year }: { stats: LogStats; year?: string }) {
  const { tokens } = useTheme();
  const [expanded, setExpanded] = useState(false);
  const Chevron = expanded ? ChevronUp : ChevronDown;
  const metrics = [
    { label: 'Climbing days', value: stats.climbingDays },
    { label: 'Recorded sessions', value: stats.sessions },
    { label: 'Tries', value: formatTries(stats.attempts) },
    { label: 'Projects completed', value: stats.projectsCompleted },
  ];

  return (
    <View style={[styles.statsCard, { borderColor: tokens.border.strong, backgroundColor: tokens.bg.surface }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        onPress={() => setExpanded((current) => !current)}
        style={({ pressed }) => [styles.statsButton, pressed && { backgroundColor: tokens.bg.interactive }]}
      >
        <Text style={[typography.microLabel, styles.statsLabel, { color: tokens.text.primary }]}>
          {year ? year + ' statistics' : 'All-time statistics'}
        </Text>
        <Chevron size={16} color={tokens.text.secondary} />
      </Pressable>
      {expanded ? (
        <View style={[styles.statsBody, { borderColor: tokens.border.hairline }]}>
          {metrics.map(({ label, value }) => (
            <View key={label} style={styles.statsRow}>
              <Text style={[typography.bodyEditorial, styles.statsLabel, { color: tokens.text.secondary }]}>{label}</Text>
              <Text style={[typography.specMono, { color: tokens.text.primary }]}>{value}</Text>
            </View>
          ))}
          <Text accessibilityRole="header" style={[typography.microLabel, { color: tokens.text.primary }]}>
            Most visited crags
          </Text>
          {stats.mostVisited.length ? stats.mostVisited.map(({ cragId, cragName, visits }) => (
            <View key={cragId} style={styles.statsRow}>
              <Text style={[typography.bodyEditorial, styles.statsLabel, { color: tokens.text.secondary }]}>{cragName}</Text>
              <Text style={[typography.specMono, { color: tokens.text.primary }]}>
                {visits === 1 ? '1 visit' : `${visits} visits`}
              </Text>
            </View>
          )) : (
            <Text style={[typography.bodyEditorial, { color: tokens.text.secondary }]}>No visits recorded.</Text>
          )}
        </View>
      ) : null}
    </View>
  );
}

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
  const stats = useMemo(() => logStats(journal, active.year), [journal, active.year]);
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
              <JournalStats stats={stats} year={active.year} />
              <PrimaryButton testID="log-climb" label="Log a climb" onPress={() => router.push('/entry/new')} />
              <InstrumentButton
                testID="add-visit"
                label="New session"
                onPress={() => router.push({ pathname: '/entry/new', params: { kind: 'visit' } })}
              />
              {empty && !journal.climbs.length ? null : (
                <>
                  <SearchField
                    testID="log-search"
                    label="Search your log"
                    placeholder="Name, crag, grade or note"
                    value={active.query}
                    onChangeText={(query) => set({ query })}
                  />
                  {chipRow(
                    SHOW.filter((s) => view === 'activity' || s.value !== 'visits').map((s) => (
                      <Chip
                        key={s.value}
                        testID={`filter-${s.value}`}
                        label={s.label}
                        selected={active.show === s.value}
                        onPress={() => set({ show: s.value, projectStatus: undefined })}
                      />
                    )),
                  )}
                  {active.show === 'projects' && chipRow(
                    PROJECT_STATUSES.map(({ value, label }) => (
                      <Chip
                        key={value ?? 'all'}
                        testID={`filter-project-${value ?? 'all'}`}
                        label={label}
                        selected={active.projectStatus === value}
                        onPress={() => set({ projectStatus: value })}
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
          ) : view === 'activity' && journal.climbs.length > 0 ? (
            <>
              {note('Your saved climbs have no entries yet.')}
              <InstrumentButton testID="view-saved-climbs" label="View saved climbs" onPress={() => onViewChange('climbs')} />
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
  statsCard: { ...shape.control, borderWidth: 1, overflow: 'hidden' },
  statsButton: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: primitives.spacing.sm,
    paddingHorizontal: primitives.spacing.md,
    paddingVertical: primitives.spacing.sm,
  },
  statsBody: { borderTopWidth: 1, padding: primitives.spacing.md, gap: primitives.spacing.sm },
  statsRow: { flexDirection: 'row', justifyContent: 'space-between', gap: primitives.spacing.md },
  statsLabel: { flex: 1 },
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
