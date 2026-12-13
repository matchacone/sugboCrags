/**
 * Frozen copies of the released database schemas. Do not edit them to match the app: they stand for
 * what is already on a phone.
 */
import type { SQLiteDatabase } from 'expo-sqlite';
import type { BackupRecords, LogEntry, TickEntry } from '../../src/data/schema';

const VERSION_1 = `
  CREATE TABLE ticks (id TEXT PRIMARY KEY NOT NULL, route_id TEXT NOT NULL, pitch_label TEXT, style TEXT NOT NULL,
    date_iso TEXT NOT NULL, stars INTEGER, perceived_grade_fr TEXT, beta_notes TEXT, created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL);
  CREATE INDEX ticks_route ON ticks(route_id);
  CREATE INDEX ticks_date ON ticks(date_iso);
  CREATE TABLE preferences (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
`;

const VERSION_2 = `
  CREATE TABLE log_entries (
    id TEXT PRIMARY KEY NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('visit', 'climb')),
    crag_id TEXT NOT NULL CHECK (trim(crag_id) <> ''),
    crag_name TEXT NOT NULL CHECK (trim(crag_name) <> ''),
    region TEXT NOT NULL CHECK (trim(region) <> ''),
    date_iso TEXT NOT NULL CHECK (date_iso GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
    route_name TEXT, grade_text TEXT, discipline TEXT, result TEXT, notes TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    CHECK (kind = 'climb' OR (route_name IS NULL AND grade_text IS NULL AND discipline IS NULL AND result IS NULL))
  );
  CREATE INDEX log_entries_date ON log_entries(date_iso);
`;

const insertTick = (db: SQLiteDatabase, t: TickEntry) =>
  db.runAsync(
    'INSERT INTO ticks VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    t.id, t.routeId, t.pitchLabel ?? null, t.style, t.dateIso, t.stars ?? null, t.perceivedGradeFr ?? null,
    t.betaNotes ?? null, t.createdAt, t.updatedAt,
  );

const insertEntry = (db: SQLiteDatabase, e: LogEntry) =>
  db.runAsync(
    'INSERT INTO log_entries VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    e.id, e.kind, e.cragId, e.cragName, e.region, e.dateIso, e.routeName ?? null, e.gradeText ?? null,
    e.discipline ?? null, e.result ?? null, e.notes ?? null, e.createdAt, e.updatedAt,
  );

/** A database as version 1 or 2 of the app left it, holding `records`. */
export async function oldDatabase(db: SQLiteDatabase, version: 1 | 2, records: BackupRecords): Promise<void> {
  await db.execAsync("PRAGMA journal_mode = 'wal'");
  await db.execAsync(VERSION_1);
  if (version === 2) await db.execAsync(VERSION_2);
  for (const tick of records.ticks) await insertTick(db, tick);
  if (version === 2) for (const entry of records.entries) await insertEntry(db, entry);
  await db.execAsync(`PRAGMA user_version = ${version}`);
}

/** Everything in the database: version, schema and rows. */
export async function dump(db: SQLiteDatabase): Promise<unknown> {
  const version = await db.getFirstAsync('PRAGMA user_version');
  const schema = await db.getAllAsync<{ type: string; name: string; sql: string }>(
    "SELECT type, name, sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' ORDER BY name",
  );
  const rows: Record<string, unknown[]> = {};
  for (const { type, name } of schema) {
    if (type === 'table') rows[name] = await db.getAllAsync(`SELECT * FROM ${name} ORDER BY 1`);
  }
  return { version, schema, rows };
}
