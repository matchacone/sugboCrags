import React, { useEffect, useRef } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Check } from 'lucide-react-native';
import { getCrag, getRoute, getSector } from '../../data';
import type { DataSourceTag, Route } from '../../data/schema';
import { markProject, undoAdd, unmarkProject, restore } from '../../lib/journal-edit';
import { todayIso } from '../../lib/ticks';
import { useAppState } from '../../state/AppState';
import { useTheme } from '../../theme/ThemeProvider';
import { primitives, typography } from '../../theme/tokens';
import { InstrumentButton, PrimaryButton } from '../ui/Primitives';
import { SHEET_HEADER_HEIGHT, SheetHeader } from '../ui/SheetHeader';
import { GradeBadge } from '../routes/GradeBadge';
import { StarRow } from './Stars';
import { LineRow, MarkRow } from '../logbook/LogRows';
import { summarizeClimbs } from '../logbook/journalView';
import { messageFor } from '../logbook/sheetHooks';
import { UNDO_MS } from './undo';

const SOURCE_LABEL: Record<DataSourceTag, string> = {
  'crcc-2026': 'CRCC Mini Guidebook 2026',
  'danao-routes-sheet': 'Danao routes sheet',
  'danao-climbing': 'Danao Climbing',
  'public-curated': 'Public sources',
  'thecrag-api': 'theCrag',
};

/** Guidebook bolt notation with its unit: "13+anchor" -> "13 bolts + anchor"; "12" -> "12 bolts"; "12 bolts" and "Project" stay as written. */
export function drawsLabel(display: string | undefined): string {
  if (!display || display === '-') return '';
  const trimmed = display.trim();
  const anchorMatch = /^(\d+)\+anchor$/i.exec(trimmed);
  if (anchorMatch) {
    const count = Number(anchorMatch[1]);
    return `${anchorMatch[1]} ${count === 1 ? 'bolt' : 'bolts'} + anchor`;
  }
  if (/^\d+$/.test(trimmed)) {
    const count = Number(trimmed);
    return `${trimmed} ${count === 1 ? 'bolt' : 'bolts'}`;
  }
  return display;
}

function sheetSpecs(r: Route): string[] {
  return [
    r.lengthDisplay ?? '',
    r.isMultiPitch ? `${r.pitchCount} pitches` : drawsLabel(r.quickdrawsDisplay),
    r.status === 'open-project' ? 'Open project' : r.status === 'unconfirmed-grade' ? 'Grade unconfirmed' : '',
  ].filter(Boolean);
}

