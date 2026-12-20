/**
 * SQL for the version 3 journal (SPEC §5.8). The tables are created by migrateDbIfNeeded in
 * tick-db.ts. Every write is one transaction in one queue slot.
 */
import type { SQLiteDatabase } from 'expo-sqlite';
import type { Journal } from '../data/schema';
import { queued } from './db-queue';
import type { Change, Command } from './journal-edit';
import { JOURNAL_FIELDS } from './journal-format';
import { emptyJournal, mergeJournals, upsert, without, type Merge } from './journal-merge';

const TABLES = {
  sessions: 'sessions',
  climbs: 'climbs',
  logs: 'climb_logs',
  projectMarks: 'project_marks',
} as const;

/** Structure only: value formats are checked in code, so one odd old row cannot block the upgrade. */
export const JOURNAL_SCHEMA = `
  CREATE TABLE sessions (
    id TEXT PRIMARY KEY NOT NULL,
    crag_id TEXT NOT NULL,
    crag_name TEXT NOT NULL,
    region TEXT NOT NULL,
    date_iso TEXT NOT NULL,
    duration_minutes INTEGER CHECK (duration_minutes IS NULL OR (duration_minutes >= 1 AND duration_minutes <= 1440)),
    title TEXT,
    notes TEXT,
    visibility TEXT CHECK (visibility IS NULL OR visibility IN ('public', 'followers', 'private')),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE climbs (
    id TEXT PRIMARY KEY NOT NULL,
    crag_id TEXT,
    crag_name TEXT,
    region TEXT,
    route_id TEXT,
    name TEXT,
    grade_text TEXT,
    discipline TEXT,
    matched_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    CHECK ((crag_id IS NULL) = (crag_name IS NULL) AND (crag_id IS NULL) = (region IS NULL)),
    CHECK (crag_id IS NOT NULL OR route_id IS NOT NULL)
  );
  CREATE TABLE climb_logs (
    id TEXT PRIMARY KEY NOT NULL,
    climb_id TEXT NOT NULL REFERENCES climbs(id),
    session_id TEXT REFERENCES sessions(id),
    date_iso TEXT,
    outcome TEXT,
    tries INTEGER CHECK (tries IS NULL OR tries >= 1),
    send_style TEXT,
    pitch_label TEXT,
    stars INTEGER,
    perceived_grade_fr TEXT,
    notes TEXT,
    visibility TEXT CHECK (visibility IS NULL OR visibility IN ('public', 'followers', 'private')),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    CHECK ((session_id IS NULL) <> (date_iso IS NULL)),
    CHECK (send_style IS NULL OR outcome IS 'sent'),
    CHECK (send_style IS NULL OR send_style NOT IN ('onsight', 'flash') OR tries IS 1)
  );
  CREATE TABLE project_marks (
    id TEXT PRIMARY KEY NOT NULL,
    climb_id TEXT NOT NULL REFERENCES climbs(id),
    date_iso TEXT NOT NULL,
    pitch_label TEXT,
    stars INTEGER,
    perceived_grade_fr TEXT,
    notes TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX climbs_route ON climbs(route_id);
  CREATE INDEX climb_logs_climb ON climb_logs(climb_id);
  CREATE INDEX climb_logs_session ON climb_logs(session_id);
  CREATE INDEX project_marks_climb ON project_marks(climb_id);

  CREATE TRIGGER log_same_crag_insert BEFORE INSERT ON climb_logs
    WHEN NEW.session_id IS NOT NULL AND
      (SELECT crag_id FROM sessions WHERE id = NEW.session_id) IS NOT (SELECT crag_id FROM climbs WHERE id = NEW.climb_id)
    BEGIN SELECT RAISE(ABORT, 'climb and session are at different crags'); END;
  CREATE TRIGGER log_same_crag_update BEFORE UPDATE OF session_id, climb_id ON climb_logs
    WHEN NEW.session_id IS NOT NULL AND
      (SELECT crag_id FROM sessions WHERE id = NEW.session_id) IS NOT (SELECT crag_id FROM climbs WHERE id = NEW.climb_id)
    BEGIN SELECT RAISE(ABORT, 'climb and session are at different crags'); END;
  CREATE TRIGGER session_crag_fixed BEFORE UPDATE OF crag_id ON sessions
    WHEN NEW.crag_id IS NOT OLD.crag_id AND EXISTS (SELECT 1 FROM climb_logs WHERE session_id = OLD.id)
    BEGIN SELECT RAISE(ABORT, 'a session with climbs cannot change crag'); END;
  CREATE TRIGGER climb_crag_fixed BEFORE UPDATE OF crag_id ON climbs
    WHEN NEW.crag_id IS NOT OLD.crag_id AND
      EXISTS (SELECT 1 FROM climb_logs WHERE climb_id = OLD.id AND session_id IS NOT NULL)
    BEGIN SELECT RAISE(ABORT, 'a climb in a session cannot change crag'); END;

  CREATE TRIGGER session_id_free BEFORE INSERT ON sessions WHEN EXISTS (SELECT 1 FROM climbs WHERE id = NEW.id)
    BEGIN SELECT RAISE(ABORT, 'ID already used by a climb'); END;
  CREATE TRIGGER climb_id_free BEFORE INSERT ON climbs WHEN EXISTS (SELECT 1 FROM sessions WHERE id = NEW.id)
    BEGIN SELECT RAISE(ABORT, 'ID already used by a session'); END;
  CREATE TRIGGER log_id_free BEFORE INSERT ON climb_logs WHEN EXISTS (SELECT 1 FROM project_marks WHERE id = NEW.id)
    BEGIN SELECT RAISE(ABORT, 'ID already used by a project mark'); END;
  CREATE TRIGGER mark_id_free BEFORE INSERT ON project_marks WHEN EXISTS (SELECT 1 FROM climb_logs WHERE id = NEW.id)
    BEGIN SELECT RAISE(ABORT, 'ID already used by a log line'); END;
`;

