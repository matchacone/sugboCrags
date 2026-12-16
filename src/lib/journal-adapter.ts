/**
 * The journal read as the ticks and log entries the current screens use. Temporary: PRs 4 and 5
 * replace those screens with ones that read the journal.
 */
import type { Climb, Journal, LogEntry, TickEntry } from '../data/schema';
import { newestFirst } from './dates';
import { datedLogs, type DatedLog } from './journal';

export interface RecordCounts {
  ticks: number;
  entries: number;
  standaloneClimbs: number;
}

const defined = <T>(record: T): T =>
  Object.fromEntries(Object.entries(record as object).filter(([, value]) => value !== undefined)) as T;

export function ticksFromJournal(journal: Journal): TickEntry[] {
  const climbs = new Map(journal.climbs.map((c) => [c.id, c]));
  const ticks: TickEntry[] = [];
  for (const line of datedLogs(journal)) {
    const { routeId } = line.climb;
    if (routeId === undefined || line.outcome !== 'sent' || !line.sendStyle) continue;
    const { id, sendStyle, dateIso, pitchLabel, stars, perceivedGradeFr, notes, createdAt, updatedAt } = line;
    ticks.push(
      defined({ id, routeId, style: sendStyle, dateIso, pitchLabel, stars, perceivedGradeFr, betaNotes: notes, createdAt, updatedAt }),
    );
  }
  for (const mark of journal.projectMarks) {
    const routeId = climbs.get(mark.climbId)?.routeId;
    if (routeId === undefined) continue;
    const { id, dateIso, pitchLabel, stars, perceivedGradeFr, notes, createdAt, updatedAt } = mark;
    ticks.push(
      defined({ id, routeId, style: 'project' as const, dateIso, pitchLabel, stars, perceivedGradeFr, betaNotes: notes, createdAt, updatedAt }),
    );
  }
  return ticks.sort(newestFirst);
}

/** The line a custom climb's entry shows: its oldest. */
export function entryLines(journal: Journal): Map<string, DatedLog> {
  const lines = new Map<string, DatedLog>();
  for (const line of datedLogs(journal)) {
    if (line.climb.routeId === undefined && !lines.has(line.climbId)) lines.set(line.climbId, line);
  }
  return lines;
}

/** Visits (sessions with no climbs) and custom climbs. */
export function entriesFromJournal(journal: Journal): LogEntry[] {
  const withLines = new Set(journal.logs.map((log) => log.sessionId));
  const entries: LogEntry[] = journal.sessions
    .filter((s) => !withLines.has(s.id))
    .map((s) => ({ ...s, kind: 'visit' }));
  for (const line of entryLines(journal).values()) {
    const climb: Climb = line.climb;
    const { id, cragId, cragName, region, name, gradeText, discipline, createdAt, updatedAt } = climb;
    if (cragId === undefined || cragName === undefined || region === undefined) continue;
    entries.push(
      defined({
        id, kind: 'climb' as const, cragId, cragName, region, dateIso: line.dateIso, routeName: name, gradeText,
        discipline, result: line.outcome, notes: line.notes, createdAt, updatedAt,
      }),
    );
  }
  return entries.sort(newestFirst);
}

/** Counts the records in a backup or an import result. The full journal supplies relationships. */
export function countRecords(records: Journal, full = records): RecordCounts {
  const routes = new Set(full.climbs.filter((c) => c.routeId !== undefined).map((c) => c.id));
  const sessionsWithLines = new Set(full.logs.map((log) => log.sessionId));
  const climbsWithRecords = new Set([...full.logs, ...full.projectMarks].map((record) => record.climbId));
  const lines = [...records.logs, ...records.projectMarks];
  const ticks = lines.filter((line) => routes.has(line.climbId)).length;
  return {
    ticks,
    entries: lines.length - ticks + records.sessions.filter((s) => !sessionsWithLines.has(s.id)).length,
    standaloneClimbs: records.climbs.filter((c) => !climbsWithRecords.has(c.id)).length,
  };
}
