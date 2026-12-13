import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import type { GradeSystem, TickEntry } from '../data/schema';
import { BackupFormatError, buildExport, parseBackup, todayIso } from './ticks';

/** Write a backup JSON to cache and open the native share sheet. */
export async function exportTicks(ticks: TickEntry[], gradeSystem: GradeSystem): Promise<void> {
  const file = new File(Paths.cache, `sugbocrags-ticks-${todayIso()}.json`);
  if (file.exists) file.delete();
  file.create();
  file.write(JSON.stringify(buildExport(ticks, gradeSystem), null, 2));
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Save SugboCrags backup', UTI: 'public.json' });
  }
}

export type PickResult =
  | { kind: 'canceled' }
  | { kind: 'ok'; ticks: TickEntry[] }
  | { kind: 'error'; message: string };

/** Let the user pick a backup file and return its validated ticks. */
export async function pickBackup(): Promise<PickResult> {
  const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', '*/*'], copyToCacheDirectory: true });
  if (res.canceled) return { kind: 'canceled' };
  const asset = res.assets[0];
  if (!asset) return { kind: 'canceled' };
  try {
    const text = await new File(asset.uri).text();
    return { kind: 'ok', ticks: parseBackup(text).ticks };
  } catch (e) {
    // Only our own reasons are shown; a native read error would mean nothing to the user.
    return { kind: 'error', message: e instanceof BackupFormatError ? e.message : 'Could not read that file.' };
  }
}