const column = (field: string) => field.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);

async function selectTable<T extends keyof Journal>(db: SQLiteDatabase, table: T): Promise<Journal[T]> {
  const rows = await db.getAllAsync<Record<string, unknown>>(`SELECT * FROM ${TABLES[table]} ORDER BY created_at, id`);
  return rows.map((row) =>
    Object.fromEntries(
      JOURNAL_FIELDS[table].flatMap((field) => {
        const value = row[column(field)];
        return value === null || value === undefined ? [] : [[field, value]];
      }),
    ),
  ) as unknown as Journal[T];
}

/** Unqueued: only for use inside a transaction. Everything else calls getJournal. */
export async function selectJournal(db: SQLiteDatabase): Promise<Journal> {
  return {
    sessions: await selectTable(db, 'sessions'),
    climbs: await selectTable(db, 'climbs'),
    logs: await selectTable(db, 'logs'),
    projectMarks: await selectTable(db, 'projectMarks'),
  };
}

export const getJournal = (db: SQLiteDatabase): Promise<Journal> => queued(() => selectJournal(db));

/** Unqueued: only for use inside a transaction. Parents go in first, for the foreign keys. */
export async function insertJournal(db: SQLiteDatabase, journal: Journal): Promise<void> {
  for (const table of ['sessions', 'climbs', 'logs', 'projectMarks'] as const) {
    const fields = JOURNAL_FIELDS[table];
    const sql = `INSERT INTO ${TABLES[table]} (${fields.map(column).join(', ')}) VALUES (${fields.map(() => '?').join(', ')})`;
    for (const record of journal[table]) {
      const values = fields.map((field) => (record as unknown as Record<string, string | number | undefined>)[field] ?? null);
      await db.runAsync(sql, ...values);
    }
  }
}

/** One queue slot and one transaction around `task`, keeping what it returns. */
async function inTransaction<T>(db: SQLiteDatabase, task: () => Promise<T>): Promise<T> {
  return queued(async () => {
    let result!: T;
    await db.withTransactionAsync(async () => {
      result = await task();
    });
    return result;
  });
}

/** Unqueued: only for use inside a transaction. Everything else calls mergeIntoJournal. */
export async function mergeJournalUnqueued(db: SQLiteDatabase, incoming: Journal): Promise<Merge & { full: Journal }> {
  const current = await selectJournal(db);
  const merge = mergeJournals(current, incoming);
  await insertJournal(db, merge.add);
  return { ...merge, full: upsert(current, merge.add) };
}

/** Adds what is not there, all or nothing. Used by import, logging and Undo. */
export const mergeIntoJournal = (db: SQLiteDatabase, incoming: Journal): Promise<Merge & { full: Journal }> =>
  inTransaction(db, () => mergeJournalUnqueued(db, incoming));

/** Parents are written first and deleted last, for the foreign keys. */
async function writeChange(db: SQLiteDatabase, journal: Journal, { put, remove }: Change): Promise<void> {
  const drop = async (table: keyof Journal) => {
    for (const { id } of remove[table]) await db.runAsync(`DELETE FROM ${TABLES[table]} WHERE id = ?`, id);
  };
  // Lines and marks go first. A climb or session goes last, after any line has stopped using it.
  await drop('logs');
  await drop('projectMarks');
  const added = emptyJournal();
  for (const table of ['sessions', 'climbs', 'logs', 'projectMarks'] as const) {
    const stored = new Set(journal[table].map((record) => record.id));
    const fields = JOURNAL_FIELDS[table].filter((field) => field !== 'id');
    const sql = `UPDATE ${TABLES[table]} SET ${fields.map((field) => `${column(field)} = ?`).join(', ')} WHERE id = ?`;
    for (const record of put[table]) {
      if (!stored.has(record.id)) {
        (added[table] as object[]).push(record);
        continue;
      }
      const source = record as unknown as Record<string, string | number | undefined>;
      await db.runAsync(sql, ...fields.map((field) => source[field] ?? null), record.id);
    }
    await insertJournal(db, { ...emptyJournal(), [table]: added[table] });
  }
  await drop('climbs');
  await drop('sessions');
}

/** Runs one command on the journal as it is now, all or nothing, returning the updated journal snapshot. */
export const runCommand = (db: SQLiteDatabase, command: Command): Promise<{ change: Change; journal: Journal }> =>
  inTransaction(db, async () => {
    const journal = await selectJournal(db);
    const change = command(journal);
    await writeChange(db, journal, change);
    return { change, journal: upsert(without(journal, change.remove), change.put) };
  });

/** Runs one command on the journal as it is now, all or nothing. */
export const applyCommand = async (db: SQLiteDatabase, command: Command): Promise<Change> =>
  (await runCommand(db, command)).change;
