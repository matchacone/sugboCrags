/** What My log and climb history show, computed from the journal. No React here. */
import { getRoute } from '../../data';
import type { Climb, ClimbingDiscipline, Journal, LogResult, ProjectMark, Session } from '../../data/schema';
import { climbKey, datedLogs, isWholeSend, type DatedLog } from '../../lib/journal';
import { sumTries, type Tries } from '../../lib/journal-stats';
import { gradeText, matchesText } from '../../lib/search';
import { TICK_STYLE_LABEL } from '../../lib/ticks';

export const DISCIPLINE_LABEL: Record<ClimbingDiscipline, string> = {
  sport: 'Sport',
  multipitch: 'Multipitch',
  bouldering: 'Bouldering',
  trad: 'Trad',
  dws: 'DWS',
};
export const RESULT_LABEL: Record<LogResult, string> = { sent: 'Sent', attempted: 'Attempted' };

/** "Redpoint", "Sent" (no style recorded), "Attempted" or "No result". */
export function outcomeLabel(line: { outcome?: LogResult; sendStyle?: keyof typeof TICK_STYLE_LABEL }): string {
  if (line.outcome === 'sent') return line.sendStyle ? TICK_STYLE_LABEL[line.sendStyle] : 'Sent';
  return line.outcome === 'attempted' ? 'Attempted' : 'No result';
}

/** Everything recorded for one official route, or one custom climb. */
export interface ClimbSummary {
  key: string;
  /** The row new lines join. */
  climbId: string;
  routeId?: string;
  custom: boolean;
  matchedNames: string[];
  /** The guidebook's current name for a listed route; otherwise the name as logged. */
  name: string;
  /** The grade as logged. */
  gradeText?: string;
  discipline?: ClimbingDiscipline;
  cragId?: string;
  cragName?: string;
  /** Oldest first. */
  lines: DatedLog[];
  marks: ProjectMark[];
  /** Has a whole-route send. */
  sent: boolean;
  tries: Tries;
  sendCount: number;
  lastDateIso?: string;
}

export function climbName(climb: Climb): string {
  const listed = climb.routeId ? getRoute(climb.routeId)?.name : undefined;
  return listed ?? climb.name ?? climb.routeId ?? 'Unnamed climb';
}

export function summarizeClimbs(journal: Journal): Map<string, ClimbSummary> {
  const lines = datedLogs(journal);
  const groups = new Map<string, Climb[]>();
  const keyByClimbId = new Map<string, string>();
  for (const climb of journal.climbs) {
    const key = climbKey(climb);
    keyByClimbId.set(climb.id, key);
    const list = groups.get(key);
    if (list) list.push(climb);
    else groups.set(key, [climb]);
  }
  const linesByKey = new Map<string, DatedLog[]>();
  for (const line of lines) {
    const key = keyByClimbId.get(line.climbId);
    if (!key) continue;
    const list = linesByKey.get(key);
    if (list) list.push(line);
    else linesByKey.set(key, [line]);
  }
  const marksByKey = new Map<string, ProjectMark[]>();
  for (const mark of journal.projectMarks) {
    const key = keyByClimbId.get(mark.climbId);
    if (!key) continue;
    const list = marksByKey.get(key);
    if (list) list.push(mark);
    else marksByKey.set(key, [mark]);
  }
  return new Map(
    [...groups].map(([key, climbs]) => {
      // A route's own row holds the guidebook copy; a custom climb has one row.
      const main = climbs.find((c) => c.id === key) ?? climbs[0]!;
      const own = linesByKey.get(key) ?? [];
      const marks = marksByKey.get(key) ?? [];
      const sendCount = own.filter(isWholeSend).length;
      const dates = [...own, ...marks].map((record) => record.dateIso).sort();
      return [
        key,
        {
          key,
          climbId: main.id,
          routeId: main.routeId,
          custom: !main.routeId,
          matchedNames: climbs.flatMap((c) => c.matchedAt && c.name ? [c.name] : []),
          name: climbName(main),
          gradeText: main.gradeText,
          discipline: main.discipline,
          cragId: main.cragId,
          cragName: main.cragName,
          lines: own,
          marks,
          sent: sendCount > 0,
          sendCount,
          tries: sumTries(own),
          lastDateIso: dates[dates.length - 1],
        },
      ];
    }),
  );
}

