import type {
  BackupPayload,
  BackupRecords,
  FullBackup,
  GradeSystem,
  GymDiscipline,
  GymSession,
  GymSessionFocus,
  Journal,
  JournalBackup,
  LogEntry,
  TickEntry,
  TickStyle,
} from '../data/schema';
import { isPhRegion } from '../data/regions';
import { isRealDate, isTimestamp, newestFirst } from './dates';
import { toJournal } from './journal-convert';
import { BackupFormatError, parseJournal } from './journal-format';
import { LogEntryError, parseLogEntry } from './log-entries';
import { SENT_STYLES } from './ticks';

/** The backup file: what Export writes and what Import accepts. No database or React Native code here. */

export { BackupFormatError };

/** A single bad record; `what` lets Export word the same reason its own way. */
class RecordError extends BackupFormatError {
  constructor(
    readonly what: string,
    message: string,
  ) {
    super(message);
  }
}

const V1_KEYS = new Set(['schemaVersion', 'app', 'exportedAt', 'preferredGradeSystem', 'ticks']);
const V2_KEYS = new Set([...V1_KEYS, 'entries']);
const V3_KEYS = new Set([
  'schemaVersion', 'app', 'exportedAt', 'preferredGradeSystem', 'sessions', 'climbs', 'logs', 'projectMarks',
]);
const V4_KEYS = new Set([...V3_KEYS, 'gymSessions']);
const GYM_SESSION_KEYS = new Set([
  'id', 'gymId', 'gymName', 'city', 'region', 'dateIso', 'durationMinutes', 'focus', 'disciplines', 'notes', 'visibility', 'createdAt', 'updatedAt',
]);
const GYM_FOCUSES = new Set<GymSessionFocus>(['training', 'hard-climbing', 'projecting']);
const GYM_DISCIPLINES = new Set<GymDiscipline>(['bouldering', 'top-rope', 'lead']);
const GYM_VISIBILITIES = new Set<string>(['public', 'followers', 'private']);
const TICK_KEYS = new Set([
  'id', 'routeId', 'pitchLabel', 'style', 'dateIso', 'stars', 'perceivedGradeFr', 'betaNotes', 'createdAt', 'updatedAt',
]);
const TICK_STYLES = new Set<string>([...SENT_STYLES, 'project']);

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isFilled = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '';

/**
 * One validated tick. Keys are set in a fixed order and null optionals are left out,
 * so two records are identical exactly when their JSON matches.
 */
function readTick(raw: unknown, position: number): TickEntry {
  const bad = (what: string) => new RecordError(what, `Backup not imported: tick ${position} has ${what}.`);
  if (!isObject(raw)) throw bad('no readable data');
  if (Object.keys(raw).some((key) => !TICK_KEYS.has(key))) throw bad('an unknown field');

  const { id, routeId, style, dateIso, createdAt, updatedAt } = raw;
  if (!isFilled(id)) throw bad('no ID');
  if (!isFilled(routeId)) throw bad('no route ID');
  if (typeof style !== 'string' || !TICK_STYLES.has(style)) throw bad('an invalid style');
  if (!isRealDate(dateIso)) throw bad('an invalid date');
  if (!isTimestamp(createdAt) || !isTimestamp(updatedAt)) throw bad('an invalid timestamp');
  const tick: TickEntry = { id, routeId, style: style as TickStyle, dateIso, createdAt, updatedAt };

  const stars = raw.stars ?? undefined;
  if (stars !== undefined) {
    if (typeof stars !== 'number' || !Number.isInteger(stars) || stars < 1 || stars > 5) throw bad('invalid stars');
    tick.stars = stars as TickEntry['stars'];
  }
  for (const key of ['pitchLabel', 'perceivedGradeFr', 'betaNotes'] as const) {
    const value = raw[key] ?? undefined;
    if (value === undefined) continue;
    if (typeof value !== 'string') throw bad('an invalid text field');
    tick[key] = value;
  }
  return tick;
}

function readEntry(raw: unknown, position: number): LogEntry {
  try {
    return parseLogEntry(raw);
  } catch (e) {
    if (!(e instanceof LogEntryError)) throw e;
    const what = e.what ?? 'an invalid value';
    throw new RecordError(what, `Backup not imported: log entry ${position} has ${what}.`);
  }
}

