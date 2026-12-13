import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View, type ListRenderItem } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Flag, History, Trash, TrendingUp } from 'lucide-react-native';
import { ALL_ROUTES, CRAGS, getRoute } from '../../data';
import { formatGrade } from '../../lib/grades';
import { derivedPyramid, type RouteTick } from '../../lib/journal';
import { deleteLine } from '../../lib/journal-edit';
import { computeProgress, todayIso } from '../../lib/ticks';
import { useAppState } from '../../state/AppState';
import { useTheme } from '../../theme/ThemeProvider';
import { tabBarSpace } from '../../theme/layout';
import { primitives, typography } from '../../theme/tokens';
import { GradeBadge } from '../routes/GradeBadge';
import { formatDate } from '../ticks/dates';
import { GradePyramid } from '../ticks/GradePyramid';
import { InstrumentButton } from '../ui/Primitives';
import { Confirm } from './formParts';
import { climbName, outcomeLabel, summarizeClimbs } from './journalView';
import { LoadError } from './LoadError';
import { Row } from './LogRows';
import { useDelete } from './sheetHooks';

const ROUTES_BY_ID = new Map(ALL_ROUTES.map((r) => [r.id, r]));
const CRAG_NAMES = new Map(CRAGS.map((c) => [c.id, c.name]));
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** "2026-12-09" -> "9 DEC 2026" (today gets a TODAY prefix). */
function dateHeading(iso: string): string {
  const date = formatDate(iso).replace(/^0/, '');
  return iso === todayIso() ? `TODAY · ${date}` : date;
}

type Item = { kind: 'date'; key: string; dateIso: string } | { kind: 'tick'; key: string; tick: RouteTick };
const keyExtractor = (item: Item) => item.key;

/** Sends are already newest first send first. */
function groupByDate(sends: RouteTick[]): Item[] {
  const items: Item[] = [];
  let last = '';
  for (const tick of sends) {
    const { dateIso } = tick.first;
    if (dateIso !== last) {
      items.push({ kind: 'date', key: `date-${dateIso}`, dateIso });
      last = dateIso;
    }
    items.push({ kind: 'tick', key: tick.routeId, tick });
  }
  return items;
}

