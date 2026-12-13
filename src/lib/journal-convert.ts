/**
 * Converts version 2 records (ticks and log entries) into journal records (SPEC §5.8). Nothing is
 * dropped, guessed or merged by name, and record IDs are kept, so converting twice gives the same
 * journal. The database migration and old backup imports use this.
 */
import { CRAG_DIRECTORY, getRoute } from '../data';
import type { BackupRecords, Climb, ClimbLog, Journal, LogEntry, PhRegion, ProjectMark, Session, TickEntry } from '../data/schema';

/** What a tick's route contributes to its climb. */
export interface RouteFacts {
  cragId: string;
  cragName: string;
  region: PhRegion;
  name: string;
  gradeFr: string;
}

export function bundledRoute(routeId: string): RouteFacts | undefined {
  const route = getRoute(routeId);
  const crag = route && CRAG_DIRECTORY.find((c) => c.id === route.cragId);
  if (!route || !crag) return undefined;
  return { cragId: crag.id, cragName: crag.name, region: crag.region, name: route.name, gradeFr: route.gradeFr };
}

/** The climb every tick of one route belongs to. */
export const routeClimbId = (routeId: string): string => `route:${routeId}`;

const earlier = (a: string, b: string) => (Date.parse(a) <= Date.parse(b) ? a : b);
const later = (a: string, b: string) => (Date.parse(a) >= Date.parse(b) ? a : b);

/** A generated ID steps aside for a stored one: `~2`, `~3`… Stored IDs are never changed. */
function freeId(wanted: string, taken: Set<string>): string {
  let id = wanted;
  for (let n = 2; taken.has(id); n++) id = `${wanted}~${n}`;
  return id;
}

function addTickTo(
  journal: Journal,
  climbs: Map<string, Climb>,
  climbId: string,
  tick: TickEntry,
  lookup: typeof bundledRoute,
): void {
  const climb = climbs.get(climbId);
  if (climb) {
    climb.createdAt = earlier(climb.createdAt, tick.createdAt);
    climb.updatedAt = later(climb.updatedAt, tick.updatedAt);
  } else {
    const facts = lookup(tick.routeId);
    const made: Climb = { id: climbId, routeId: tick.routeId, createdAt: tick.createdAt, updatedAt: tick.updatedAt };
    if (facts) {
      const { cragId, cragName, region, name, gradeFr } = facts;
      Object.assign(made, { cragId, cragName, region, name, gradeText: gradeFr });
    }
    climbs.set(climbId, made);
  }

  const { id, dateIso, pitchLabel, stars, perceivedGradeFr, betaNotes, createdAt, updatedAt, style } = tick;
  const shared = { id, climbId, dateIso, pitchLabel, stars, perceivedGradeFr, notes: betaNotes, createdAt, updatedAt };
  if (style === 'project') {
    journal.projectMarks.push(withoutEmpty<ProjectMark>(shared));
  } else {
    // An onsight or flash is one try by definition; for any other send the number is unknown.
    const tries = style === 'onsight' || style === 'flash' ? 1 : undefined;
    journal.logs.push(withoutEmpty<ClimbLog>({ ...shared, outcome: 'sent', sendStyle: style, tries }));
  }
}

function addEntryTo(journal: Journal, climbs: Map<string, Climb>, entry: LogEntry, lineIds: Set<string>): void {
  const { id, cragId, cragName, region, dateIso, notes, createdAt, updatedAt } = entry;
  if (entry.kind === 'visit') {
    journal.sessions.push(
      withoutEmpty<Session>({ id, cragId, cragName, region, dateIso, notes, createdAt, updatedAt }),
    );
    return;
  }
  const { routeName, gradeText, discipline, result } = entry;
  climbs.set(
    id,
    withoutEmpty<Climb>({ id, cragId, cragName, region, name: routeName, gradeText, discipline, createdAt, updatedAt }),
  );
  // Ticks and entries had separate ID spaces; the prefix keeps their log lines apart.
  const lineId = freeId(`entry:${id}`, lineIds);
  lineIds.add(lineId);
  journal.logs.push(
    withoutEmpty<ClimbLog>({ id: lineId, climbId: id, dateIso, outcome: result, notes, createdAt, updatedAt }),
  );
}

/** Leaves absent fields out, as records read from the database or a backup do. */
function withoutEmpty<T>(record: T): T {
  return Object.fromEntries(Object.entries(record as object).filter(([, value]) => value !== undefined)) as T;
}

export function toJournal({ ticks, entries }: BackupRecords, lookup: typeof bundledRoute = bundledRoute): Journal {
  const journal: Journal = { sessions: [], climbs: [], logs: [], projectMarks: [] };
  const climbs = new Map<string, Climb>();
  const recordIds = new Set(entries.map((e) => e.id));
  const lineIds = new Set(ticks.map((t) => t.id));
  const routeClimbs = new Map<string, string>();
  // Assign route climb IDs in routeId order so generated ~2 suffixes are deterministic.
  for (const routeId of [...new Set(ticks.map((t) => t.routeId))].sort((a, b) => (a < b ? -1 : 1))) {
    const climbId = freeId(routeClimbId(routeId), recordIds);
    recordIds.add(climbId);
    routeClimbs.set(routeId, climbId);
  }
  for (const tick of ticks) {
    addTickTo(journal, climbs, routeClimbs.get(tick.routeId)!, tick, lookup);
  }
  // In ID order, so a clash between two generated IDs always resolves the same way.
  for (const entry of [...entries].sort((a, b) => (a.id < b.id ? -1 : 1))) addEntryTo(journal, climbs, entry, lineIds);
  journal.climbs = [...climbs.values()];
  return journal;
}
