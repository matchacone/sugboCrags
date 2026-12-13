import type { SQLiteDatabase } from 'expo-sqlite';
import type { Journal } from '../data/schema';
import { countRecords, type RecordCounts } from './journal-adapter';
import { getJournal, mergeIntoJournal } from './journal-db';
import { upsert, emptyJournal } from './journal-merge';

/** The database side of backups: the whole journal. */

export interface ImportResult {
  /** What was inserted. */
  added: RecordCounts;
  /** How many records were left out because the device already has them. */
  skipped: number;
  /** How many were added under a new ID because theirs belongs to a different record. */
  renamed: number;
  /** Sessions and climbs left as they are here although the backup has another version. */
  kept: number;
}

/**
 * The whole journal, for Export, read with no write in between. Rejects if any table cannot be
 * read, so a backup is never partial.
 */
export const readRecords = (db: SQLiteDatabase): Promise<Journal> => getJournal(db);

/**
 * Adds the records the device does not have, in one transaction: all of them or none.
 * `incoming` must already be validated (parseBackup). Existing records are never changed.
 * Also returns the journal records to put into memory.
 */
export async function importRecords(
  db: SQLiteDatabase,
  incoming: Journal,
): Promise<ImportResult & { stored: Journal }> {
  const { add, now, skipped, renamed, kept } = await mergeIntoJournal(db, incoming);
  const climbs = upsert(emptyJournal(), now).climbs;
  const already = countRecords(skipped, climbs);
  return {
    added: countRecords(add, climbs),
    skipped: already.ticks + already.entries,
    renamed,
    kept,
    stored: now,
  };
}
