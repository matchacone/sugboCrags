/**
 * Reads the logbook directly after a failed upgrade (SPEC §5.8), from whichever tables hold it.
 * Reads only: nothing here creates, changes or upgrades anything.
 */
import type { SQLiteDatabase } from 'expo-sqlite';
import type { BackupRecords, Journal } from '../data/schema';
import { queued } from './db-queue';
import { selectJournal } from './journal-db';
import { selectLogEntries } from './log-db';
import { selectTicks } from './tick-db';

export type RecoveryData = { kind: 'records'; records: BackupRecords } | { kind: 'journal'; journal: Journal };

export const readRecoveryData = (db: SQLiteDatabase): Promise<RecoveryData> =>
  queued(async () => {
    // From version 3 the journal is the logbook. The old tables are still there, but out of date.
    const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
    if ((row?.user_version ?? 0) >= 3) return { kind: 'journal', journal: await selectJournal(db) };

    const tables = await db.getAllAsync<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table'");
    const has = new Set(tables.map((t) => t.name));
    return {
      kind: 'records',
      records: {
        ticks: has.has('ticks') ? await selectTicks(db) : [],
        // A version 1 database has no log entries.
        entries: has.has('log_entries') ? await selectLogEntries(db) : [],
      },
    };
  });
