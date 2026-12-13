import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View, type ListRenderItem } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Settings } from 'lucide-react-native';
import { ALL_ROUTES, CRAGS, getRoute } from '../../src/data';
import type { TickEntry } from '../../src/data/schema';
import { exportBackup, pickBackup, type RecordCounts } from '../../src/lib/backup';
import { BackupFormatError } from '../../src/lib/backup-format';
import { formatGrade } from '../../src/lib/grades';
import { computeGradePyramid, computeProgress, todayIso } from '../../src/lib/ticks';
import { useAppState } from '../../src/state/AppState';
import { useTheme } from '../../src/theme/ThemeProvider';
import { tabBarSpace } from '../../src/theme/layout';
import { primitives, typography } from '../../src/theme/tokens';
import { InstrumentButton, OfflinePill } from '../../src/components/ui/Primitives';
import { GradePyramid } from '../../src/components/ticks/GradePyramid';
import { TickRow } from '../../src/components/ticks/TickRow';
import { formatDate } from '../../src/components/ticks/dates';
import { useDeleteTick } from '../../src/components/ticks/useDeleteTick';

const ROUTES_BY_ID = new Map(ALL_ROUTES.map((r) => [r.id, r]));
const CRAG_NAMES = new Map(CRAGS.map((c) => [c.id, c.name]));
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** "2 ticks and 1 log entry"; a kind with none is left out. */
const describeRecords = ({ ticks, entries }: RecordCounts) =>
  [ticks ? plural(ticks, 'tick') : '', entries ? plural(entries, 'log entry', 'log entries') : ''].filter(Boolean).join(' and ');

/** Ticks newest first, with a header row before each new date. */
type Item = { kind: 'date'; key: string; dateIso: string } | { kind: 'tick'; key: string; tick: TickEntry };
const keyExtractor = (item: Item) => item.key;

export function groupByDate(ticks: TickEntry[]): Item[] {
  const sorted = [...ticks].sort(
    (a, b) => b.dateIso.localeCompare(a.dateIso) || b.createdAt.localeCompare(a.createdAt),
  );
  const items: Item[] = [];
  let last = '';
  for (const tick of sorted) {
    if (tick.dateIso !== last) {
      items.push({ kind: 'date', key: `date-${tick.dateIso}`, dateIso: tick.dateIso });
      last = tick.dateIso;
    }
    items.push({ kind: 'tick', key: tick.id, tick });
  }
  return items;
}

/** "2026-12-09" -> "9 DEC 2026" (today gets a TODAY prefix). */
function dateHeading(iso: string): string {
  const date = formatDate(iso).replace(/^0/, '');
  return iso === todayIso() ? `TODAY · ${date}` : date;
}

