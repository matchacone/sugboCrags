/**
 * Reads the version 2 tables directly, for when the upgrade to version 3 has failed (SPEC §5.8).
 * Reads only: nothing here creates, changes or upgrades anything.
 */
import type { SQLiteDatabase } from 'expo-sqlite';
import type { BackupRecords } from '../data/schema';
import { queued } from './db-queue';
import { selectLogEntries } from './log-db';
import { selectTicks } from './tick-db';

export const readLegacyRecords = (db: SQLiteDatabase): Promise<BackupRecords> =>
  queued(async () => {
    const tables = await db.getAllAsync<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table'");
    const has = new Set(tables.map((t) => t.name));
    return {
      ticks: has.has('ticks') ? await selectTicks(db) : [],
      // A version 1 database has no log entries.
      entries: has.has('log_entries') ? await selectLogEntries(db) : [],
    };
  });
