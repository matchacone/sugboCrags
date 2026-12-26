import { ALL_ROUTES, CRAG_DIRECTORY, getRoute, getSector, GRADE_CHART, REGIONAL_ROUTES } from '../data';
import type { GradeSystem, RegionalRoute, Route } from '../data/schema';
import { matchesFilter, type FilterContext, type RouteFilter } from './filters';
import { gradeBand, gradeSortIndex, type GradeBand } from './grades';
import { convertFrench, frenchOf, frenchOfYds, regionalGradeLabel, regionalRouteSpecs } from './regional-routes';
import { createSearch, type SearchResult } from './search';

/** One route in the nationwide list (SPEC §5.6.2). Display and search only: never stored or ticked by this ID. */
export interface ListedRoute {
  /** A guidebook route ID, or `thecrag-<theCrag ID>`. */
  id: string;
  name: string;
  cragId: string;
  cragName: string;
  wallId: string;
  wallName: string;
  /** Order by difficulty; null when there is no exact grade. */
  rank: number | null;
  /** The same for the YDS grade its source states, which can differ from its French one. */
  ydsRank: number | null;
  band: GradeBand;
  /** Exactly one of these is set. */
  guide?: Route;
  reference?: RegionalRoute & { url: string };
}

const REFERENCE_PREFIX = 'thecrag-';
export const referenceId = (theCragId: string): string => REFERENCE_PREFIX + theCragId;

const cragById = new Map(CRAG_DIRECTORY.map((c) => [c.id, c]));
/** Grades the chart does not list, and the listed one they sit beside. */
const NEAREST: Record<string, string> = { '4c': '4+', '5+': '5c' };

/** Position on the grade chart. A slash grade sits just above its lower grade. */
export function gradeRank(gradeFr: string | undefined): number | null {
  if (!gradeFr) return null;
  const listed = gradeSortIndex(gradeFr);
  if (listed !== null) return listed;
  const base = gradeFr.match(/^\d[abc]?\+?/)?.[0] ?? '';
  const near = gradeSortIndex(NEAREST[base] ?? base) ?? gradeSortIndex(base.replace('+', ''));
  return near === null ? null : near + 0.5;
}

/** The chart grade a rank falls under: "7c/c+" is listed under 7c. */
export function gradeHeading(rank: number | null): string | null {
  if (rank === null) return null;
  return GRADE_CHART.rows.reduce<string | null>((best, row) => (row.sortIndex <= rank ? row.fr : best), null);
}

const guideRoutes: ListedRoute[] = ALL_ROUTES.map((guide) => ({
  id: guide.id,
  name: guide.name,
  cragId: guide.cragId,
  cragName: cragById.get(guide.cragId)?.name ?? '',
  wallId: guide.sectorId,
  wallName: getSector(guide.sectorId)?.name ?? '',
  rank: gradeRank(guide.gradeFr),
  ydsRank: gradeRank(guide.gradeFr),
  band: gradeBand(guide.gradeFr),
  guide,
}));

const referenceRoutes: ListedRoute[] = REGIONAL_ROUTES.crags.flatMap((list) =>
  list.walls.flatMap((wall) =>
    wall.routes.map((route) => {
      const rank = gradeRank(frenchOf(route));
      return {
        id: referenceId(route.theCragId),
        name: route.name,
        cragId: list.cragId,
        cragName: cragById.get(list.cragId)?.name ?? '',
        wallId: wall.id,
        // A crag without named walls has one unnamed group.
        wallName: wall.name === 'All routes' ? '' : wall.name,
        rank,
        ydsRank: gradeRank(frenchOfYds(route)),
        band: gradeBand(gradeHeading(rank) ?? ''),
        reference: { ...route, url: list.routeUrlBase + route.theCragId },
      };
    }),
  ),
);

// Two ungraded routes give Infinity - Infinity, which is NaN, so they fall through to the name.
const byRank = (key: 'rank' | 'ydsRank') => (a: ListedRoute, b: ListedRoute) =>
  (a[key] ?? Number.POSITIVE_INFINITY) - (b[key] ?? Number.POSITIVE_INFINITY) || a.name.localeCompare(b.name);

/** Every route in the app, easiest first, whatever the crag. */
export const LISTED_ROUTES: readonly ListedRoute[] = [...guideRoutes, ...referenceRoutes].sort(byRank('rank'));

const listedById = new Map(LISTED_ROUTES.map((r) => [r.id, r]));
export const getListedRoute = (id: string): ListedRoute | undefined => listedById.get(id);

export const LISTED_ROUTE_COUNTS: ReadonlyMap<string, number> = LISTED_ROUTES.reduce(
  (counts, r) => counts.set(r.cragId, (counts.get(r.cragId) ?? 0) + 1),
  new Map<string, number>(),
);

/** Crags with at least one listed route. */
export const LISTED_CRAGS = CRAG_DIRECTORY.filter((c) => LISTED_ROUTE_COUNTS.has(c.id));

