import type { SQLiteDatabase } from 'expo-sqlite';
import type { ClimbingDiscipline, LogEntry, LogEntryKind, LogResult, PhRegion } from '../data/schema';
import { queued } from './db-queue';
import { assertValidLogEntry, LogEntryError } from './log-entries';

/** SQL for the log_entries table. The table itself is created by migrateDbIfNeeded in tick-db.ts. */

interface LogEntryRow {
  id: string;
  kind: string;
  crag_id: string;
  crag_name: string;
  region: string;
  date_iso: string;
  route_name: string | null;
  grade_text: string | null;
  discipline: string | null;
  result: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

const fromRow = (r: LogEntryRow): LogEntry => ({
  id: r.id,
  kind: r.kind as LogEntryKind,
  cragId: r.crag_id,
  cragName: r.crag_name,
  region: r.region as PhRegion,
  dateIso: r.date_iso,
  routeName: r.route_name ?? undefined,
  gradeText: r.grade_text ?? undefined,
  discipline: (r.discipline as ClimbingDiscipline | null) ?? undefined,
  result: (r.result as LogResult | null) ?? undefined,
  notes: r.notes ?? undefined,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

/** Unqueued: only for use inside a transaction. Everything else calls getAllLogEntries. */
export async function selectLogEntries(db: SQLiteDatabase): Promise<LogEntry[]> {
  const rows = await db.getAllAsync<LogEntryRow>('SELECT * FROM log_entries ORDER BY date_iso DESC, created_at DESC');
  return rows.map(fromRow);
}

export const getAllLogEntries = (db: SQLiteDatabase): Promise<LogEntry[]> => queued(() => selectLogEntries(db));

export const getLogEntry = (db: SQLiteDatabase, id: string): Promise<LogEntry | null> =>
  queued(async () => {
    const row = await db.getFirstAsync<LogEntryRow>('SELECT * FROM log_entries WHERE id = ?', id);
    return row ? fromRow(row) : null;
  });

export const addLogEntry = (db: SQLiteDatabase, e: LogEntry): Promise<void> => queued(() => insertLogEntry(db, e));

/** Unqueued: only for use inside a transaction. Everything else calls addLogEntry. */
export async function insertLogEntry(db: SQLiteDatabase, e: LogEntry): Promise<void> {
  assertValidLogEntry(e);
  await db.runAsync(
    `INSERT INTO log_entries (id, kind, crag_id, crag_name, region, date_iso, route_name, grade_text, discipline, result, notes, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    e.id, e.kind, e.cragId, e.cragName, e.region, e.dateIso, e.routeName ?? null, e.gradeText ?? null,
    e.discipline ?? null, e.result ?? null, e.notes ?? null, e.createdAt, e.updatedAt,
  );
}

/**
 * Puts a deleted entry back exactly as it was. The check and the insert share one queue slot, so
 * nothing can take the ID in between. An identical entry already there is left alone; a different
 * one is never overwritten.
 */
export const restoreLogEntry = (db: SQLiteDatabase, e: LogEntry): Promise<void> =>
  queued(async () => {
    assertValidLogEntry(e);
    const row = await db.getFirstAsync<LogEntryRow>('SELECT * FROM log_entries WHERE id = ?', e.id);
    if (!row) return insertLogEntry(db, e);
    const there = fromRow(row);
    const same = (Object.keys(there) as (keyof LogEntry)[]).every((key) => there[key] === e[key]);
    if (!same) throw new LogEntryError('A different entry now has this ID.');
  });

/** Writes every editable column. id, kind and created_at never change. Throws if no row matched. */
export async function updateLogEntry(db: SQLiteDatabase, e: LogEntry): Promise<void> {
  assertValidLogEntry(e);
  const { changes } = await queued(() => db.runAsync(
    `UPDATE log_entries SET crag_id = ?, crag_name = ?, region = ?, date_iso = ?, route_name = ?, grade_text = ?,
       discipline = ?, result = ?, notes = ?, updated_at = ? WHERE id = ? AND kind = ?`,
    e.cragId, e.cragName, e.region, e.dateIso, e.routeName ?? null, e.gradeText ?? null,
    e.discipline ?? null, e.result ?? null, e.notes ?? null, e.updatedAt, e.id, e.kind,
  ));
  if (changes === 0) throw new LogEntryError('There is no log entry with that ID and kind to update.');
}

export const deleteLogEntry = (db: SQLiteDatabase, id: string): Promise<void> =>
  queued(async () => {
    await db.runAsync('DELETE FROM log_entries WHERE id = ?', id);
  });