export type Show = 'all' | 'sends' | 'attempts' | 'projects' | 'visits';
export type Source = 'all' | 'guidebook' | 'custom';

export interface LogFilter {
  show: Show;
  projectStatus?: 'active' | 'completed';
  source: Source;
  cragId?: string;
  year?: string;
  query: string;
}

// Project status belongs to the whole climb, even when viewing a single year's records.
function matchesProject(climb: ClimbSummary, { projectStatus }: LogFilter): boolean {
  return climb.marks.length > 0 && (!projectStatus || climb.sent === (projectStatus === 'completed'));
}

export const NO_FILTER: LogFilter = { show: 'all', source: 'all', query: '' };
export const isFiltering = (f: LogFilter): boolean =>
  f.show !== 'all' || f.source !== 'all' || !!f.cragId || !!f.year || !!f.query.trim();

/** A climb's own words: its name, crag, and grade in every system when it is a listed route. */
export const matchesClimb = (query: string, climb: ClimbSummary, ...extra: (string | undefined)[]): boolean =>
  !query.trim() ||
  matchesText(
    query,
    climb.name,
    ...climb.matchedNames,
    climb.cragName,
    climb.gradeText,
    gradeText(climb.routeId ? getRoute(climb.routeId)?.gradeFr : undefined),
    ...extra,
  );

const inYear = (year: string | undefined, dateIso: string) => !year || dateIso.startsWith(`${year}-`);
const fromSource = (source: Source, custom: boolean) => source === 'all' || (source === 'custom') === custom;

export type ActivityItem =
  | { type: 'date'; key: string; dateIso: string }
  | { type: 'session'; key: string; session: Session; climbs: number }
  | { type: 'visit'; key: string; session: Session }
  | { type: 'line'; key: string; line: DatedLog; climb: ClimbSummary; inSession: boolean }
  | { type: 'mark'; key: string; mark: ProjectMark; climb: ClimbSummary };

const newest = (a: { createdAt: string }, b: { createdAt: string }) => Date.parse(b.createdAt) - Date.parse(a.createdAt);

