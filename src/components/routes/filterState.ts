import type { RouteFilter } from '../../lib/filters';
import type { GradeBand } from '../../lib/grades';
import { ALL_ROUTES } from '../../data';
import { LISTED_CRAGS } from '../../lib/route-list';

export const EMPTY_FILTER: RouteFilter = {};

const BANDS: GradeBand[] = ['beginner', 'intermediate', 'advanced', 'elite', 'open'];
const ROUTE_GRADES = new Set(ALL_ROUTES.map((route) => route.gradeFr));
const TICK_STATUSES = ['sent', 'unsent', 'project'] as const;

/** Number of active filters, not counting the search text. */
export function activeFilterCount(f: RouteFilter): number {
  return (
    (f.cragIds?.length ?? 0) +
    (f.bands?.length ?? 0) +
    (f.gradeFr != null ? 1 : 0) +
    (f.maxDraws != null ? 1 : 0) +
    (f.minStars != null ? 1 : 0) +
    (f.multiPitchOnly ? 1 : 0) +
    (f.openProjectsOnly ? 1 : 0) +
    (f.ropeWarningOnly ? 1 : 0) +
    (f.tickStatus ? 1 : 0)
  );
}

export const isFilterEmpty = (f: RouteFilter): boolean => activeFilterCount(f) === 0 && !f.query?.trim();

export function toggleIn<T>(list: T[] | undefined, value: T): T[] | undefined {
  const cur = list ?? [];
  const next = cur.includes(value) ? cur.filter((v) => v !== value) : [...cur, value];
  return next.length ? next : undefined;
}

type Param = string | string[] | undefined;
const first = (p: Param): string | undefined => (Array.isArray(p) ? p[0] : p);
const list = (p: Param): string[] => (first(p) ?? '').split(',').map((s) => s.trim()).filter(Boolean);
const flag = (p: Param): true | undefined => (first(p) === '1' || first(p) === 'true' ? true : undefined);
const int = (p: Param): number | undefined => {
  const n = Number.parseInt(first(p) ?? '', 10);
  return Number.isFinite(n) && n > 0 ? n : undefined;
};

/**
 * Build a filter from deep-link params. Unknown values are dropped.
 * e.g. /routes?cragId=cantabaco&band=intermediate (comma-separate for several).
 * Also: gradeFr (exact source grade), q, maxDraws, minStars, multi=1, open=1, rope=1, tick=sent|unsent|project.
 */
export function filterFromParams(p: Record<string, Param>): RouteFilter {
  const cragIds = list(p.cragId).filter((id) => LISTED_CRAGS.some((c) => c.id === id));
  const bands = list(p.band).filter((b): b is GradeBand => (BANDS as string[]).includes(b));
  const gradeFr = first(p.gradeFr);
  const tick = TICK_STATUSES.find((t) => t === first(p.tick));
  const f: RouteFilter = {};
  if (first(p.q)?.trim()) f.query = first(p.q);
  if (cragIds.length) f.cragIds = cragIds;
  if (bands.length) f.bands = bands;
  if (gradeFr != null && ROUTE_GRADES.has(gradeFr)) f.gradeFr = gradeFr;
  if (int(p.maxDraws)) f.maxDraws = int(p.maxDraws);
  if (int(p.minStars)) f.minStars = int(p.minStars);
  if (flag(p.multi)) f.multiPitchOnly = true;
  if (flag(p.open)) f.openProjectsOnly = true;
  if (flag(p.rope)) f.ropeWarningOnly = true;
  if (tick) f.tickStatus = tick;
  return f;
}
