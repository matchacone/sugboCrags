import type { SQLiteDatabase } from 'expo-sqlite';
import type { BackupRecords } from '../data/schema';
import { queued, transaction } from './db-queue';
import { insertLogEntry, selectLogEntries } from './log-db';
import { insertTick, selectTicks } from './tick-db';

/** The database side of backups: both tables together. */

export interface ImportResult {
  /** The records that were inserted. */
  added: BackupRecords;
  /** How many were left out because the device already has that ID. */
  skipped: { ticks: number; entries: number };
}

async function selectRecords(db: SQLiteDatabase): Promise<BackupRecords> {
  const ticks = await selectTicks(db);
  const entries = await selectLogEntries(db);
  return { ticks, entries };
}

/**
 * Both tables, for Export, with no write in between. Rejects if either cannot be read, so a backup
 * is never partial.
 */
export const readRecords = (db: SQLiteDatabase): Promise<BackupRecords> => queued(() => selectRecords(db));

const missingFrom = <T extends { id: string }>(existing: T[], incoming: T[]): T[] => {
  const have = new Set(existing.map((record) => record.id));
  return incoming.filter((record) => !have.has(record.id));
};

/**
 * Adds the records the device does not have, in one transaction: all of them or none.
 * `records` must already be validated (parseBackup). Existing records are never changed.
 */
export async function importRecords(db: SQLiteDatabase, records: BackupRecords): Promise<ImportResult> {
  let added: BackupRecords = { ticks: [], entries: [] };
  await transaction(db, async () => {
    const existing = await selectRecords(db);
    added = {
      ticks: missingFrom(existing.ticks, records.ticks),
      entries: missingFrom(existing.entries, records.entries),
    };
    for (const tick of added.ticks) await insertTick(db, tick);
    for (const entry of added.entries) await insertLogEntry(db, entry);
  });
  return {
    added,
    skipped: {
      ticks: records.ticks.length - added.ticks.length,
      entries: records.entries.length - added.entries.length,
    },
  };
}