export default function LogbookScreen() {
  const { tokens, gradeSystem, showToast } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { ticks, sent, projects, readBackup, importBackup } = useAppState();
  const deleteTick = useDeleteTick();
  const [busy, setBusy] = useState(false);

  const items = useMemo(() => groupByDate(ticks), [ticks]);
  const pyramid = useMemo(() => computeGradePyramid(ticks, ROUTES_BY_ID), [ticks]);
  const progress = useMemo(
    () => CRAGS.map((c) => ({ crag: c, ...computeProgress(c.sectors.flatMap((s) => s.routes), sent) })),
    [sent],
  );
  const hardest = pyramid[0];

  const onExport = async () => {
    if (busy) return;
    setBusy(true);
    try {
      // From the database, not the screen's lists, which may not have loaded.
      const records = await readBackup();
      if (!records.ticks.length && !records.entries.length) {
        showToast({ message: 'Nothing to export yet.' });
        return;
      }
      const counts = await exportBackup(records, gradeSystem);
      showToast({ message: `Backup ready to share: ${describeRecords(counts)}.` });
    } catch (e) {
      showToast({ message: e instanceof BackupFormatError ? e.message : 'Export failed.' });
    } finally {
      setBusy(false);
    }
  };

  const onImport = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await pickBackup();
      if (res.kind === 'error') showToast({ message: res.message });
      if (res.kind === 'ok') {
        const { added, skipped } = await importBackup(res.records);
        const summary = describeRecords({ ticks: added.ticks.length, entries: added.entries.length });
        const here = skipped.ticks + skipped.entries;
        showToast({
          message: summary ? `${summary} added${here ? `. ${here} already here` : ''}` : 'Nothing new in that backup.',
        });
      }
    } catch {
      // Re-importing is safe whether or not anything was saved: records already here are skipped.
      showToast({ message: 'Import failed. You can safely try again.' });
    } finally {
      setBusy(false);
    }
  };

  const openRoute = useCallback(
    (routeId: string) => router.push({ pathname: '/route/[routeId]', params: { routeId } }),
    [router],
  );

  const renderItem = useCallback<ListRenderItem<Item>>(
    ({ item }) => {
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
      const route = getRoute(item.tick.routeId);
      return (
        <TickRow
          tick={item.tick}
          route={route}
          place={route ? CRAG_NAMES.get(route.cragId) : undefined}
          onPress={route ? () => openRoute(route.id) : undefined}
          onDelete={deleteTick}
          hideDate
        />
      );
    },
    [openRoute, deleteTick, tokens],
  );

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
    <View style={[styles.screen, { backgroundColor: tokens.bg.canvas, paddingTop: insets.top }]}>
      <FlatList
        data={items}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        contentContainerStyle={[styles.content, { paddingBottom: tabBarSpace(insets.bottom) + primitives.spacing.xl }]}
        scrollIndicatorInsets={{ bottom: tabBarSpace(insets.bottom) }}
        ListHeaderComponent={
          <View style={styles.pad}>
            <View style={styles.headerTopRow}>
              <OfflinePill />
              <InstrumentButton
                testID="open-settings"
                label="Settings"
                compact
                icon={<Settings size={13} strokeWidth={1.6} color={tokens.text.secondary} />}
                onPress={() => router.push('/settings')}
              />
            </View>
            <Text style={[typography.displayHero, styles.title, { color: tokens.text.primary }]}>Logbook</Text>
            <Text
              testID="logbook-totals"
              style={[typography.specMono, styles.totals, { color: tokens.text.secondary }]}
              numberOfLines={1}
            >
              {totals}
            </Text>
          </View>
        }
        ListEmptyComponent={
          <View style={[styles.pad, styles.empty]}>
            <Text style={[typography.bodyEditorial, { color: tokens.text.secondary }]}>No ticks yet.</Text>
            <InstrumentButton label="Find a route" onPress={() => router.push('/routes')} />
          </View>
        }
        ListFooterComponent={
          <View>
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
                    style={{
                      width: `${total ? (done / total) * 100 : 0}%`,
                      height: 3,
                      backgroundColor: tokens.accent.sent,
                    }}
                  />
                </View>
              </Pressable>
            ))}

            <View style={styles.pad}>
              <Text style={label}>Backup</Text>
              <View style={styles.actions}>
                <InstrumentButton testID="export" label="Export" onPress={() => void onExport()} style={styles.action} />
                <InstrumentButton testID="import" label="Import" onPress={() => void onImport()} style={styles.action} />
              </View>
            </View>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  // Bottom padding is set inline: the list runs under the floating tab bar.
  content: { paddingTop: primitives.spacing.lg },
  pad: { paddingHorizontal: primitives.spacing.lg },
  headerTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: primitives.spacing.sm },
  cragsHeaderRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: primitives.spacing.sm },
  cragsNote: { fontSize: 10, lineHeight: 14 },
  title: { marginTop: primitives.spacing.lg, paddingTop: 4 },
  totals: { marginTop: primitives.spacing.sm, marginBottom: primitives.spacing.sm, letterSpacing: 0.4 },
  dateHeader: {
    paddingHorizontal: primitives.spacing.lg,
    paddingTop: primitives.spacing.lg,
    paddingBottom: primitives.spacing.sm,
  },
  actions: { flexDirection: 'row', gap: primitives.spacing.md },
  action: { flex: 1 },
  label: { marginTop: primitives.spacing.xl, marginBottom: primitives.spacing.sm },
  progressRow: {
    minHeight: 56,
    justifyContent: 'center',
    gap: primitives.spacing.sm,
    paddingHorizontal: primitives.spacing.lg,
    paddingVertical: primitives.spacing.md,
    borderBottomWidth: 1,
  },
  progressTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  progressTrack: { height: 3 },
  empty: { gap: primitives.spacing.lg, alignItems: 'flex-start', paddingTop: primitives.spacing.lg },
});
