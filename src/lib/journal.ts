/** Route ticks derived from the journal (SPEC §5.8). Nothing here is stored. */
import type { Climb, ClimbLog, Journal, Route, SendStyle } from '../data/schema';
import { pyramidFromStyles, styleRank, type PyramidRow } from './ticks';

/** A log line with its climb and its date, whether that is its own or its session's. */
export interface DatedLog extends ClimbLog {
  dateIso: string;
  climb: Climb;
}

export const isWholeRoute = (pitchLabel: string | undefined): boolean => !pitchLabel?.trim();
export const isWholeSend = (log: ClimbLog): boolean => log.outcome === 'sent' && isWholeRoute(log.pitchLabel);
const isPartialSend = (log: ClimbLog): boolean => log.outcome === 'sent' && !isWholeRoute(log.pitchLabel);

/** What counts as one climb: an official route, however many rows point at it, or a custom climb. */
export const climbKey = (climb: Climb): string => (climb.routeId ? `route:${climb.routeId}` : `custom:${climb.id}`);

/** Earliest date, then creation instant, then ID. */
export function oldestFirst(
  a: { dateIso: string; createdAt: string; id: string },
  b: { dateIso: string; createdAt: string; id: string },
): number {
  if (a.dateIso !== b.dateIso) return a.dateIso < b.dateIso ? -1 : 1;
  const created = Date.parse(a.createdAt) - Date.parse(b.createdAt);
  if (created) return created;
  return a.id === b.id ? 0 : a.id < b.id ? -1 : 1;
}

/** Every log line, oldest first. Throws on a broken reference: dropping the line would hide history. */
export function datedLogs({ sessions, climbs, logs }: Journal): DatedLog[] {
  const climbById = new Map(climbs.map((c) => [c.id, c]));
  const sessionById = new Map(sessions.map((s) => [s.id, s]));
  return logs
    .map((log) => {
      const climb = climbById.get(log.climbId);
      const dateIso = log.sessionId === undefined ? log.dateIso : sessionById.get(log.sessionId)?.dateIso;
      if (!climb || dateIso === undefined) throw new Error(`Log ${log.id} has a missing climb or date.`);
      return { ...log, climb, dateIso };
    })
    .sort(oldestFirst);
}

/** Official route IDs the user marked as a project, sent or not. */
function markedRouteIds({ climbs, projectMarks }: Journal): Set<string> {
  const routeOf = new Map(climbs.map((c) => [c.id, c.routeId]));
  return new Set(projectMarks.flatMap((m) => routeOf.get(m.climbId) ?? []));
}

/** A completed route: one per official route with a whole-route send. */
export interface RouteTick {
  routeId: string;
  /** The first whole-route send: the date and style shown. */
  first: DatedLog;
  /** Best style among all whole-route sends, for the pyramid; absent when none recorded one. */
  bestStyle?: SendStyle;
  sendCount: number;
  /** Every line of this route, pitches and attempts included, oldest first. */
  history: DatedLog[];
}

/** A route with pitch sends and no whole-route send. It counts toward nothing. */
export interface PartialRoute {
  routeId: string;
  /** Pitches sent, each once, in pitch order. */
  pitchLabels: string[];
  lastSendIso: string;
  history: DatedLog[];
}

export interface RouteTicks {
  /** Newest first send first. */
  sends: RouteTick[];
  /** Newest partial send first. */
  partials: PartialRoute[];
  sent: Set<string>;
  /** Marked as a project and without a whole-route send. */
  projects: Set<string>;
}

export function deriveRouteTicks(journal: Journal): RouteTicks {
  const byRoute = new Map<string, DatedLog[]>();
  for (const log of datedLogs(journal)) {
    const { routeId } = log.climb;
    if (!routeId) continue; // custom climbs appear only once matched
    const lines = byRoute.get(routeId);
    if (lines) lines.push(log);
    else byRoute.set(routeId, [log]);
  }

  const sends: RouteTick[] = [];
  const partials: PartialRoute[] = [];
  for (const [routeId, history] of byRoute) {
    const whole = history.filter(isWholeSend);
    const first = whole[0];
    if (first) {
      const best = whole.reduce((a, b) => (styleRank(b.sendStyle) < styleRank(a.sendStyle) ? b : a));
      sends.push({ routeId, first, bestStyle: best.sendStyle, sendCount: whole.length, history });
      continue;
    }
    const pitches = history.filter(isPartialSend);
    const last = pitches[pitches.length - 1];
    if (!last) continue;
    partials.push({
      routeId,
      pitchLabels: [...new Set(pitches.map((p) => p.pitchLabel!))].sort((a, b) =>
        a.localeCompare(b, 'en', { numeric: true }),
      ),
      lastSendIso: last.dateIso,
      history,
    });
  }
  sends.sort((a, b) => oldestFirst(b.first, a.first));
  partials.sort((a, b) => b.lastSendIso.localeCompare(a.lastSendIso) || a.routeId.localeCompare(b.routeId));

  const sent = new Set(sends.map((s) => s.routeId));
  const projects = new Set([...markedRouteIds(journal)].filter((id) => !sent.has(id)));
  return { sends, partials, sent, projects };
}

/** Completed routes by grade, each once under its best recorded style. */
export const derivedPyramid = (sends: RouteTick[], routesById: Map<string, Route>): PyramidRow[] =>
  pyramidFromStyles(new Map(sends.map((s) => [s.routeId, s.bestStyle])), routesById);