export const searchListedRoutes = createSearch(LISTED_ROUTES, (r) => {
  const crag = cragById.get(r.cragId);
  return {
    names: [r.name, ...(r.guide?.alternateNames ?? [])],
    gradeFr: r.guide?.gradeFr ?? r.reference?.gradeFr,
    places: [r.wallName, r.cragName, crag?.municipality, crag?.province, crag?.region, crag?.islandGroup],
    text: [r.guide?.description, r.guide?.firstAscent, r.guide?.equipper, r.reference?.gradeYds],
  };
});

/** Filters on what a reference route states. Stars, rope warnings and ticks are unknown, so they leave it out. */
function referenceMatches(r: ListedRoute, route: RegionalRoute, f: RouteFilter): boolean {
  if (f.minStars != null || f.ropeWarningOnly || f.tickStatus) return false;
  if (f.cragIds?.length && !f.cragIds.includes(r.cragId)) return false;
  if (f.bands?.length && !f.bands.includes(r.band)) return false;
  if (f.gradeFr != null && route.gradeFr !== f.gradeFr) return false;
  if (f.maxDraws != null && (route.bolts == null || route.bolts > f.maxDraws)) return false;
  if (f.multiPitchOnly && !route.pitchCount) return false;
  if (f.openProjectsOnly && !route.project) return false;
  return true;
}

export function findListedRoutes(f: RouteFilter, ctx: FilterContext = {}): SearchResult<ListedRoute> {
  const { items, similar } = f.query?.trim() ? searchListedRoutes(f.query) : { items: LISTED_ROUTES, similar: false };
  return {
    similar,
    items: items.filter((r) => (r.guide ? matchesFilter(r.guide, f, ctx) : !!r.reference && referenceMatches(r, r.reference, f))),
  };
}

export type RouteListItem =
  | { type: 'heading'; id: string; title: string; count: number }
  | { type: 'route'; id: string; route: ListedRoute };

/** Adds headings: walls for one crag, grades otherwise, and none for search results, which are ranked. */
export function withHeadings(routes: readonly ListedRoute[], f: RouteFilter, system: GradeSystem): RouteListItem[] {
  const row = (route: ListedRoute): RouteListItem => ({ type: 'route', id: route.id, route });
  if (f.query?.trim()) return routes.map(row);

  const rankKey = system === 'YDS' ? 'ydsRank' : 'rank';
  const sorted = system === 'YDS' ? [...routes].sort(byRank('ydsRank')) : routes;
  const byWall = f.cragIds?.length === 1;
  const groups = new Map<string, { title: string; routes: ListedRoute[] }>();
  for (const route of sorted) {
    const grade = byWall ? null : gradeHeading(route[rankKey]);
    const title = byWall ? route.wallName || 'All routes' : grade ? convertFrench(grade, system) : 'No exact grade';
    // Keyed by the shown grade: 6b and 6b+ are both AUS 20, and get one heading.
    const key = byWall ? route.wallId : title;
    const group = groups.get(key);
    if (group) group.routes.push(route);
    else groups.set(key, { title, routes: [route] });
  }
  const ordered = byWall ? WALL_ORDER.filter((id) => groups.has(id)) : [...groups.keys()];
  return ordered.flatMap((key) => {
    const group = groups.get(key)!;
    return [
      { type: 'heading' as const, id: `heading-${key}`, title: group.title, count: group.routes.length },
      ...group.routes.map(row),
    ];
  });
}

/** Walls in guidebook or source order, not by their easiest route. */
const WALL_ORDER: string[] = [
  ...new Set([...guideRoutes, ...referenceRoutes].map((r) => r.wallId)),
];

/** Grade text for a row; empty when the source gives none. */
export function referenceGrade(route: RegionalRoute, system: GradeSystem): string {
  return route.gradeFr || route.gradeYds ? regionalGradeLabel(route, system) : '';
}

/** "12 m · 5 bolts", with "Project" for an ungraded project. */
export const referenceSpecs = (route: RegionalRoute): string =>
  [regionalRouteSpecs(route), route.project ? 'Project' : ''].filter(Boolean).join(' · ');

/**
 * A name that means one climb at its crag. "Route 5" is on three Kiokong walls, so the wall is added;
 * two of the same name on one wall are numbered. Logging it again then finds the same personal climb.
 */
function personalName(listed: ListedRoute): string {
  const namesakes = referenceRoutes.filter((r) => r.cragId === listed.cragId && r.name === listed.name);
  if (namesakes.length < 2) return listed.name;
  const onWall = namesakes.filter((r) => r.wallId === listed.wallId);
  const number = onWall.length > 1 ? ` ${onWall.indexOf(listed) + 1}` : '';
  return `${listed.name}${number}${listed.wallName ? ` (${listed.wallName})` : ''}`;
}

/** What a personal climb is filled in with. Text only, so the entry never depends on the reference list. */
export function personalClimbFrom(id: string): { cragId: string; name: string; gradeText: string } | undefined {
  if (getRoute(id)) return undefined;
  const listed = getListedRoute(id);
  if (!listed?.reference) return undefined;
  const { gradeFr, gradeYds } = listed.reference;
  return { cragId: listed.cragId, name: personalName(listed), gradeText: gradeFr ?? gradeYds ?? '' };
}
