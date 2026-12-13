import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import type { BackupRecords, GradeSystem } from '../data/schema';
import { BackupFormatError, buildExport, parseBackup } from './backup-format';
import { todayIso } from './ticks';

export interface RecordCounts {
  ticks: number;
  entries: number;
}

/**
 * Write a backup JSON to cache and open the native share sheet. Throws before any file is written
 * if a record could not be imported again.
 */
export async function exportBackup(records: BackupRecords, gradeSystem: GradeSystem): Promise<RecordCounts> {
  const payload = buildExport(records, gradeSystem);
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device.');
  const file = new File(Paths.cache, `sugbocrags-backup-${todayIso()}.json`);
  if (file.exists) file.delete();
  file.create();
  file.write(JSON.stringify(payload, null, 2));
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Save SugboCrags backup', UTI: 'public.json' });
  return { ticks: payload.ticks.length, entries: payload.entries.length };
}

export type PickResult =
  | { kind: 'canceled' }
  | { kind: 'ok'; records: BackupRecords }
  | { kind: 'error'; message: string };

/** Let the user pick a backup file and return its validated records. */
export async function pickBackup(): Promise<PickResult> {
  const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', '*/*'], copyToCacheDirectory: true });
  if (res.canceled) return { kind: 'canceled' };
  const asset = res.assets[0];
  if (!asset) return { kind: 'canceled' };
  try {
    const text = await new File(asset.uri).text();
    return { kind: 'ok', records: parseBackup(text) };
  } catch (e) {
    // Only our own reasons are shown; a native read error would mean nothing to the user.
    return { kind: 'error', message: e instanceof BackupFormatError ? e.message : 'Could not read that file.' };
  }
}
