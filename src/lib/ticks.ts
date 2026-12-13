import type { Route, SendStyle, TickEntry, TickStyle } from '../data/schema';

/** Ranked best first (SPEC §5.8). */
export const SENT_STYLES: SendStyle[] = ['onsight', 'flash', 'redpoint', 'pinkpoint', 'toprope'];
/** Lower is better; a send with no recorded style ranks below every known one. */
export const styleRank = (style: TickStyle | undefined): number => {
  const rank = SENT_STYLES.indexOf(style as SendStyle);
  return rank < 0 ? SENT_STYLES.length : rank;
};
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
  const best = new Map<string, TickStyle>();
  for (const t of ticks) {
    if (!isSend(t.style) || t.pitchLabel) continue; // pyramid counts whole-route sends
    const cur = best.get(t.routeId);
    if (!cur || styleRank(t.style) < styleRank(cur)) best.set(t.routeId, t.style);
  }
  return pyramidFromStyles(best, routesById);
}

/** The pyramid of one style per sent route; an unknown style counts in the total, under `other`. */
export function pyramidFromStyles(best: Map<string, TickStyle | undefined>, routesById: Map<string, Route>): PyramidRow[] {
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

/** Ticks from the backup that are not already present (by id). */
export function ticksToImport(existing: TickEntry[], incoming: TickEntry[]): TickEntry[] {
  const have = new Set(existing.map((t) => t.id));
  return incoming.filter((t) => !have.has(t.id));
}