/** The official routes sent, derived from the journal (SPEC §5.8). */
export function RouteTicksView({ header, footer }: { header: React.ReactElement; footer: React.ReactElement }) {
  const { tokens, gradeSystem } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { ready, loadError, journal, routeTicks, sent, projects } = useAppState();
  const remove = useDelete();
  const [asking, setAsking] = useState<string | null>(null);

  const items = useMemo(() => groupByDate(routeTicks.sends), [routeTicks]);
  const pyramid = useMemo(() => derivedPyramid(routeTicks.sends, ROUTES_BY_ID), [routeTicks]);
  const climbs = useMemo(() => summarizeClimbs(journal), [journal]);
  const progress = useMemo(
    () => CRAGS.map((c) => ({ crag: c, ...computeProgress(c.sectors.flatMap((s) => s.routes), sent) })),
    [sent],
  );
  const hardest = pyramid[0];

  const openHistory = (routeId: string) =>
    router.push({ pathname: '/history', params: { climb: `route:${routeId}` } });
  const nameOf = (routeId: string) => {
    const climb = climbs.get(`route:${routeId}`);
    return getRoute(routeId)?.name ?? climb?.name ?? routeId;
  };

  const renderItem: ListRenderItem<Item> = ({ item }) => {
    if (item.kind === 'date') {
      return (
        <Text
          testID={item.key}
          accessibilityRole="header"
          style={[typography.specMono, styles.dateHeader, { color: tokens.text.secondary }]}
        >
          {dateHeading(item.dateIso)}
        </Text>
      );
    }
    const { routeId, first, sendCount } = item.tick;
    const route = getRoute(routeId);
    const name = route?.name ?? climbName(first.climb);
    const style = outcomeLabel(first);
    const meta = [
      style.toUpperCase(),
      sendCount > 1 ? `${sendCount} SENDS` : '',
      first.stars ? `${first.stars}/5` : '',
      first.perceivedGradeFr ? `FELT ${formatGrade(first.perceivedGradeFr, gradeSystem)}` : '',
      (CRAG_NAMES.get(route?.cragId ?? '') ?? first.climb.cragName ?? '').toUpperCase(),
    ]
      .filter(Boolean)
      .join(' · ');
    const single = sendCount === 1;
    const Action = single ? Trash : History;

    return (
      <>
        <View style={[styles.row, { borderBottomColor: tokens.border.hairline }]}>
          <Pressable
            testID={`route-tick-${routeId}`}
            onPress={() =>
              route ? router.push({ pathname: '/route/[routeId]', params: { routeId } }) : openHistory(routeId)
            }
            accessibilityRole="button"
            accessibilityLabel={`${name}, ${style}, ${formatDate(first.dateIso)}`}
            style={({ pressed }) => [styles.main, pressed && { backgroundColor: tokens.bg.surfaceRaised }]}
          >
            {route ? <GradeBadge gradeFr={route.gradeFr} /> : null}
            <View style={styles.body}>
              <Text style={[typography.routeTitle, { color: tokens.text.primary }]} numberOfLines={1}>
                {name}
              </Text>
              <Text
                testID={`route-tick-meta-${routeId}`}
                style={[typography.specMono, styles.meta, { color: tokens.text.secondary }]}
                numberOfLines={1}
              >
                {meta}
              </Text>
              {first.notes ? (
                <Text style={[typography.bodyEditorial, styles.note, { color: tokens.text.secondary }]} numberOfLines={2}>
                  {first.notes}
                </Text>
              ) : null}
            </View>
          </Pressable>
          <Pressable
            testID={`route-tick-action-${routeId}`}
            onPress={() => (single ? setAsking(routeId) : openHistory(routeId))}
            accessibilityRole="button"
            accessibilityLabel={single ? `Delete the send of ${name}` : `${sendCount} sends of ${name}. Open history to delete one`}
            style={({ pressed }) => [styles.action, pressed && { backgroundColor: tokens.bg.surfaceRaised }]}
          >
            <Action size={18} strokeWidth={1.5} color={tokens.text.secondary} />
          </Pressable>
        </View>
        {asking === routeId && single ? (
          <View style={[styles.pad, styles.ask]}>
            <Confirm
              question={`Delete your send of ${name}?`}
              detail="It is also removed from My log: it is the same record. Attempts and any project stay."
              keep="Keep it"
              yes="Delete"
              onKeep={() => setAsking(null)}
              onYes={() => {
                setAsking(null);
                void remove(deleteLine(first.id), 'Send deleted');
              }}
            />
          </View>
        ) : null}
      </>
    );
  };

  const label = [typography.microLabel, styles.label, { color: tokens.text.secondary }];
  // Grades keep their case (6a is not 6A); the words around them are uppercased.
  const totals = [
    plural(sent.size, 'send').toUpperCase(),
    plural(projects.size, 'project').toUpperCase(),
    hardest ? `HARDEST ${formatGrade(hardest.gradeFr, gradeSystem)}` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <FlatList
      data={items}
      keyExtractor={keyExtractor}
      renderItem={renderItem}
      extraData={asking}
      contentContainerStyle={[styles.content, { paddingBottom: tabBarSpace(insets.bottom) + primitives.spacing.xl }]}
      scrollIndicatorInsets={{ bottom: tabBarSpace(insets.bottom) }}
      ListHeaderComponent={
        <View>
          {header}
          <View style={styles.pad}>
            <Text testID="logbook-totals" style={[typography.specMono, styles.totals, { color: tokens.text.secondary }]} numberOfLines={1}>
              {totals}
            </Text>
            {loadError ? <LoadError message={loadError} /> : null}
          </View>
        </View>
      }
      ListEmptyComponent={
        loadError ? undefined : !ready ? (
          <View style={[styles.pad, styles.empty]}>
            <Text style={[typography.bodyEditorial, { color: tokens.text.secondary }]}>Loading your ticks…</Text>
          </View>
        ) : (
          <View style={[styles.pad, styles.empty]}>
            <Text style={[typography.bodyEditorial, { color: tokens.text.secondary }]}>No ticks yet.</Text>
            <InstrumentButton label="Find a route" onPress={() => router.push('/routes')} />
          </View>
        )
      }
      ListFooterComponent={
        <View>
          {projects.size ? (
            <View testID="projects">
              <Text style={[label, styles.pad]}>Projects</Text>
              {[...projects].map((routeId) => (
                <Row
                  key={routeId}
                  testID={`project-${routeId}`}
                  icon={Flag}
                  title={nameOf(routeId)}
                  meta={(CRAG_NAMES.get(getRoute(routeId)?.cragId ?? '') ?? '').toUpperCase()}
                  onPress={() => openHistory(routeId)}
                />
              ))}
            </View>
          ) : null}

          {routeTicks.partials.length ? (
            <View testID="partials">
              <Text style={[label, styles.pad]}>Partial sends</Text>
              <Text style={[typography.bodyEditorial, styles.pad, { color: tokens.text.secondary }]}>
                Pitches sent on routes you have not sent whole. These count toward nothing.
              </Text>
              {routeTicks.partials.map((p) => (
                <Row
                  key={p.routeId}
                  testID={`partial-${p.routeId}`}
                  icon={TrendingUp}
                  title={nameOf(p.routeId)}
                  meta={`PARTIAL · PITCH ${p.pitchLabels.join(', ')} · LAST ${formatDate(p.lastSendIso)}`}
                  onPress={() => openHistory(p.routeId)}
                />
              ))}
            </View>
          ) : null}

          {pyramid.length ? (
            <View style={styles.pad}>
              <Text style={label}>Pyramid</Text>
              <GradePyramid rows={pyramid} />
            </View>
          ) : null}

          <View style={[styles.pad, styles.cragsHeaderRow]}>
            <Text style={label}>Crags</Text>
            <Text style={[typography.specMono, styles.cragsNote, { color: tokens.text.secondary }]}>
              GRADED · EXCL. OPEN
            </Text>
          </View>
          {progress.map(({ crag, sent: done, total }) => (
            <Pressable
              key={crag.id}
              testID={`progress-${crag.id}`}
              onPress={() => router.push({ pathname: '/routes', params: { cragId: crag.id } })}
              accessibilityRole="button"
              accessibilityLabel={`${crag.name}, ${done} of ${total} sent. Show routes`}
              style={({ pressed }) => [
                styles.progressRow,
                { borderBottomColor: tokens.border.hairline },
                pressed && { backgroundColor: tokens.bg.surfaceRaised },
              ]}
            >
              <View style={styles.progressTop}>
                <Text style={[typography.routeTitle, { color: tokens.text.primary }]}>{crag.name}</Text>
                <Text style={[typography.specMono, { color: tokens.text.secondary }]}>
                  {done}/{total}
                </Text>
              </View>
              <View style={[styles.progressTrack, { backgroundColor: tokens.bg.interactive }]}>
                <View
                  style={{ width: `${total ? (done / total) * 100 : 0}%`, height: 3, backgroundColor: tokens.accent.sent }}
                />
              </View>
            </Pressable>
          ))}

          {footer}
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  // Bottom padding is set inline: the list runs under the floating tab bar.
  content: { paddingTop: primitives.spacing.lg },
  pad: { paddingHorizontal: primitives.spacing.lg },
  cragsHeaderRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: primitives.spacing.sm },
  cragsNote: { fontSize: 10, lineHeight: 14 },
  totals: { marginTop: primitives.spacing.sm, marginBottom: primitives.spacing.sm, letterSpacing: 0.4 },
  dateHeader: {
    paddingHorizontal: primitives.spacing.lg,
    paddingTop: primitives.spacing.lg,
    paddingBottom: primitives.spacing.sm,
  },
  row: { flexDirection: 'row', alignItems: 'stretch', borderBottomWidth: 1 },
  main: {
    flex: 1,
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.md,
    paddingLeft: primitives.spacing.lg,
    paddingVertical: primitives.spacing.sm,
  },
  body: { flex: 1, gap: 2 },
  meta: { fontSize: 11, lineHeight: 14 },
  note: { fontSize: 13, lineHeight: 18 },
  action: { width: 56, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  ask: { paddingVertical: primitives.spacing.md },
  label: { marginTop: primitives.spacing.xl, marginBottom: primitives.spacing.sm },
  progressRow: {
    minHeight: 56,
    justifyContent: 'center',
    gap: primitives.spacing.sm,
    paddingHorizontal: primitives.spacing.lg,
    paddingVertical: primitives.spacing.md,
    borderBottomWidth: 1,
  },
  progressTop: { flexDirection: 'row', justifyContent: 'space-between' },
  progressTrack: { height: 3 },
  empty: { alignItems: 'flex-start', gap: primitives.spacing.md },
});
