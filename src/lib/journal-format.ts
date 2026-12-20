/** Validation of journal records read from a version 3 backup. No database or React Native code here. */
import type { Journal } from '../data/schema';
import { isPhRegion } from '../data/regions';
import { isRealDate, isTimestamp } from './dates';
import { SENT_STYLES } from './ticks';

export class BackupFormatError extends Error {}

type Check = (value: unknown) => boolean;
type Spec = Record<string, { required: boolean; valid: Check }>;

const text: Check = (v) => typeof v === 'string';
const filled: Check = (v) => typeof v === 'string' && v.trim() !== '';
const oneOf = (...values: string[]): Check => (v) => typeof v === 'string' && values.includes(v);
const whole = (min: number, max: number): Check => (v) => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;

const need = (valid: Check) => ({ required: true, valid });
const may = (valid: Check) => ({ required: false, valid });

const stamps = { createdAt: need(isTimestamp), updatedAt: need(isTimestamp) };
const region = (v: unknown) => typeof v === 'string' && isPhRegion(v);
const sendFields = { pitchLabel: may(text), stars: may(whole(1, 5)), perceivedGradeFr: may(text), notes: may(text) };
const visibility = oneOf('public', 'followers', 'private');

const SPECS: Record<keyof Journal, Spec> = {
  sessions: {
    id: need(filled), cragId: need(filled), cragName: need(filled), region: need(region), dateIso: need(isRealDate),
    durationMinutes: may(whole(1, 1440)), title: may(text), notes: may(text), visibility: may(visibility), ...stamps,
  },
  climbs: {
    id: need(filled), cragId: may(filled), cragName: may(filled), region: may(region), routeId: may(filled),
    name: may(text), gradeText: may(text), discipline: may(oneOf('sport', 'multipitch', 'bouldering', 'trad', 'dws')),
    matchedAt: may(isTimestamp), ...stamps,
  },
  logs: {
    id: need(filled), climbId: need(filled), sessionId: may(filled), dateIso: may(isRealDate),
    outcome: may(oneOf('sent', 'attempted')), tries: may(whole(1, Number.MAX_SAFE_INTEGER)),
    sendStyle: may(oneOf(...SENT_STYLES)), ...sendFields, visibility: may(visibility), ...stamps,
  },
  projectMarks: { id: need(filled), climbId: need(filled), dateIso: need(isRealDate), ...sendFields, ...stamps },
};

/** Every field of each record, which is also every column of its table. */
export const JOURNAL_FIELDS = Object.fromEntries(
  Object.entries(SPECS).map(([table, spec]) => [table, Object.keys(spec)]),
) as Record<keyof Journal, string[]>;

const NOUNS: Record<keyof Journal, string> = {
  sessions: 'session', climbs: 'climb', logs: 'log line', projectMarks: 'project mark',
};

/**
 * Reads the four record lists of untrusted data and checks every reference. Identical repeats of
 * an ID collapse into one; two different records under one ID are refused. Null optional values
 * are left out, and a field this version does not know is refused instead of being dropped.
 */
export function parseJournal(data: Record<string, unknown>, refusal = 'Backup not imported'): Journal {
  const fail = (what: string): never => {
    throw new BackupFormatError(`${refusal}: ${what}.`);
  };

  const read = (table: keyof Journal): Record<string, unknown>[] => {
    const list = data[table];
    if (!Array.isArray(list)) return fail(`it has no ${NOUNS[table]} list`);
    const byId = new Map<string, Record<string, unknown>>();
    list.forEach((raw: unknown, index) => {
      const bad = (what: string) => fail(`${NOUNS[table]} ${index + 1} has ${what}`);
      if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return bad('no readable data');
      const source = raw as Record<string, unknown>;
      if (Object.keys(source).some((key) => !Object.hasOwn(SPECS[table], key))) return bad('an unknown field');
      const record: Record<string, unknown> = {};
      for (const [key, { required, valid }] of Object.entries(SPECS[table])) {
        const value = source[key];
        if (value === undefined || value === null) {
          if (required) return bad(`no ${key}`);
          continue;
        }
        if (!valid(value)) return bad(`an invalid ${key}`);
        record[key] = value;
      }
      const seen = byId.get(record.id as string);
      if (!seen) byId.set(record.id as string, record);
      else if (JSON.stringify(seen) !== JSON.stringify(record)) fail(`two different ${NOUNS[table]}s share an ID`);
    });
    return [...byId.values()];
  };

  const journal = {
    sessions: read('sessions'),
    climbs: read('climbs'),
    logs: read('logs'),
    projectMarks: read('projectMarks'),
  } as unknown as Journal;

  const sessions = new Map(journal.sessions.map((s) => [s.id, s]));
  const climbs = new Map(journal.climbs.map((c) => [c.id, c]));
  if (journal.climbs.some((c) => sessions.has(c.id))) fail('a session and a climb share an ID');
  const lineIds = new Set(journal.logs.map((l) => l.id));
  if (journal.projectMarks.some((m) => lineIds.has(m.id))) fail('a log line and a project mark share an ID');

  for (const climb of journal.climbs) {
    const crag = [climb.cragId, climb.cragName, climb.region].filter((v) => v !== undefined).length;
    if (crag !== 0 && crag !== 3) fail('a climb has incomplete crag details');
    if (!crag && !climb.routeId) fail('a climb has neither a crag nor a route');
  }
  for (const line of [...journal.logs, ...journal.projectMarks]) {
    if (!climbs.has(line.climbId)) fail('a record refers to a climb that is not in the file');
  }
  for (const log of journal.logs) {
    if ((log.sessionId === undefined) === (log.dateIso === undefined)) fail('a log line needs a session or a date, not both');
    if (log.sendStyle && log.outcome !== 'sent') fail('a log line has a send style without a send');
    if ((log.sendStyle === 'onsight' || log.sendStyle === 'flash') && log.tries !== 1) {
      fail('an onsight or flash must be one try');
    }
    if (log.sessionId !== undefined) {
      const session = sessions.get(log.sessionId);
      if (!session) fail('a log line refers to a session that is not in the file');
      else if (session.cragId !== climbs.get(log.climbId)!.cragId) fail('a climb and its session are at different crags');
    }
  }
  return journal;
}