/** Identical repeats of an ID collapse into one; two different records under one ID reject the file. */
function readAll<T extends { id: string }>(raw: unknown[], read: (value: unknown, position: number) => T, noun: string): T[] {
  const byId = new Map<string, T>();
  raw.forEach((value, index) => {
    const record = read(value, index + 1);
    const seen = byId.get(record.id);
    if (!seen) byId.set(record.id, record);
    else if (JSON.stringify(seen) !== JSON.stringify(record)) {
      throw new BackupFormatError(`Backup not imported: two different ${noun} share an ID.`);
    }
  });
  return [...byId.values()];
}

/** Reads each stored record the way Import will, so Export never writes a file that cannot come back. */
function checkStored<T extends { dateIso: string }>(records: T[], read: (value: unknown, position: number) => unknown, noun: string): void {
  records.forEach((record, index) => {
    try {
      read(record, index + 1);
    } catch (e) {
      if (!(e instanceof RecordError)) throw e;
      throw new BackupFormatError(`Not exported: the ${noun} dated ${record.dateIso} has ${e.what}.`);
    }
  });
}

function readGymSession(raw: unknown, position: number, prefix = 'Backup not imported'): GymSession {
  const bad = (what: string) => new RecordError(what, `${prefix}: gym session ${position} has ${what}.`);
  if (!isObject(raw)) throw bad('no readable data');
  if (Object.keys(raw).some((key) => !GYM_SESSION_KEYS.has(key))) throw bad('an unknown field');

  const { id, gymName, dateIso, durationMinutes, focus, disciplines, visibility, createdAt, updatedAt } = raw;
  if (!isFilled(id)) throw bad('no ID');
  if (!isFilled(gymName)) throw bad('no gym name');
  if (!isRealDate(dateIso)) throw bad('an invalid date');
  if (typeof durationMinutes !== 'number' || !Number.isInteger(durationMinutes) || durationMinutes < 1 || durationMinutes > 1440) {
    throw bad('an invalid duration');
  }
  if (typeof focus !== 'string' || !GYM_FOCUSES.has(focus as GymSessionFocus)) throw bad('an invalid focus');
  if (!Array.isArray(disciplines) || disciplines.some((d) => typeof d !== 'string' || !GYM_DISCIPLINES.has(d as GymDiscipline))) {
    throw bad('invalid disciplines');
  }
  if (typeof visibility !== 'string' || !GYM_VISIBILITIES.has(visibility)) throw bad('an invalid visibility');
  if (!isTimestamp(createdAt) || !isTimestamp(updatedAt)) throw bad('an invalid timestamp');

  const session: GymSession = {
    id,
    gymName,
    dateIso,
    durationMinutes,
    focus: focus as GymSessionFocus,
    disciplines: [...disciplines] as GymDiscipline[],
    visibility: visibility as GymSession['visibility'],
    createdAt,
    updatedAt,
  };
  for (const key of ['gymId', 'city', 'notes'] as const) {
    const value = raw[key] ?? undefined;
    if (value === undefined) continue;
    if (typeof value !== 'string') throw bad('an invalid text field');
    session[key] = value;
  }
  const region = raw.region ?? undefined;
  if (region !== undefined) {
    if (typeof region !== 'string' || !isPhRegion(region)) throw bad('an invalid region');
    session.region = region;
  }
  return session;
}

/** A version 4 backup of the outdoor journal + indoor gym sessions. Throws BackupFormatError if invalid. */
export function buildBackupV4(
  journal: Journal,
  gymSessions: GymSession[],
  preferredGradeSystem: GradeSystem,
  now = new Date(),
): FullBackup {
  const checked = parseJournal(journal as unknown as Record<string, unknown>, 'Not exported');
  const checkedGyms = readAll(
    gymSessions,
    (value, position) => readGymSession(value, position, 'Not exported'),
    'gym sessions',
  );
  const byId = <T extends { id: string }>(list: T[]) => [...list].sort((a, b) => (a.id < b.id ? -1 : 1));
  return {
    schemaVersion: 4,
    app: 'SugboCrags',
    exportedAt: now.toISOString(),
    preferredGradeSystem,
    sessions: byId(checked.sessions),
    climbs: byId(checked.climbs),
    logs: byId(checked.logs),
    projectMarks: byId(checked.projectMarks),
    gymSessions: byId(checkedGyms),
  };
}

