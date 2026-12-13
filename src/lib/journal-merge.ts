/**
 * Adds journal records to a journal without ever overwriting one (SPEC §5.8). Pure.
 *
 * Sessions and climbs share one set of IDs; log lines and project marks share another. The
 * record already stored keeps its ID. A line or mark is skipped if it is stored already, under
 * its original parents or the ones it would get now. A session or climb that was only edited
 * takes no copy unless a new line needs it. Any other record under a used ID gets `<id>~2`,
 * `~3`…, so importing the same records again finds those copies.
 */
import type { Climb, ClimbLog, Journal, ProjectMark, Session } from '../data/schema';

export const emptyJournal = (): Journal => ({ sessions: [], climbs: [], logs: [], projectMarks: [] });

export class JournalMergeError extends Error {}

export interface Merge {
  /** Records to insert. */
  add: Journal;
  /** Every incoming record as it is now stored, new or already there. */
  now: Journal;
  /** The incoming records that were already there. */
  skipped: Journal;
  /** How many records were added as copies, under a new ID. */
  renamed: number;
  /** Sessions and climbs left as stored although `incoming` has another version of them. */
  kept: number;
}

type Table = keyof Journal;
type Stored = Session | Climb | ClimbLog | ProjectMark;
interface Placed {
  table: Table;
  record: Stored;
}

const TIMESTAMPS = new Set(['createdAt', 'updatedAt', 'matchedAt']);

/** The same value in every field but the ID. Timestamps may be written with different offsets. */
function sameContent(a: Stored, b: Stored): boolean {
  const [x, y] = [a, b] as unknown as Record<string, unknown>[];
  return [...new Set([...Object.keys(x!), ...Object.keys(y!)])].every((key) => {
    if (key === 'id' || x![key] === y![key]) return true;
    return TIMESTAMPS.has(key) && Date.parse(x![key] as string) === Date.parse(y![key] as string);
  });
}

/** The climb that only groups a route's ticks. */
const isRouteClimb = (c: Climb) => c.routeId !== undefined && c.matchedAt === undefined && c.id.startsWith('route:');

/**
 * A route's climb holds nothing the user entered: its crag, name and grade are copied from the
 * guidebook and its timestamps come from its ticks, so those may differ between a backup and the
 * device. Every other record must match exactly.
 */
function isDuplicate(table: Table, there: Stored, incoming: Stored): boolean {
  if (table === 'climbs') {
    const [a, b] = [there as Climb, incoming as Climb];
    if (isRouteClimb(a) && isRouteClimb(b)) return a.routeId === b.routeId && a.discipline === b.discipline;
  }
  return sameContent(there, incoming);
}

/**
 * Whether two sessions, or two climbs, under one ID are versions of one record. Editing never
 * changes when a record was created. A climb's route changes only by matching it.
 */
function sameRecord(table: Table, a: Stored, b: Stored): boolean {
  if (Date.parse(a.createdAt) !== Date.parse(b.createdAt)) return false;
  if (table !== 'climbs') return true;
  const [x, y] = [a, b] as Climb[];
  return x!.routeId === y!.routeId || x!.matchedAt !== undefined || y!.matchedAt !== undefined;
}

/** Whether the incoming version's lines can join the stored one without changing crag or day. */
function canHold(table: Table, there: Stored, incoming: Stored): boolean {
  if ((there as Climb).cragId !== (incoming as Climb).cragId) return false;
  return table !== 'sessions' || (there as Session).dateIso === (incoming as Session).dateIso;
}

/** How many records the user would see as copies: a climb counts only if it brought no line. */
function countCopies(copies: Journal, added: Journal): number {
  const withLines = new Set([...added.logs, ...added.projectMarks].map((line) => line.climbId));
  return (
    copies.sessions.length + copies.logs.length + copies.projectMarks.length +
    copies.climbs.filter((c) => !withLines.has(c.id)).length
  );
}