/** Newest date first. Within a date: recorded outings with their climbs, then everything else. */
export function activityItems(journal: Journal, filter: LogFilter): ActivityItem[] {
  const { show, source, cragId, year, query } = filter;
  const climbs = summarizeClimbs(journal);
  const byClimbId = new Map(journal.climbs.map((c) => [c.id, climbs.get(climbKey(c))!]));
  const sessions = new Map(journal.sessions.map((s) => [s.id, s]));
  const sessionClimbKeys = new Map<string, Set<string>>();
  for (const log of journal.logs) {
    if (log.sessionId === undefined) continue;
    let keys = sessionClimbKeys.get(log.sessionId);
    if (!keys) sessionClimbKeys.set(log.sessionId, (keys = new Set()));
    const summary = byClimbId.get(log.climbId);
    if (summary) keys.add(summary.key);
  }
  const used = new Set(journal.logs.map((log) => log.sessionId));
  const days = new Map<string, { sessions: Map<string, ActivityItem[]>; rest: (ActivityItem & { at: string })[] }>();
  const day = (dateIso: string) => {
    let found = days.get(dateIso);
    if (!found) days.set(dateIso, (found = { sessions: new Map(), rest: [] }));
    return found;
  };

  const climbMatches = (climb: ClimbSummary, ...extra: (string | undefined)[]) =>
    fromSource(source, climb.custom) &&
    (!cragId || climb.cragId === cragId) &&
    matchesClimb(query, climb, ...extra);

  for (const line of datedLogs(journal)) {
    const climb = byClimbId.get(line.climbId)!;
    const session = line.sessionId === undefined ? undefined : sessions.get(line.sessionId);
    const shown =
      show === 'all' ||
      (show === 'sends' && line.outcome === 'sent') ||
      (show === 'attempts' && line.outcome === 'attempted') ||
      (show === 'projects' && matchesProject(climb, filter)) ||
      (show === 'visits' && !!session);
    if (!shown || !inYear(year, line.dateIso) || !climbMatches(climb, line.notes, line.pitchLabel, session?.notes)) continue;
    const item: ActivityItem = { type: 'line', key: `line-${line.id}`, line, climb, inSession: !!session };
    if (!session) day(line.dateIso).rest.push({ ...item, at: line.createdAt });
    else {
      const group = day(line.dateIso).sessions;
      group.set(session.id, [...(group.get(session.id) ?? []), item]);
    }
  }

  if (show === 'all' || show === 'projects') {
    for (const mark of journal.projectMarks) {
      const climb = byClimbId.get(mark.climbId);
      if (!climb || (show === 'projects' && !matchesProject(climb, filter))) continue;
      if (!inYear(year, mark.dateIso) || !climbMatches(climb, mark.notes)) continue;
      day(mark.dateIso).rest.push({ type: 'mark', key: `mark-${mark.id}`, mark, climb, at: mark.createdAt });
    }
  }

  if ((show === 'all' || show === 'visits') && source === 'all') {
    // Sessions with no climbs; the others head their lines above.
    for (const session of journal.sessions) {
      if (used.has(session.id)) continue;
      if (!inYear(year, session.dateIso) || (cragId && session.cragId !== cragId)) continue;
      if (!matchesText(query, session.cragName, session.notes)) continue;
      day(session.dateIso).rest.push({ type: 'visit', key: `visit-${session.id}`, session, at: session.createdAt });
    }
  }

  return [...days]
    .sort(([a], [b]) => b.localeCompare(a))
    .flatMap(([dateIso, { sessions: groups, rest }]) => [
      { type: 'date', key: `date-${dateIso}`, dateIso } as ActivityItem,
      ...[...groups]
        .map(([id, items]) => ({ session: sessions.get(id)!, items }))
        .sort((a, b) => newest(a.session, b.session))
        .flatMap(({ session, items }) => [
          {
            type: 'session',
            key: `session-${session.id}`,
            session,
            climbs: sessionClimbKeys.get(session.id)?.size ?? 0,
          } as ActivityItem,
          ...items,
        ]),
      ...rest.sort((a, b) => Date.parse(b.at) - Date.parse(a.at)),
    ]);
}

/** One row per climb, most recently dated first. A climb with nothing left on it is listed last. */
export function climbList(journal: Journal, filter: LogFilter): ClimbSummary[] {
  const { show, source, cragId, year, query } = filter;
  return [...summarizeClimbs(journal).values()]
    .filter((climb) => {
      if (!fromSource(source, climb.custom) || (cragId && climb.cragId !== cragId)) return false;
      const includeAll = show === 'all' || (show === 'projects' && matchesProject(climb, filter));
      if (includeAll && !year && matchesClimb(query, climb)) return true;
      if (includeAll && climb.marks.some((m) => inYear(year, m.dateIso) && matchesClimb(query, climb, m.notes))) {
        return true;
      }
      return climb.lines.some((line) =>
        (includeAll || (show === 'sends' && isWholeSend(line)) ||
          (show === 'attempts' && line.outcome === 'attempted')) &&
        inYear(year, line.dateIso) && matchesClimb(query, climb, line.notes, line.pitchLabel),
      );
    })
    .sort((a, b) => (b.lastDateIso ?? '').localeCompare(a.lastDateIso ?? '') || a.name.localeCompare(b.name));
}

/** The crags and years that have records. */
export function filterOptions(journal: Journal) {
  const crags = new Map<string, string>();
  for (const record of [...journal.sessions, ...journal.climbs]) {
    if (record.cragId) crags.set(record.cragId, record.cragName ?? record.cragId);
  }
  const dates = [...journal.sessions, ...datedLogs(journal), ...journal.projectMarks].map((r) => r.dateIso);
  return {
    crags: [...crags].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name)),
    years: [...new Set(dates.map((d) => d.slice(0, 4)))].sort().reverse(),
  };
}

/** Drops a crag or year choice that no record has any more, so a missing chip cannot hide the list. */
export function usableFilter(journal: Journal, f: LogFilter): LogFilter {
  const { crags, years } = filterOptions(journal);
  return {
    ...f,
    cragId: crags.some((c) => c.id === f.cragId) ? f.cragId : undefined,
    year: f.year && years.includes(f.year) ? f.year : undefined,
  };
}
