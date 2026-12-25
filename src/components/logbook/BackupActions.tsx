import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useAppState } from '../../state/AppState';
import { useTheme } from '../../theme/ThemeProvider';
import { primitives } from '../../theme/tokens';
import { InstrumentButton } from '../ui/Primitives';
import { exportBackup, pickBackup, type RecordCounts } from '../../lib/backup';
import { BackupFormatError } from '../../lib/backup-format';

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
function describeRecords({ ticks, entries, standaloneClimbs }: RecordCounts, gymSessions = 0): string {
  const kinds = [
    ticks ? plural(ticks, 'tick') : '',
    entries ? plural(entries, 'log entry', 'log entries') : '',
    standaloneClimbs ? plural(standaloneClimbs, 'climb without entries', 'climbs without entries') : '',
    gymSessions ? plural(gymSessions, 'gym session') : '',
  ].filter(Boolean);
  return kinds.length > 2 ? kinds.slice(0, -1).join(', ') + ', and ' + kinds.at(-1) : kinds.join(' and ');
}

export function BackupActions() {
  const { gradeSystem, showToast } = useTheme();
  const { readBackup, readFullBackup, importBackup, gymSessions } = useAppState();
  const [busy, setBusy] = useState(false);

  const onExport = async () => {
    if (busy) return;
    setBusy(true);
    try {
      // From the database, not the screen's lists, which may not have loaded.
      const { journal: records, gymSessions: dbGymSessions } = readFullBackup
        ? await readFullBackup()
        : { journal: await readBackup(), gymSessions };
      if (
        !records.climbs.length &&
        !records.sessions.length &&
        !records.logs.length &&
        !records.projectMarks.length &&
        !dbGymSessions.length
      ) {
        showToast({ message: 'Nothing to export yet.' });
        return;
      }
      const counts = dbGymSessions.length
        ? await exportBackup(records, gradeSystem, dbGymSessions)
        : await exportBackup(records, gradeSystem);
      showToast({ message: `Backup ready to share: ${describeRecords(counts, counts.gymSessions ?? 0)}.` });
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
        const incomingGyms = res.gymSessions ?? [];
        const { added, addedGymSessions = 0, skipped, renamed, kept } = incomingGyms.length
          ? await importBackup(res.journal, incomingGyms)
          : await importBackup(res.journal);
        const summary = describeRecords(added, addedGymSessions);
        const keptNote = kept ? `${plural(kept, 'changed session or climb', 'changed sessions or climbs')} kept as on this phone` : '';
        const notes = [
          skipped ? `${skipped} already here` : '',
          renamed ? `${plural(renamed, 'changed record')} added as a copy` : '',
          keptNote,
        ].filter(Boolean);
        const nothing = keptNote ? `Nothing added. ${keptNote}.` : 'Nothing new in that backup.';
        showToast({ message: summary ? [`${summary} added`, ...notes].join('. ') : nothing });
      }
    } catch {
      // Re-importing is safe whether or not anything was saved: records already here are skipped.
      showToast({ message: 'Import failed. You can safely try again.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.actions}>
      <InstrumentButton testID="export" label="Export" disabled={busy} onPress={() => void onExport()} style={styles.action} />
      <InstrumentButton testID="import" label="Import" disabled={busy} onPress={() => void onImport()} style={styles.action} />
    </View>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: primitives.spacing.md, paddingHorizontal: primitives.spacing.lg },
  action: { flex: 1 },
});
