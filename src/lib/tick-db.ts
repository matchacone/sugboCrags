import type { SQLiteDatabase } from 'expo-sqlite';
import type { TickEntry, TickStyle } from '../data/schema';
import { queued } from './db-queue';
import { toJournal } from './journal-convert';
import { insertJournal, JOURNAL_SCHEMA } from './journal-db';
import { selectLogEntries } from './log-db';

/**
 * Database setup and upgrades, preferences, and reads of the version 2 tick table. Ticks now live in
 * the journal (journal-db.ts); the old tables are kept for one release.
 */

export const DB_NAME = 'sugbocrags.db';
export const DATABASE_VERSION = 3;

const VERSION_1 = `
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
`;

const VERSION_2 = `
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
`;

/** Copies every tick and log entry into the new tables, then checks that none is missing. */
async function copyToJournal(db: SQLiteDatabase): Promise<void> {
  const records = { ticks: await selectTicks(db), entries: await selectLogEntries(db) };
  await db.execAsync(JOURNAL_SCHEMA);
  await insertJournal(db, toJournal(records));

  const count = async (table: string) =>
    (await db.getFirstAsync<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table}`))!.n;
  const visits = records.entries.filter((e) => e.kind === 'visit').length;
  const lines = records.ticks.length + records.entries.length - visits;
  if ((await count('sessions')) !== visits || (await count('climb_logs')) + (await count('project_marks')) !== lines) {
    throw new Error('Not every record was copied.');
  }
}

/**
 * Creates or upgrades the database. All pending steps and the version number commit together, so a
 * failure leaves the database as it was, whatever version it started from. A newer database is left
 * alone.
 */
export async function migrateDbIfNeeded(db: SQLiteDatabase): Promise<void> {
  // Per connection, and not possible inside a transaction.
  await db.execAsync('PRAGMA foreign_keys = ON');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const version = row?.user_version ?? 0;
  if (version >= DATABASE_VERSION) return;
  if (version === 0) await db.execAsync("PRAGMA journal_mode = 'wal'");
  await db.withTransactionAsync(async () => {
    if (version < 1) await db.execAsync(VERSION_1);
    if (version < 2) await db.execAsync(VERSION_2);
    await copyToJournal(db);
    await db.execAsync(`PRAGMA user_version = ${DATABASE_VERSION}`);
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
