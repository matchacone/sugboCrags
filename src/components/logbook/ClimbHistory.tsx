import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { deleteClimb, markProject } from '../../lib/journal-edit';
import { formatTries, triesBeforeSend } from '../../lib/journal-stats';
import { todayIso } from '../../lib/ticks';
import { useAppState } from '../../state/AppState';
import { useTheme } from '../../theme/ThemeProvider';
import { primitives, typography } from '../../theme/tokens';
import { InstrumentButton, PrimaryButton } from '../ui/Primitives';
import { SHEET_HEADER_HEIGHT, SheetHeader } from '../ui/SheetHeader';
import { DISCIPLINE_LABEL, summarizeClimbs } from './journalView';
import { LineRow, MarkRow } from './LogRows';
import { LoadError } from './LoadError';
import { messageFor, useDelete } from './sheetHooks';

/** Every attempt, send and project mark of one climb, oldest first (SPEC §5.8). */
export function ClimbHistory({ climbKey, onClose }: { climbKey: string; onClose: () => void }) {
  const { tokens, showToast } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { ready, loadError, journal, edit } = useAppState();
  const remove = useDelete();
  const climb = ready ? summarizeClimbs(journal).get(climbKey) : undefined;

  if (!climb) {
    return (
      <View style={styles.sheet}>
        <SheetHeader label="Climb history" onClose={onClose} />
        <View style={styles.missing}>
          {loadError ? (
            <LoadError message={loadError} />
          ) : (
            <Text style={[typography.bodyEditorial, { color: tokens.text.secondary }]}>
              {ready ? 'Nothing is recorded for this climb.' : 'Loading your log…'}
            </Text>
          )}
        </View>
      </View>
    );
  }

  const before = triesBeforeSend(journal, climb.key);
  const facts = [
    climb.custom ? 'CUSTOM' : 'GUIDEBOOK',
    climb.discipline ? DISCIPLINE_LABEL[climb.discipline].toUpperCase() : '',
    climb.cragName?.toUpperCase() ?? '',
  ]
    .filter(Boolean)
    .join(' · ');
  const totals = [
    `${climb.sendCount} ${climb.sendCount === 1 ? 'SEND' : 'SENDS'}`,
    climb.lines.length ? `TRIES ${formatTries(climb.tries).toUpperCase()}` : '',
    before === undefined ? '' : `BEFORE FIRST SEND ${before === null ? 'NOT RECORDED' : before}`,
  ]
    .filter(Boolean)
    .join(' · ');
  const empty = !climb.lines.length && !climb.marks.length;

  const openLine = (id: string) => router.push({ pathname: '/entry/[entryId]', params: { entryId: id } });
  const mark = async () => {
    try {
      await edit(markProject({ kind: 'climb', climbId: climb.climbId }, todayIso()));
    } catch (e) {
      showToast({ message: messageFor(e, 'Could not save. Try again.') });
    }
  };

  return (
    <View style={styles.sheet}>
      <SheetHeader label="Climb history" onClose={onClose} />
      <ScrollView
        nestedScrollEnabled
        contentContainerStyle={styles.content}
        scrollIndicatorInsets={{ top: SHEET_HEADER_HEIGHT }}
      >
        <View style={styles.pad}>
          <Text style={[typography.sectionHeader, styles.name, { color: tokens.text.primary }]}>{climb.name}</Text>
          {/* The grade keeps its case: 6a is not 6A. */}
          <Text testID="history-facts" style={[typography.specMono, { color: tokens.text.secondary }]}>
            {[climb.gradeText, facts].filter(Boolean).join(' · ')}
          </Text>
          <Text testID="history-totals" style={[typography.specMono, { color: tokens.text.secondary }]}>
            {totals}
          </Text>
        </View>

        <View style={styles.list}>
          {climb.lines.map((line) => (
            <LineRow key={line.id} line={line} onPress={() => openLine(line.id)} deletable />
          ))}
          {climb.marks.map((m) => (
            <MarkRow key={m.id} mark={m} deletable />
          ))}
        </View>

        <View style={[styles.pad, styles.actions]}>
          {climb.marks.length ? null : (
            <InstrumentButton testID="history-mark" label="Mark as a project" onPress={() => void mark()} />
          )}
          {empty ? (
            <>
              <Text style={[typography.bodyEditorial, { color: tokens.text.secondary }]}>
                Nothing is recorded for this climb.
              </Text>
              <InstrumentButton
                testID="history-remove-climb"
                label="Remove this climb"
                onPress={() => {
                  void remove(deleteClimb(climb.climbId), 'Climb removed').then((done) => done && onClose());
                }}
              />
            </>
          ) : null}
        </View>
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
        <PrimaryButton
          testID="history-log"
          label="Log another"
          onPress={() => router.push({ pathname: '/entry/new', params: { climbId: climb.climbId } })}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1 },
  missing: { padding: primitives.spacing.xl, paddingTop: SHEET_HEADER_HEIGHT + primitives.spacing.xl },
  content: { paddingTop: SHEET_HEADER_HEIGHT + primitives.spacing.xs, paddingBottom: primitives.spacing.xl },
  pad: { paddingHorizontal: primitives.spacing.lg, gap: primitives.spacing.sm },
  name: { paddingTop: 2 },
  list: { marginTop: primitives.spacing.lg },
  actions: { marginTop: primitives.spacing.xl },
  footer: { paddingHorizontal: primitives.spacing.lg, paddingTop: primitives.spacing.md, borderTopWidth: 1 },
});
