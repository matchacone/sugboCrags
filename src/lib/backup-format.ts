import type { BackupPayload, BackupRecords, GradeSystem, LogEntry, TickEntry, TickStyle } from '../data/schema';
import { isRealDate, isTimestamp, newestFirst } from './dates';
import { LogEntryError, parseLogEntry } from './log-entries';
import { SENT_STYLES } from './ticks';

/** The backup file: what Export writes and what Import accepts. No database or React Native code here. */

export class BackupFormatError extends Error {}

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

/** A version 2 backup of the given records. Throws BackupFormatError if any record is invalid. */
export function buildExport({ ticks, entries }: BackupRecords, preferredGradeSystem: GradeSystem, now = new Date()): BackupPayload {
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
 * Parse and validate a version 1 or 2 backup. Throws BackupFormatError with a short reason.
 * A version 1 file has no log entries, so it always yields an empty list.
 */
export function parseBackup(text: string): BackupRecords {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new BackupFormatError('Not a JSON file.');
  }
  if (!isObject(data) || data.app !== 'SugboCrags') throw new BackupFormatError('Not a SugboCrags backup.');

  const version = data.schemaVersion;
  if (typeof version === 'number' && Number.isInteger(version) && version > 2) {
    throw new BackupFormatError('This backup is from a newer app version. Update SugboCrags.');
  }
  if (version !== 1 && version !== 2) throw new BackupFormatError('Backup not imported: missing or invalid version.');
  const known = version === 1 ? V1_KEYS : V2_KEYS;
  if (Object.keys(data).some((key) => !known.has(key))) {
    throw new BackupFormatError('Backup not imported: it has data this app cannot read.');
  }
  if (!Array.isArray(data.ticks)) throw new BackupFormatError('Backup not imported: it has no tick list.');
  const entries: unknown = version === 1 ? [] : data.entries;
  if (!Array.isArray(entries)) throw new BackupFormatError('Backup not imported: it has no log entry list.');

  return { ticks: readAll(data.ticks, readTick, 'ticks'), entries: readAll(entries, readEntry, 'log entries') };
}
