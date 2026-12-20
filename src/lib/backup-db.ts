import type { SQLiteDatabase } from 'expo-sqlite';
import type { GymSession, Journal } from '../data/schema';
import { queued } from './db-queue';
import { selectGymSessions } from './gym-sessions-db';
import { countRecords, type RecordCounts } from './journal-adapter';
import { getJournal, mergeIntoJournal, mergeJournalUnqueued, selectJournal } from './journal-db';

/** The database side of backups: the whole journal and indoor gym sessions. */

export interface ImportResult {
  /** What was inserted. */
  added: RecordCounts;
  /** How many gym sessions were inserted. */
  addedGymSessions?: number;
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

/** Reads both the outdoor journal and indoor gym sessions together with no write in between. */
export function readFullBackup(db: SQLiteDatabase): Promise<{ journal: Journal; gymSessions: GymSession[] }> {
  return queued(async () => {
    const journal = await selectJournal(db);
    const gymSessions = await selectGymSessions(db);
    return { journal, gymSessions };
  });
}

/** Unqueued: only for use inside an active transaction. Existing device records win on ID match. */
async function mergeGymSessionsUnqueued(
  db: SQLiteDatabase,
  incoming: readonly GymSession[],
): Promise<{ added: number; skipped: number; kept: number; stored: GymSession[] }> {
  const existingRows = await db.getAllAsync<{ id: string }>('SELECT id FROM gym_sessions');
  const existingIds = new Set(existingRows.map((r) => r.id));
  let added = 0;
  let skipped = 0;
  for (const s of incoming) {
    if (existingIds.has(s.id)) {
      skipped += 1;
      continue;
    }
    await db.runAsync(
      `INSERT INTO gym_sessions (
        id, gym_id, gym_name, city, region, date_iso, duration_minutes, focus, disciplines_json, notes, visibility, created_at, updated_at, deleted_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
      s.id,
      s.gymId ?? null,
      s.gymName,
      s.city ?? null,
      s.region ?? null,
      s.dateIso,
      s.durationMinutes,
      s.focus,
      JSON.stringify(s.disciplines),
      s.notes ?? null,
      s.visibility,
      s.createdAt,
      s.updatedAt,
    );
    existingIds.add(s.id);
    added += 1;
  }
  const stored = await selectGymSessions(db);
  return { added, skipped, kept: 0, stored };
}

/** Inserts gym sessions not already on the device (existing device records win on ID match). */
export function mergeGymSessions(
  db: SQLiteDatabase,
  incoming: readonly GymSession[],
): Promise<{ added: number; skipped: number; kept: number; stored: GymSession[] }> {
  return queued(async () => {
    let result!: { added: number; skipped: number; kept: number; stored: GymSession[] };
    await db.withTransactionAsync(async () => {
      result = await mergeGymSessionsUnqueued(db, incoming);
    });
    return result;
  });
}

/**
 * Adds outdoor journal records and indoor gym sessions in a single transaction: all or nothing.
 * `incoming` and `incomingGymSessions` must already be validated (parseBackupV4).
 */
export function importFullBackup(
  db: SQLiteDatabase,
  incoming: Journal,
  incomingGymSessions: readonly GymSession[] = [],
): Promise<ImportResult & { stored: Journal; storedGymSessions?: GymSession[] }> {
  return queued(async () => {
    let result!: ImportResult & { stored: Journal; storedGymSessions?: GymSession[] };
    await db.withTransactionAsync(async () => {
      const { add, full, skipped, renamed, kept } = await mergeJournalUnqueued(db, incoming);
      const already = countRecords(skipped, full);
      const journalSkipped = already.ticks + already.entries + already.standaloneClimbs;
      const gymResult = incomingGymSessions.length
        ? await mergeGymSessionsUnqueued(db, incomingGymSessions)
        : undefined;
      result = {
        added: countRecords(add, full),
        ...(gymResult && (gymResult.added || gymResult.skipped) ? { addedGymSessions: gymResult.added } : {}),
        skipped: journalSkipped + (gymResult?.skipped ?? 0),
        renamed,
        kept,
        stored: full,
        ...(gymResult ? { storedGymSessions: gymResult.stored } : {}),
      };
    });
    return result;
  });
}

/**
 * Adds the records the device does not have, in one transaction: all of them or none.
 * `incoming` must already be validated (parseBackup). Existing records are never changed.
 * Also returns the journal records to put into memory.
 */
export async function importRecords(
  db: SQLiteDatabase,
  incoming: Journal,
): Promise<ImportResult & { stored: Journal }> {
  const { add, full, skipped, renamed, kept } = await mergeIntoJournal(db, incoming);
  const already = countRecords(skipped, full);
  return {
    added: countRecords(add, full),
    skipped: already.ticks + already.entries + already.standaloneClimbs,
    renamed,
    kept,
    stored: full,
  };
}
