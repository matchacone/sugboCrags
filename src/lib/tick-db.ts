import type { SQLiteDatabase } from 'expo-sqlite';
import type { TickEntry, TickStyle } from '../data/schema';
import { queued, transaction } from './db-queue';

export const DB_NAME = 'sugbocrags.db';
const DATABASE_VERSION = 2;

/** Passed to <SQLiteProvider onInit>. Versioned with PRAGMA user_version so updates never drop user data. */
export async function migrateDbIfNeeded(db: SQLiteDatabase): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;
  if (version >= DATABASE_VERSION) return;
  if (version === 0) {
    await db.execAsync(`
      PRAGMA journal_mode = 'wal';
      CREATE TABLE IF NOT EXISTS ticks (
        id TEXT PRIMARY KEY NOT NULL,
        route_id TEXT NOT NULL,
        pitch_label TEXT,
        style TEXT NOT NULL,
        date_iso TEXT NOT NULL,
        stars INTEGER,
        perceived_grade_fr TEXT,
        beta_notes TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS ticks_route ON ticks(route_id);
      CREATE INDEX IF NOT EXISTS ticks_date ON ticks(date_iso);
      CREATE TABLE IF NOT EXISTS preferences (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
    `);
    version = 1;
  }
  // Table, index and version number commit together, so a failed upgrade leaves version 1 as it was.
  await db.withTransactionAsync(async () => {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS log_entries (
        id TEXT PRIMARY KEY NOT NULL,
        kind TEXT NOT NULL CHECK (kind IN ('visit', 'climb')),
        crag_id TEXT NOT NULL CHECK (trim(crag_id) <> ''),
        crag_name TEXT NOT NULL CHECK (trim(crag_name) <> ''),
        region TEXT NOT NULL CHECK (trim(region) <> ''),
        date_iso TEXT NOT NULL CHECK (date_iso GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
        route_name TEXT,
        grade_text TEXT,
        discipline TEXT,
        result TEXT,
        notes TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        CHECK (kind = 'climb' OR (route_name IS NULL AND grade_text IS NULL AND discipline IS NULL AND result IS NULL))
      );
      CREATE INDEX IF NOT EXISTS log_entries_date ON log_entries(date_iso);
      PRAGMA user_version = ${DATABASE_VERSION};
    `);
  });
}

interface TickRow {
  id: string;
  route_id: string;
  pitch_label: string | null;
  style: string;
  date_iso: string;
  stars: number | null;
  perceived_grade_fr: string | null;
  beta_notes: string | null;
  created_at: string;
  updated_at: string;
}

const fromRow = (r: TickRow): TickEntry => ({
  id: r.id,
  routeId: r.route_id,
  pitchLabel: r.pitch_label ?? undefined,
  style: r.style as TickStyle,
  dateIso: r.date_iso,
  stars: (r.stars ?? undefined) as TickEntry['stars'],
  perceivedGradeFr: r.perceived_grade_fr ?? undefined,
  betaNotes: r.beta_notes ?? undefined,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

/** Unqueued: only for use inside a transaction. Everything else calls getAllTicks. */
export async function selectTicks(db: SQLiteDatabase): Promise<TickEntry[]> {
  const rows = await db.getAllAsync<TickRow>('SELECT * FROM ticks ORDER BY date_iso DESC, created_at DESC');
  return rows.map(fromRow);
}

export const getAllTicks = (db: SQLiteDatabase): Promise<TickEntry[]> => queued(() => selectTicks(db));

/** Unqueued: only for use inside a transaction. Everything else calls addTick. */
export async function insertTick(db: SQLiteDatabase, t: TickEntry): Promise<void> {
  await db.runAsync(
    `INSERT INTO ticks (id, route_id, pitch_label, style, date_iso, stars, perceived_grade_fr, beta_notes, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    t.id,
    t.routeId,
    t.pitchLabel ?? null,
    t.style,
    t.dateIso,
    t.stars ?? null,
    t.perceivedGradeFr ?? null,
    t.betaNotes ?? null,
    t.createdAt,
    t.updatedAt,
  );
}

export const addTick = (db: SQLiteDatabase, t: TickEntry): Promise<void> => queued(() => insertTick(db, t));

export const addTicks = (db: SQLiteDatabase, ticks: TickEntry[]): Promise<void> =>
  transaction(db, async () => {
    for (const t of ticks) await insertTick(db, t);
  });

export const updateTick = (db: SQLiteDatabase, t: TickEntry): Promise<void> =>
  queued(async () => {
    await db.runAsync(
      `UPDATE ticks SET pitch_label = ?, style = ?, date_iso = ?, stars = ?, perceived_grade_fr = ?, beta_notes = ?, updated_at = ? WHERE id = ?`,
      t.pitchLabel ?? null,
      t.style,
      t.dateIso,
      t.stars ?? null,
      t.perceivedGradeFr ?? null,
      t.betaNotes ?? null,
      new Date().toISOString(),
      t.id,
    );
  });

export const deleteTick = (db: SQLiteDatabase, id: string): Promise<void> =>
  queued(async () => {
    await db.runAsync('DELETE FROM ticks WHERE id = ?', id);
  });

export const getPreference = (db: SQLiteDatabase, key: string): Promise<string | null> =>
  queued(async () => {
    const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM preferences WHERE key = ?', key);
    return row?.value ?? null;
  });

export const setPreference = (db: SQLiteDatabase, key: string, value: string): Promise<void> =>
  queued(async () => {
    await db.runAsync(
      'INSERT INTO preferences (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      key,
      value,
    );
  });

export const getTicksByRoute = (db: SQLiteDatabase, routeId: string): Promise<TickEntry[]> =>
  queued(async () => {
    const rows = await db.getAllAsync<TickRow>(
      'SELECT * FROM ticks WHERE route_id = ? ORDER BY date_iso DESC, created_at DESC',
      routeId,
    );
    return rows.map(fromRow);
  });
