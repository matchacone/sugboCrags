import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import type { GradeSystem, GymSession, Journal } from '../data/schema';
import { BackupFormatError, buildBackupV4, buildExport, buildRecordsExport, parseBackupV4 } from './backup-format';
import { countRecords, type RecordCounts } from './journal-adapter';
import type { RecoveryData } from './recovery';
import { todayIso } from './ticks';

export type { RecordCounts };

/** Writes a backup JSON to cache and opens the native share sheet. */
async function share(payload: object): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device.');
  const file = new File(Paths.cache, `sugbocrags-backup-${todayIso()}.json`);
  if (file.exists) file.delete();
  file.create();
  file.write(JSON.stringify(payload, null, 2));
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Save SugboCrags backup', UTI: 'public.json' });
}

/** Throws before any file is written if a record could not be imported again. */
export async function exportBackup(
  journal: Journal,
  gradeSystem: GradeSystem,
  gymSessions: GymSession[] = [],
): Promise<RecordCounts & { gymSessions: number }> {
  const payload = buildBackupV4(journal, gymSessions, gradeSystem);
  await share(payload);
  return { ...countRecords(payload), gymSessions: payload.gymSessions.length };
}

/**
 * A backup after a failed upgrade: version 3 from the journal, or version 2 from the old tables.
 * A record that would not import again is still written, and `problem` says why, so nothing is
 * left behind.
 */
export async function exportRecoveryBackup(
  data: RecoveryData,
  gradeSystem: GradeSystem,
): Promise<{ counts: RecordCounts; problem?: string }> {
  const journal = data.kind === 'journal';
  let problem: string | undefined;
  let payload: object;
  try {
    payload = journal ? buildExport(data.journal, gradeSystem) : buildRecordsExport(data.records, gradeSystem);
  } catch (e) {
    if (!(e instanceof BackupFormatError)) throw e;
    problem = e.message.replace(/^Not exported: /, '');
    payload = {
      schemaVersion: journal ? 3 : 2, app: 'SugboCrags', exportedAt: new Date().toISOString(),
      preferredGradeSystem: gradeSystem, ...(journal ? data.journal : data.records),
    };
  }
  await share(payload);
  const counts = journal
    ? countRecords(data.journal)
    : { ticks: data.records.ticks.length, entries: data.records.entries.length, standaloneClimbs: 0 };
  return { counts, problem };
}

export type PickResult =
  | { kind: 'canceled' }
  | { kind: 'ok'; journal: Journal; gymSessions: GymSession[] }
  | { kind: 'error'; message: string };

const MAX_BACKUP_BYTES = 25 * 1024 * 1024;

/** Let the user pick a backup file and return its validated records. */
export async function pickBackup(): Promise<PickResult> {
  const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', '*/*'], copyToCacheDirectory: true });
  if (res.canceled) return { kind: 'canceled' };
  const asset = res.assets[0];
  if (!asset) return { kind: 'canceled' };
  if (asset.size != null && asset.size > MAX_BACKUP_BYTES) {
    return { kind: 'error', message: 'That file is too large to be a SugboCrags backup.' };
  }
  try {
    const text = await new File(asset.uri).text();
    const { journal, gymSessions } = parseBackupV4(text);
    return { kind: 'ok', journal, gymSessions };
  } catch (e) {
    // Only our own reasons are shown; a native read error would mean nothing to the user.
    return { kind: 'error', message: e instanceof BackupFormatError ? e.message : 'Could not read that file.' };
  }
}
