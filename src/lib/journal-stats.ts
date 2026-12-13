/** My log statistics (SPEC §5.8). A climb is counted once, however often it was tried or sent. */
import type { ClimbLog, Journal } from '../data/schema';
import { climbKey, datedLogs, isWholeRoute, isWholeSend, type DatedLog } from './journal';

/** A sum of tries that admits what it does not know. */
export interface Tries {
  known: number;
  /** Lines with no recorded number. */
  unknown: number;
}

export const sumTries = (logs: ClimbLog[]): Tries => ({
  known: logs.reduce((n, log) => n + (log.tries ?? 0), 0),
  unknown: logs.filter((log) => log.tries === undefined).length,
});

/** `12`, `12+` when some are unknown, `not recorded` when all are. */
export function formatTries({ known, unknown }: Tries): string {
  if (!unknown) return String(known);
  return known ? `${known}+` : 'not recorded';
}

/**
 * Whole-route tries before the first whole-route send of one climb (its `climbKey`): every earlier
 * line, plus the sending line less the send itself. Undefined if it was never sent, null if any of
 * those numbers is unknown.
 */
export function triesBeforeSend(journal: Journal, key: string): number | null | undefined {
  const lines = datedLogs(journal).filter((log) => climbKey(log.climb) === key && isWholeRoute(log.pitchLabel));
  const sentAt = lines.findIndex(isWholeSend);
  if (sentAt < 0) return undefined;
  const { known, unknown } = sumTries(lines.slice(0, sentAt + 1));
  return unknown ? null : known - 1;
}

export interface CragVisitCount {
  cragId: string;
  cragName: string;
  /** Recorded sessions there, with or without climbs. */
  visits: number;
}

export interface LogStats {
  climbingDays: number;
  /** Recorded sessions with at least one climb. None are inferred. */
  sessions: number;
  /** Distinct crag and date pairs with a log line. */
  cragDays: number;
  climbs: number;
  attempts: Tries;
  sends: number;
  projectsCompleted: number;
  mostVisited: CragVisitCount[];
}

export function logStats(journal: Journal): LogStats {
  const lines: DatedLog[] = datedLogs(journal);
  const climbById = new Map(journal.climbs.map((c) => [c.id, c]));

  // A converted tick whose route is unknown has no crag.
  const cragDays = new Set(lines.flatMap((line) => (line.climb.cragId ? `${line.climb.cragId}|${line.dateIso}` : [])));

  const sent = new Set(lines.filter(isWholeSend).map((line) => climbKey(line.climb)));
  const marked = new Set(
    journal.projectMarks.flatMap((m) => {
      const climb = climbById.get(m.climbId);
      return climb ? [climbKey(climb)] : [];
    }),
  );
  const withClimbs = new Set(journal.logs.flatMap((log) => log.sessionId ?? []));

  const crags = new Map<string, CragVisitCount>();
  for (const { cragId, cragName } of journal.sessions) {
    const crag = crags.get(cragId) ?? { cragId, cragName, visits: 0 };
    crags.set(cragId, { ...crag, visits: crag.visits + 1 });
  }
  const mostVisited = [...crags.values()].sort((a, b) => b.visits - a.visits || a.cragName.localeCompare(b.cragName));

  return {
    climbingDays: new Set(lines.map((line) => line.dateIso)).size,
    sessions: journal.sessions.filter((s) => withClimbs.has(s.id)).length,
    cragDays: cragDays.size,
    climbs: new Set(lines.map((line) => climbKey(line.climb))).size,
    attempts: sumTries(journal.logs),
    sends: sent.size,
    projectsCompleted: [...marked].filter((key) => sent.has(key)).length,
    mostVisited,
  };
}