export function RouteSheet({
  routeId,
  onLog,
  onClose,
  onOpenHistory,
  onOpenLine,
}: {
  routeId: string;
  onLog: () => void;
  onClose: () => void;
  onOpenHistory: () => void;
  onOpenLine: (logId: string) => void;
}) {
  const { tokens, showToast, dismissToast } = useTheme();
  const insets = useSafeAreaInsets();
  const { ready, journal, sent, projects, edit } = useAppState();
  const toggling = useRef(false);
  const route = getRoute(routeId);

  useEffect(() => {
    dismissToast();
  }, [routeId, dismissToast]);

  if (!route) {
    return (
      <View style={styles.sheet}>
        <SheetHeader label="Route" onClose={onClose} />
        <View style={styles.missing}>
          <Text style={[typography.bodyEditorial, { color: tokens.text.secondary }]}>Route not found.</Text>
        </View>
      </View>
    );
  }

  const crag = getCrag(route.cragId);
  const sector = getSector(route.sectorId);
  const history = summarizeClimbs(journal).get(`route:${route.id}`);
  const isProject = projects.has(route.id);
  const isSent = sent.has(route.id);

  const toggleProject = async () => {
    if (!ready || toggling.current) return;
    toggling.current = true;
    void Haptics.selectionAsync().catch(() => {});
    try {
      const wasProject = isProject;
      const change = await edit(
        wasProject ? unmarkProject(`route:${route.id}`) : markProject({ kind: 'route', routeId: route.id }, todayIso()),
      );
      showToast(
        {
          message: wasProject ? 'Project removed' : 'Project added',
          onUndo: async () => {
            try {
              await edit(wasProject ? restore(change) : undoAdd(change));
            } catch (e) {
              showToast({ message: messageFor(e, 'Could not undo.') });
            }
          },
        },
        UNDO_MS,
      );
    } catch (e) {
      showToast({ message: messageFor(e, 'Could not save. Try again.') });
    } finally {
      toggling.current = false;
    }
  };

  const facts: [string, string | undefined][] = [
    ['First ascent', route.firstAscent],
    ['Equipper', route.equipper],
    ['Also known as', route.alternateNames?.join(', ')],
    ['Sources', route.sources.map((s) => SOURCE_LABEL[s] ?? s).join(', ')],
  ];

  return (
    <View style={styles.sheet}>
      <SheetHeader
        label={[crag?.name, sector?.name, `No. ${route.topoNumber}`].filter(Boolean).join(' · ')}
        onClose={onClose}
      />
      <ScrollView
        nestedScrollEnabled
        contentContainerStyle={styles.content}
        scrollIndicatorInsets={{ top: SHEET_HEADER_HEIGHT }}
      >
        <View style={styles.pad}>
          <Text style={[typography.sectionHeader, styles.name, { color: tokens.text.primary }]}>{route.name}</Text>
          <View style={styles.gradeRow}>
            <GradeBadge gradeFr={route.gradeFr} large />
            <Text style={[typography.specMono, styles.specs, { color: tokens.text.secondary }]}>
              {sheetSpecs(route).join(' · ').toUpperCase()}
            </Text>
          </View>
          {route.stars ? (
            <View style={styles.stars}>
              <StarRow value={route.stars} />
            </View>
          ) : null}
        </View>

        {route.ropeWarning ? (
          <View
            testID="rope-warning"
            style={[styles.warning, { backgroundColor: tokens.bg.surfaceRaised, borderLeftColor: tokens.accent.alert }]}
          >
            <Text style={[typography.microLabel, { color: tokens.accent.alert }]}>Rope</Text>
            <Text style={[typography.bodyEditorial, { color: tokens.text.primary }]}>{route.ropeWarning}</Text>
          </View>
        ) : null}

        {route.pitches?.length ? (
          <View style={styles.section}>
            <Text style={[typography.microLabel, styles.pad, { color: tokens.text.secondary }]}>Pitches</Text>
            {route.pitches.map((p) => (
              <View key={p.pitchLabel} style={[styles.pitchRow, { borderBottomColor: tokens.border.hairline }]}>
                <Text style={[typography.gradeMono, styles.pitchLabel, { color: tokens.accent.multipitch }]}>
                  {p.pitchLabel}
                </Text>
                <GradeBadge gradeFr={p.gradeFr} />
                <View style={styles.pitchBody}>
                  {p.pitchName ? (
                    <Text style={[typography.routeTitle, { color: tokens.text.primary }]} numberOfLines={1}>
                      {p.pitchName}
                    </Text>
                  ) : null}
                  <Text style={[typography.specMono, { color: tokens.text.secondary }]} numberOfLines={1}>
                    {drawsLabel(p.quickdrawsDisplay).toUpperCase()}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        ) : null}

        {route.description || route.notes ? (
          <View style={[styles.section, styles.pad, styles.prose]}>
            {route.description ? (
              <Text style={[typography.bodyEditorial, { color: tokens.text.primary }]}>{route.description}</Text>
            ) : null}
            {route.notes ? (
              <Text style={[typography.bodyEditorial, { color: tokens.text.secondary }]}>{route.notes}</Text>
            ) : null}
          </View>
        ) : null}

        <View style={styles.section}>
          {facts.map(([label, value]) =>
            value ? (
              <View key={label} style={[styles.fact, { borderBottomColor: tokens.border.hairline }]}>
                <Text style={[typography.microLabel, styles.factLabel, { color: tokens.text.secondary }]}>{label}</Text>
                <Text style={[typography.bodyEditorial, styles.factValue, { color: tokens.text.primary }]}>{value}</Text>
              </View>
            ) : null,
          )}
        </View>

        {history && (history.lines.length || history.marks.length) ? (
          <View style={styles.section}>
            <Text style={[typography.microLabel, styles.pad, { color: tokens.text.secondary }]}>Your history</Text>
            <View>
              {history.lines.map((line) => (
                <LineRow key={line.id} line={line} onPress={() => onOpenLine(line.id)} />
              ))}
              {history.marks.map((mark) => (
                <MarkRow key={mark.id} mark={mark} onPress={onOpenHistory} />
              ))}
            </View>
            <View style={styles.pad}>
              <InstrumentButton testID="open-history" label="Open climb history" onPress={onOpenHistory} />
            </View>
          </View>
        ) : null}
      </ScrollView>

      <View
        style={[
          styles.footer,
          {
            borderTopColor: tokens.border.hairline,
            backgroundColor: tokens.bg.surface,
            paddingBottom: Math.max(insets.bottom, primitives.spacing.md),
          },
        ]}
      >
        {isSent ? null : (
          <InstrumentButton
            testID="project-toggle"
            label="Project"
            active={isProject}
            icon={isProject ? <Check size={14} strokeWidth={2} color={tokens.accent.season} /> : undefined}
            onPress={() => void toggleProject()}
            style={styles.projectButton}
          />
        )}
        <PrimaryButton testID="log-ascent" label="Log ascent" onPress={onLog} style={styles.logButton} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1 },
  missing: { padding: primitives.spacing.xl, paddingTop: SHEET_HEADER_HEIGHT + primitives.spacing.xl },
  // The glass header floats over the top of the scroll area.
  content: { paddingTop: SHEET_HEADER_HEIGHT + primitives.spacing.xs, paddingBottom: primitives.spacing.xl },
  pad: { paddingHorizontal: primitives.spacing.lg },
  name: { paddingTop: 2 },
  gradeRow: { flexDirection: 'row', alignItems: 'center', gap: primitives.spacing.md, marginTop: primitives.spacing.md },
  specs: { flex: 1 },
  stars: { marginTop: primitives.spacing.md },
  warning: {
    marginTop: primitives.spacing.lg,
    marginHorizontal: primitives.spacing.lg,
    borderLeftWidth: 2,
    padding: primitives.spacing.md,
    gap: 4,
  },
  section: { marginTop: primitives.spacing.xl, gap: primitives.spacing.sm },
  prose: { gap: primitives.spacing.md },
  pitchRow: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.md,
    paddingHorizontal: primitives.spacing.lg,
    borderBottomWidth: 1,
  },
  pitchLabel: { width: 40 },
  pitchBody: { flex: 1, gap: 2 },
  fact: {
    flexDirection: 'row',
    gap: primitives.spacing.md,
    paddingHorizontal: primitives.spacing.lg,
    paddingVertical: primitives.spacing.md,
    borderBottomWidth: 1,
  },
  factLabel: { width: 96, paddingTop: 4 },
  factValue: { flex: 1 },
  footer: {
    flexDirection: 'row',
    gap: primitives.spacing.md,
    paddingHorizontal: primitives.spacing.lg,
    paddingTop: primitives.spacing.md,
    borderTopWidth: 1,
  },
  projectButton: { height: 52, paddingHorizontal: primitives.spacing.lg },
  logButton: { flex: 1 },
});
