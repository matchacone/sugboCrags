import type { ClimbingDiscipline, LogEntry, LogEntryInput, LogResult } from '../data/schema';
import { CRAG_DIRECTORY } from '../data';
import { isPhRegion } from '../data/regions';
import { isRealDate, isTimestamp } from './dates';
import { newTickId } from './ticks';

/** Every value of each union: a Record keeps these lists in step with the types. */
const DISCIPLINES: Record<ClimbingDiscipline, true> = { sport: true, multipitch: true, bouldering: true, trad: true, dws: true };
const RESULTS: Record<LogResult, true> = { sent: true, attempted: true };

const CLIMB_FIELDS = ['routeName', 'gradeText', 'discipline', 'result'] as const;
const TEXT_FIELDS = ['routeName', 'gradeText', 'notes'] as const;
const OPTIONAL_FIELDS: readonly string[] = [...TEXT_FIELDS, 'discipline', 'result'];
/** Every LogEntry field, in the order a parsed record lists them. */
const FIELDS: Record<keyof LogEntry, true> = {
  id: true, kind: true, cragId: true, cragName: true, region: true, dateIso: true, routeName: true, gradeText: true,
  discipline: true, result: true, notes: true, createdAt: true, updatedAt: true,
};

export class LogEntryError extends Error {}

const isFilled = (value: unknown): boolean => typeof value === 'string' && value.trim() !== '';

/**
 * Throws LogEntryError unless the entry is safe to store. It does not look the crag up:
 * a stored entry stays valid after the directory changes.
 */
export function assertValidLogEntry(entry: LogEntry): void {
  const fail = (what: string): never => {
    throw new LogEntryError(`Log entry has ${what}.`);
  };
  if (!isFilled(entry.id)) fail('no ID');
  if (entry.kind !== 'visit' && entry.kind !== 'climb') fail('an invalid kind');
  if (!isFilled(entry.cragId)) fail('no crag ID');
  if (!isFilled(entry.cragName)) fail('no crag name');
  if (typeof entry.region !== 'string' || !isPhRegion(entry.region)) fail('an invalid region');
  if (!isRealDate(entry.dateIso)) fail('an invalid date');
  if (!isTimestamp(entry.createdAt) || !isTimestamp(entry.updatedAt)) fail('an invalid timestamp');
  if (TEXT_FIELDS.some((key) => entry[key] !== undefined && typeof entry[key] !== 'string')) fail('an invalid text field');
  if (entry.discipline !== undefined && !Object.hasOwn(DISCIPLINES, entry.discipline)) fail('an invalid discipline');
  if (entry.result !== undefined && !Object.hasOwn(RESULTS, entry.result)) fail('an invalid result');
  if (entry.kind === 'visit' && CLIMB_FIELDS.some((key) => entry[key] !== undefined)) fail('climb details on a visit');
}

/**
 * Reads one untrusted (imported) record. Unlike form input, nothing is trimmed or looked up,
 * and a field this version does not know rejects the record instead of being dropped.
 */
export function parseLogEntry(raw: unknown): LogEntry {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new LogEntryError('Log entry is not a readable record.');
  }
  const record = raw as Record<string, unknown>;
  if (Object.keys(record).some((key) => !Object.hasOwn(FIELDS, key))) {
    throw new LogEntryError('Log entry has an unknown field.');
  }
  const entry: Record<string, unknown> = {};
  for (const key of Object.keys(FIELDS)) {
    const value = record[key];
    if (value === undefined || (value === null && OPTIONAL_FIELDS.includes(key))) continue;
    if ((TEXT_FIELDS as readonly string[]).includes(key) && typeof value === 'string' && !value.trim()) continue;
    entry[key] = value;
  }
  const parsed = entry as unknown as LogEntry;
  assertValidLogEntry(parsed);
  return parsed;
}

/** Newest first, matching the order getAllLogEntries reads. */
export function newestFirst(a: LogEntry, b: LogEntry): number {
  const [x, y] = a.dateIso === b.dateIso ? [a.createdAt, b.createdAt] : [a.dateIso, b.dateIso];
  return x === y ? 0 : x < y ? 1 : -1;
}

const clean = (value: string | undefined): string | undefined =>
  typeof value === 'string' ? value.trim() || undefined : value;

type Snapshot = Pick<LogEntry, 'cragName' | 'region'>;

/** Name and region as the directory has them now. Unknown IDs are refused, never guessed. */
function cragSnapshot(cragId: string): Snapshot {
  const crag = CRAG_DIRECTORY.find((c) => c.id === cragId);
  if (!crag) throw new LogEntryError('Log entry has an unknown crag.');
  return { cragName: crag.name, region: crag.region };
}

function build(input: LogEntryInput, identity: Pick<LogEntry, 'id' | 'createdAt' | 'updatedAt'>, snapshot: Snapshot): LogEntry {
  const entry: LogEntry = {
    ...identity,
    ...snapshot,
    kind: input.kind,
    cragId: input.cragId,
    dateIso: input.dateIso,
    routeName: clean(input.routeName),
    gradeText: clean(input.gradeText),
    discipline: input.discipline,
    result: input.result,
    notes: clean(input.notes),
  };
  assertValidLogEntry(entry);
  return entry;
}

export function createLogEntry(input: LogEntryInput, now = new Date()): LogEntry {
  const stamp = now.toISOString();
  return build(input, { id: newTickId(), createdAt: stamp, updatedAt: stamp }, cragSnapshot(input.cragId));
}

/** Replaces the editable fields. An optional field left out of `input` is cleared. */
export function reviseLogEntry(current: LogEntry, input: LogEntryInput, now = new Date()): LogEntry {
  if (input.kind !== current.kind) throw new LogEntryError('A visit and a climb cannot be swapped.');
  const snapshot =
    input.cragId === current.cragId ? { cragName: current.cragName, region: current.region } : cragSnapshot(input.cragId);
  return build(input, { id: current.id, createdAt: current.createdAt, updatedAt: now.toISOString() }, snapshot);
}
