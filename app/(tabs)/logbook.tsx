import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View, type ListRenderItem } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ALL_ROUTES, CRAGS, getRoute } from '../../src/data';
import type { TickEntry } from '../../src/data/schema';
import { exportTicks, pickBackup } from '../../src/lib/backup';
import { formatGrade } from '../../src/lib/grades';
import { computeGradePyramid, computeProgress } from '../../src/lib/ticks';
import { useAppState } from '../../src/state/AppState';
import { useTheme } from '../../src/theme/ThemeProvider';
import { primitives, typography } from '../../src/theme/tokens';
import { InstrumentButton, OfflinePill, SpecStrip } from '../../src/components/ui/Primitives';
import { GradePyramid } from '../../src/components/ticks/GradePyramid';
import { TickRow } from '../../src/components/ticks/TickRow';
import { useDeleteTick } from '../../src/components/ticks/useDeleteTick';

const ROUTES_BY_ID = new Map(ALL_ROUTES.map((r) => [r.id, r]));
const CRAG_NAMES = new Map(CRAGS.map((c) => [c.id, c.name]));
const keyExtractor = (t: TickEntry) => t.id;
const plural = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;

export default function LogbookScreen() {
  const { tokens, gradeSystem, showToast } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { ticks, sent, projects, importTicks } = useAppState();
  const deleteTick = useDeleteTick();
  const [busy, setBusy] = useState(false);

  const pyramid = useMemo(() => computeGradePyramid(ticks, ROUTES_BY_ID), [ticks]);
  const progress = useMemo(
    () => CRAGS.map((c) => ({ crag: c, ...computeProgress(c.sectors.flatMap((s) => s.routes), sent) })),
    [sent],
  );
  const hardest = pyramid[0];

  const onExport = async () => {
    if (busy) return;
    if (!ticks.length) {
      showToast({ message: 'Nothing to export yet.' });
      return;
    }
    setBusy(true);
    try {
      await exportTicks(ticks, gradeSystem);
    } catch {
      showToast({ message: 'Export failed.' });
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
        const added = await importTicks(res.ticks);
        showToast({ message: added ? `${plural(added, 'tick')} added` : 'Nothing new in that backup.' });
      }
    } catch {
      showToast({ message: 'Import failed.' });
    } finally {
      setBusy(false);
    }
  };

  const openRoute = useCallback(
    (routeId: string) => router.push({ pathname: '/route/[routeId]', params: { routeId } }),
    [router],
  );

  const renderItem = useCallback<ListRenderItem<TickEntry>>(
    ({ item }) => {
      const route = getRoute(item.routeId);
      return (
        <TickRow
          tick={item}
          route={route}
          place={route ? CRAG_NAMES.get(route.cragId) : undefined}
          onPress={route ? () => openRoute(route.id) : undefined}
          onDelete={deleteTick}
        />
      );
    },
    [openRoute, deleteTick],
  );

  const label = [typography.microLabel, styles.label, { color: tokens.text.muted }];

  return (
    <View style={[styles.screen, { backgroundColor: tokens.bg.canvas, paddingTop: insets.top }]}>
      <FlatList
        data={ticks}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View>
            <View style={styles.pad}>
              <OfflinePill />
              <Text style={[typography.displayHero, styles.title, { color: tokens.text.primary }]}>Logbook</Text>
              <SpecStrip
                style={styles.totals}
                items={[
                  plural(sent.size, 'send'),
                  plural(projects.size, 'project'),
                  hardest ? `Hardest ${formatGrade(hardest.gradeFr, gradeSystem)}` : '',
                ]}
              />
              <View style={styles.actions}>
                <InstrumentButton testID="export" label="Export" onPress={() => void onExport()} style={styles.action} />
                <InstrumentButton testID="import" label="Import" onPress={() => void onImport()} style={styles.action} />
              </View>
            </View>

            {pyramid.length ? (
              <View style={styles.pad}>
                <Text style={label}>Pyramid</Text>
                <GradePyramid rows={pyramid} />
              </View>
            ) : null}

            <Text style={[label, styles.pad]}>Crags</Text>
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

            <Text style={[label, styles.pad]}>Ticks</Text>
          </View>
        }
        ListEmptyComponent={
          <View style={[styles.pad, styles.empty]}>
            <Text style={[typography.bodyEditorial, { color: tokens.text.secondary }]}>No ticks yet.</Text>
            <InstrumentButton label="Find a route" onPress={() => router.push('/routes')} />
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingTop: primitives.spacing.lg, paddingBottom: primitives.spacing.xxl },
  pad: { paddingHorizontal: primitives.spacing.lg },
  title: { marginTop: primitives.spacing.lg, paddingTop: 4 },
  totals: { marginTop: primitives.spacing.sm },
  actions: { flexDirection: 'row', gap: primitives.spacing.md, marginTop: primitives.spacing.lg },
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
  empty: { gap: primitives.spacing.lg, alignItems: 'flex-start' },
});