export function mergeJournals(device: Journal, incoming: Journal): Merge {
  const records = new Map<string, Placed>();
  const lines = new Map<string, Placed>();
  const add = emptyJournal();
  const now = emptyJournal();
  const skipped = emptyJournal();
  const copies = emptyJournal();

  for (const table of ['sessions', 'climbs'] as const) {
    for (const record of device[table]) records.set(record.id, { table, record });
  }
  for (const table of ['logs', 'projectMarks'] as const) {
    for (const record of device[table]) lines.set(record.id, { table, record });
  }

  /** Versions of stored sessions and climbs, by new ID: added only if a new line needs one. */
  const pending = new Map<string, { table: Table; record: Stored; stored: Stored }>();
  let kept = 0;

  const insert = (table: Table, record: Stored, isCopy: boolean) => {
    (add[table] as Stored[]).push(record);
    (now[table] as Stored[]).push(record);
    if (isCopy) (copies[table] as Stored[]).push(record);
  };

  /** Looks for the record under its ID and that ID's copies; otherwise names the next free one. */
  const find = (space: Map<string, Placed>, table: Table, ...forms: Stored[]) => {
    const wanted = forms[0]!.id;
    let id = wanted;
    for (let n = 2; ; n++) {
      const there = space.get(id);
      if (!there) return { id };
      if (there.table === table && forms.some((form) => isDuplicate(table, there.record, form))) {
        return { id, there: there.record };
      }
      id = `${wanted}~${n}`;
    }
  };

  const skip = (table: Table, record: Stored) => {
    (now[table] as Stored[]).push(record);
    (skipped[table] as Stored[]).push(record);
  };

  /** Places a session or climb and returns the ID its lines should use. */
  const placeParent = (table: 'sessions' | 'climbs', record: Session | Climb): string => {
    const found = find(records, table, record);
    if (found.there) {
      skip(table, found.there);
      return found.id;
    }
    const same = records.get(record.id);
    const stored = same?.table === table && sameRecord(table, same.record, record) ? same.record : undefined;
    if (stored && canHold(table, stored, record)) {
      (now[table] as Stored[]).push(stored);
      kept++;
      return record.id;
    }
    const placed = found.id === record.id ? record : { ...record, id: found.id };
    records.set(found.id, { table, record: placed });
    if (stored) pending.set(found.id, { table, record: placed, stored });
    else insert(table, placed, found.id !== record.id);
    return found.id;
  };

  // Records with a free ID go first, so a version that may be dropped never takes their ID.
  const freeFirst = <T extends Stored>(list: T[]) => [...list].sort((a, b) => Number(records.has(a.id)) - Number(records.has(b.id)));
  const sessionIds = new Map(freeFirst(incoming.sessions).map((s) => [s.id, placeParent('sessions', s)]));
  const climbIds = new Map(freeFirst(incoming.climbs).map((c) => [c.id, placeParent('climbs', c)]));
  const climbId = (id: string) => climbIds.get(id) ?? id;

  /** `original` is the line as the backup has it, `moved` with the parent IDs it would get now. */
  const placeLine = (table: 'logs' | 'projectMarks', original: ClimbLog | ProjectMark, moved: ClimbLog | ProjectMark) => {
    const found = find(lines, table, original, moved);
    if (found.there) {
      skip(table, found.there);
      return;
    }
    const placed = found.id === moved.id ? moved : { ...moved, id: found.id };
    lines.set(found.id, { table, record: placed });
    insert(table, placed, found.id !== original.id);
  };

  for (const log of incoming.logs) {
    const moved: ClimbLog = { ...log, climbId: climbId(log.climbId) };
    if (log.sessionId !== undefined) moved.sessionId = sessionIds.get(log.sessionId) ?? log.sessionId;
    placeLine('logs', log, moved);
  }
  for (const mark of incoming.projectMarks) {
    placeLine('projectMarks', mark, { ...mark, climbId: climbId(mark.climbId) });
  }

  const needed = new Set<string | undefined>([
    ...add.logs.flatMap((log) => [log.climbId, log.sessionId]),
    ...add.projectMarks.map((mark) => mark.climbId),
  ]);
  for (const [id, { table, record, stored }] of pending) {
    if (needed.has(id)) insert(table, record, true);
    else {
      (now[table] as Stored[]).push(stored);
      kept++;
    }
  }

  for (const log of add.logs) {
    if (log.sessionId === undefined) continue;
    const session = records.get(log.sessionId)?.record as Session | undefined;
    const climb = records.get(log.climbId)?.record as Climb | undefined;
    if (session?.cragId !== climb?.cragId) {
      throw new JournalMergeError('Backup not imported: a climb and its session are at different crags.');
    }
  }
  return { add, now, skipped, renamed: countCopies(copies, add), kept };
}

/** Puts stored records into a journal held in memory, replacing any with the same ID. */
export function upsert(journal: Journal, changed: Journal): Journal {
  const table = <T extends { id: string }>(prev: T[], next: T[]): T[] => {
    const byId = new Map(prev.map((record) => [record.id, record]));
    for (const record of next) byId.set(record.id, record);
    return [...byId.values()];
  };
  return {
    sessions: table(journal.sessions, changed.sessions),
    climbs: table(journal.climbs, changed.climbs),
    logs: table(journal.logs, changed.logs),
    projectMarks: table(journal.projectMarks, changed.projectMarks),
  };
}

export function without(journal: Journal, gone: Journal): Journal {
  const table = <T extends { id: string }>(prev: T[], removed: T[]): T[] => {
    const ids = new Set(removed.map((record) => record.id));
    return ids.size ? prev.filter((record) => !ids.has(record.id)) : prev;
  };
  return {
    sessions: table(journal.sessions, gone.sessions),
    climbs: table(journal.climbs, gone.climbs),
    logs: table(journal.logs, gone.logs),
    projectMarks: table(journal.projectMarks, gone.projectMarks),
  };
}

/** Several small journals as one. */
export const concat = (journals: Journal[]): Journal => ({
  sessions: journals.flatMap((j) => j.sessions),
  climbs: journals.flatMap((j) => j.climbs),
  logs: journals.flatMap((j) => j.logs),
  projectMarks: journals.flatMap((j) => j.projectMarks),
});