/** Parse and validate backup version 1, 2, 3, or 4 into journal + indoor gym sessions. */
export function parseBackupV4(text: string): { journal: Journal; gymSessions: GymSession[] } {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new BackupFormatError('Not a JSON file.');
  }
  if (!isObject(data) || data.app !== 'SugboCrags') throw new BackupFormatError('Not a SugboCrags backup.');

  const version = data.schemaVersion;
  if (typeof version === 'number' && Number.isInteger(version) && version > 4) {
    throw new BackupFormatError('This backup is from a newer app version. Update SugboCrags.');
  }
  if (version === 1 || version === 2 || version === 3) {
    return { journal: parseBackup(text), gymSessions: [] };
  }
  if (version !== 4) {
    throw new BackupFormatError('Backup not imported: missing or invalid version.');
  }
  if (Object.keys(data).some((key) => !V4_KEYS.has(key))) {
    throw new BackupFormatError('Backup not imported: it has data this app cannot read.');
  }
  if (!Array.isArray(data.gymSessions)) {
    throw new BackupFormatError('Backup not imported: it has no gym session list.');
  }
  const { gymSessions: rawGyms, ...journalFields } = data;
  const journal = parseJournal(journalFields);
  const gymSessions = readAll(rawGyms, (value, position) => readGymSession(value, position), 'gym sessions');
  return { journal, gymSessions };
}

/** A version 3 backup of the journal. Throws BackupFormatError if any record is invalid. */
export function buildExport(journal: Journal, preferredGradeSystem: GradeSystem, now = new Date()): JournalBackup {
  // Checked the way Import checks it, so Export never writes a file that cannot come back.
  const checked = parseJournal(journal as unknown as Record<string, unknown>, 'Not exported');
  const byId = <T extends { id: string }>(list: T[]) => [...list].sort((a, b) => (a.id < b.id ? -1 : 1));
  return {
    schemaVersion: 3,
    app: 'SugboCrags',
    exportedAt: now.toISOString(),
    preferredGradeSystem,
    sessions: byId(checked.sessions),
    climbs: byId(checked.climbs),
    logs: byId(checked.logs),
    projectMarks: byId(checked.projectMarks),
  };
}

/** A version 2 backup, for records still in the old tables. Throws BackupFormatError if any is invalid. */
export function buildRecordsExport(
  { ticks, entries }: BackupRecords,
  preferredGradeSystem: GradeSystem,
  now = new Date(),
): BackupPayload {
  checkStored(ticks, readTick, 'tick');
  checkStored(entries, readEntry, 'log entry');
  return {
    schemaVersion: 2,
    app: 'SugboCrags',
    exportedAt: now.toISOString(),
    preferredGradeSystem,
    ticks: [...ticks].sort(newestFirst),
    entries: [...entries].sort(newestFirst),
  };
}

/**
 * Parse and validate a version 1, 2 or 3 backup into journal records. Throws BackupFormatError with
 * a short reason. Older versions go through the same converter as the database upgrade.
 */
export function parseBackup(text: string): Journal {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new BackupFormatError('Not a JSON file.');
  }
  if (!isObject(data) || data.app !== 'SugboCrags') throw new BackupFormatError('Not a SugboCrags backup.');

  const version = data.schemaVersion;
  if (typeof version === 'number' && Number.isInteger(version) && version > 3) {
    throw new BackupFormatError('This backup is from a newer app version. Update SugboCrags.');
  }
  if (version !== 1 && version !== 2 && version !== 3) {
    throw new BackupFormatError('Backup not imported: missing or invalid version.');
  }
  const known = version === 1 ? V1_KEYS : version === 2 ? V2_KEYS : V3_KEYS;
  if (Object.keys(data).some((key) => !known.has(key))) {
    throw new BackupFormatError('Backup not imported: it has data this app cannot read.');
  }
  if (version === 3) return parseJournal(data);

  if (!Array.isArray(data.ticks)) throw new BackupFormatError('Backup not imported: it has no tick list.');
  const entries: unknown = version === 1 ? [] : data.entries;
  if (!Array.isArray(entries)) throw new BackupFormatError('Backup not imported: it has no log entry list.');

  return toJournal({
    ticks: readAll(data.ticks, readTick, 'ticks'),
    entries: readAll(entries, readEntry, 'log entries'),
  });
}
