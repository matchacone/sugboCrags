import type { Route, TickEntry, TickExportPayload, TickStyle, GradeSystem } from '../data/schema';

export const SENT_STYLES: TickStyle[] = ['onsight', 'flash', 'redpoint', 'pinkpoint', 'toprope'];
export const isSend = (style: TickStyle): boolean => style !== 'project';

export const TICK_STYLE_LABEL: Record<TickStyle, string> = {
  onsight: 'Onsight',
  flash: 'Flash',
  redpoint: 'Redpoint',
  pinkpoint: 'Pinkpoint',
  toprope: 'Top rope',
  project: 'Project',
};

export function newTickId(): string {
  // RFC4122-ish v4 without crypto dependency; unique enough for on-device rows.
  const hex = '0123456789abcdef';
  let s = '';
  for (let i = 0; i < 32; i++) s += hex[Math.floor(Math.random() * 16)];
  return `${s.slice(0, 8)}-${s.slice(8, 12)}-4${s.slice(13, 16)}-a${s.slice(17, 20)}-${s.slice(20)}`;
}

export function todayIso(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Route IDs with at least one send (whole route or any pitch). */
export function sentRouteIds(ticks: TickEntry[]): Set<string> {
  return new Set(ticks.filter((t) => isSend(t.style)).map((t) => t.routeId));
}

/** Route IDs marked project and not yet sent. */
export function projectRouteIds(ticks: TickEntry[]): Set<string> {
  const sent = sentRouteIds(ticks);
  return new Set(ticks.filter((t) => t.style === 'project' && !sent.has(t.routeId)).map((t) => t.routeId));
}

export interface PyramidRow {
  gradeFr: string;
  sortIndex: number;
  onsight: number;
  flash: number;
  redpoint: number;
  other: number;
  total: number;
}

/** Hardest-first grade pyramid of distinct sent routes, by best style per route. */
export function computeGradePyramid(ticks: TickEntry[], routesById: Map<string, Route>): PyramidRow[] {
  const rank: Record<TickStyle, number> = { onsight: 0, flash: 1, redpoint: 2, pinkpoint: 3, toprope: 4, project: 9 };
  const best = new Map<string, TickStyle>();
  for (const t of ticks) {
    if (!isSend(t.style) || t.pitchLabel) continue; // pyramid counts whole-route sends
    const cur = best.get(t.routeId);
    if (!cur || rank[t.style] < rank[cur]) best.set(t.routeId, t.style);
  }
  const rows = new Map<string, PyramidRow>();
  for (const [routeId, style] of best) {
    const r = routesById.get(routeId);
    if (!r || r.gradeSortIndex == null) continue;
    const row = rows.get(r.gradeFr) ?? { gradeFr: r.gradeFr, sortIndex: r.gradeSortIndex, onsight: 0, flash: 0, redpoint: 0, other: 0, total: 0 };
    if (style === 'onsight') row.onsight++;
    else if (style === 'flash') row.flash++;
    else if (style === 'redpoint') row.redpoint++;
    else row.other++;
    row.total++;
    rows.set(r.gradeFr, row);
  }
  return [...rows.values()].sort((a, b) => b.sortIndex - a.sortIndex);
}

/** Sent / total established routes (open projects excluded unless sent). */
export function computeProgress(routes: Route[], sent: Set<string>): { sent: number; total: number } {
  const counted = routes.filter((r) => r.status !== 'open-project' || sent.has(r.id));
  return { sent: counted.filter((r) => sent.has(r.id)).length, total: counted.length };
}

/** Progress per sector id for the given routes. */
export function computeSectorProgress(routes: Route[], ticks: TickEntry[]): Map<string, { sent: number; total: number }> {
  const sent = sentRouteIds(ticks);
  const bySector = new Map<string, Route[]>();
  for (const r of routes) bySector.set(r.sectorId, [...(bySector.get(r.sectorId) ?? []), r]);
  return new Map([...bySector].map(([id, rs]) => [id, computeProgress(rs, sent)]));
}

export function buildExport(ticks: TickEntry[], preferredGradeSystem: GradeSystem, now = new Date()): TickExportPayload {
  return { schemaVersion: 1, app: 'SugboCrags', exportedAt: now.toISOString(), preferredGradeSystem, ticks };
}

export class BackupFormatError extends Error {}

const BACKUP_KEYS = new Set(['schemaVersion', 'app', 'exportedAt', 'preferredGradeSystem', 'ticks']);
const TICK_KEYS = new Set([
  'id', 'routeId', 'pitchLabel', 'style', 'dateIso', 'stars', 'perceivedGradeFr', 'betaNotes', 'createdAt', 'updatedAt',
]);
const TICK_STYLES = new Set<string>([...SENT_STYLES, 'project']);

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isFilled = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '';

/** A real calendar date written YYYY-MM-DD. Plain arithmetic, so no time zone can shift it. */
function isRealDate(v: unknown): v is string {
  if (typeof v !== 'string') return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
  return days != null && day >= 1 && day <= days;
}

/** ISO 8601 date-time with a time zone, as Date.toISOString() writes it. */
function isTimestamp(v: unknown): v is string {
  if (typeof v !== 'string') return false;
  const match = /^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):[0-5]\d:[0-5]\d(\.\d+)?(Z|[+-]([01]\d|2[0-3]):[0-5]\d)$/.exec(v);
  return match != null && isRealDate(match[1]);
}

/**
 * One validated tick. Keys are set in a fixed order and null optionals are left out,
 * so two records are identical exactly when their JSON matches.
 */
function readTick(raw: unknown, position: number): TickEntry {
  const bad = (what: string) => new BackupFormatError(`Backup not imported: tick ${position} has ${what}.`);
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

/** Parse and validate a backup file. Throws BackupFormatError with a short reason. */
export function parseBackup(text: string): TickExportPayload {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new BackupFormatError('Not a JSON file.');
  }
  if (!isObject(data) || data.app !== 'SugboCrags') throw new BackupFormatError('Not a SugboCrags backup.');

  const version = data.schemaVersion;
  if (typeof version === 'number' && Number.isInteger(version) && version > 1) {
    throw new BackupFormatError('This backup is from a newer app version. Update SugboCrags.');
  }
  if (version !== 1) throw new BackupFormatError('Backup not imported: missing or invalid version.');
  if (Object.keys(data).some((key) => !BACKUP_KEYS.has(key))) {
    throw new BackupFormatError('Backup not imported: it has data this app cannot read.');
  }
  if (!Array.isArray(data.ticks)) throw new BackupFormatError('Backup not imported: it has no tick list.');

  const byId = new Map<string, TickEntry>();
  data.ticks.forEach((raw, index) => {
    const tick = readTick(raw, index + 1);
    const seen = byId.get(tick.id);
    if (!seen) byId.set(tick.id, tick);
    else if (JSON.stringify(seen) !== JSON.stringify(tick)) {
      throw new BackupFormatError('Backup not imported: two different ticks share an ID.');
    }
  });
  return { ...(data as unknown as TickExportPayload), ticks: [...byId.values()] };
}

/** Ticks from the backup that are not already present (by id). */
export function ticksToImport(existing: TickEntry[], incoming: TickEntry[]): TickEntry[] {
  const have = new Set(existing.map((t) => t.id));
  return incoming.filter((t) => !have.has(t.id));
}
