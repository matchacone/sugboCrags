import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSQLiteContext } from 'expo-sqlite';
import { exportRecoveryBackup } from '../../lib/backup';
import { readRecoveryData } from '../../lib/recovery';
import { useTheme } from '../../theme/ThemeProvider';
import { primitives, typography } from '../../theme/tokens';
import { InstrumentButton, PrimaryButton } from '../ui/Primitives';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Shown only when the logbook upgrade fails. Reads nothing until Export is pressed. */
export function RecoveryScreen({ onRetry }: { onRetry: () => Promise<void> }) {
  const { tokens, gradeSystem } = useTheme();
  const insets = useSafeAreaInsets();
  const db = useSQLiteContext();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const run = async (task: () => Promise<string>) => {
    if (busy) return;
    setBusy(true);
    setMessage('');
    try {
      setMessage(await task());
    } finally {
      setBusy(false);
    }
  };

  const retry = () =>
    run(async () => {
      await onRetry();
      // Success replaces this screen, so anything shown here means it failed again.
      return 'The upgrade did not finish. Your records have not changed.';
    });

  const onExport = () =>
    run(async () => {
      try {
        const data = await readRecoveryData(db);
        const stored = Object.values(data.kind === 'journal' ? data.journal : data.records);
        if (stored.every((list) => list.length === 0)) return 'There is nothing to export.';
        const { counts, problem } = await exportRecoveryBackup(data, gradeSystem);
        const saved = counts.standaloneClimbs
          ? `, plus ${plural(counts.standaloneClimbs, 'saved climb', 'saved climbs')}`
          : '';
        const summary = `${plural(counts.ticks, 'tick', 'ticks')} and ${plural(counts.entries, 'log entry', 'log entries')}${saved}`;
        return problem
          ? `Backup ready to share: ${summary}. It may not import as it is: ${problem}`
          : `Backup ready to share: ${summary}.`;
      } catch {
        return 'Export failed. Your records are still on this phone.';
      }
    });

  return (
    <ScrollView
      testID="recovery"
      style={{ backgroundColor: tokens.bg.canvas }}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + primitives.spacing.xl, paddingBottom: insets.bottom + primitives.spacing.xl },
      ]}
    >
      <Text accessibilityRole="header" style={[typography.sectionHeader, { color: tokens.text.primary }]}>
        Logbook upgrade failed
      </Text>
      <Text style={[typography.bodyEditorial, { color: tokens.text.secondary }]}>
        Your records are still on this phone and were not changed. Export a backup to keep a copy, then try again. Do
        not uninstall the app before you have the backup.
      </Text>
      <PrimaryButton testID="recovery-export" label="Export backup" onPress={() => void onExport()} disabled={busy} />
      <InstrumentButton testID="recovery-retry" label="Retry" onPress={() => void retry()} />
      {message ? (
        <Text
          testID="recovery-message"
          accessibilityLiveRegion="polite"
          style={[typography.bodyEditorial, { color: tokens.text.primary }]}
        >
          {message}
        </Text>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, justifyContent: 'center', gap: primitives.spacing.lg, paddingHorizontal: primitives.spacing.lg },
});
