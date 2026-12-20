/**
 * Frozen copies of the released database schemas. Do not edit them to match the app: they stand for
 * what is already on a phone.
 */
import type { SQLiteDatabase } from 'expo-sqlite';
import type { BackupRecords, LogEntry, TickEntry } from '../../src/data/schema';
import { toJournal } from '../../src/lib/journal-convert';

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

const VERSION_3 = `
  CREATE TABLE sessions (
    id TEXT PRIMARY KEY NOT NULL,
    crag_id TEXT NOT NULL,
    crag_name TEXT NOT NULL,
    region TEXT NOT NULL,
    date_iso TEXT NOT NULL,
    notes TEXT,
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

/** A database as version 1, 2, or 3 of the app left it, holding `records`. */
export async function oldDatabase(db: SQLiteDatabase, version: 1 | 2 | 3, records: BackupRecords): Promise<void> {
  await db.execAsync("PRAGMA journal_mode = 'wal'");
  await db.execAsync(VERSION_1);
  if (version >= 2) await db.execAsync(VERSION_2);
  for (const tick of records.ticks) await insertTick(db, tick);
  if (version >= 2) for (const entry of records.entries) await insertEntry(db, entry);
  if (version === 3) {
    await db.execAsync(VERSION_3);
    const journal = toJournal(records);
    for (const s of journal.sessions) {
      await db.runAsync(
        'INSERT INTO sessions (id, crag_id, crag_name, region, date_iso, notes, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        s.id, s.cragId, s.cragName, s.region, s.dateIso, s.notes ?? null, s.createdAt, s.updatedAt,
      );
    }
    for (const c of journal.climbs) {
      await db.runAsync(
        'INSERT INTO climbs (id, crag_id, crag_name, region, route_id, name, grade_text, discipline, matched_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        c.id, c.cragId ?? null, c.cragName ?? null, c.region ?? null, c.routeId ?? null, c.name ?? null,
        c.gradeText ?? null, c.discipline ?? null, c.matchedAt ?? null, c.createdAt, c.updatedAt,
      );
    }
    for (const l of journal.logs) {
      await db.runAsync(
        'INSERT INTO climb_logs (id, climb_id, session_id, date_iso, outcome, tries, send_style, pitch_label, stars, perceived_grade_fr, notes, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        l.id, l.climbId, l.sessionId ?? null, l.dateIso ?? null, l.outcome ?? null, l.tries ?? null,
        l.sendStyle ?? null, l.pitchLabel ?? null, l.stars ?? null, l.perceivedGradeFr ?? null,
        l.notes ?? null, l.createdAt, l.updatedAt,
      );
    }
    for (const m of journal.projectMarks) {
      await db.runAsync(
        'INSERT INTO project_marks (id, climb_id, date_iso, pitch_label, stars, perceived_grade_fr, notes, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        m.id, m.climbId, m.dateIso, m.pitchLabel ?? null, m.stars ?? null, m.perceivedGradeFr ?? null,
        m.notes ?? null, m.createdAt, m.updatedAt,
      );
    }
  }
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
