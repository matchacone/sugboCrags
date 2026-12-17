import { ALL_ROUTES, getCrag, getSector } from '../data';
import type { Route } from '../data/schema';
import { gradeBand, type GradeBand } from './grades';
import { createSearch, type SearchResult } from './search';

export interface RouteFilter {
  query?: string;
  cragIds?: string[];
  bands?: GradeBand[];
  /** Exact source grade, including open and ungraded values. */
  gradeFr?: string;
  maxDraws?: number;
  multiPitchOnly?: boolean;
  minStars?: number;
  openProjectsOnly?: boolean;
  ropeWarningOnly?: boolean;
  /** 'sent' = has a non-project tick; 'unsent' = none; 'project' = marked project */
  tickStatus?: 'sent' | 'unsent' | 'project';
}

export interface FilterContext {
  sentRouteIds?: Set<string>;
  projectRouteIds?: Set<string>;
}

type RouteSearch = (query: string) => SearchResult<Route>;
const searchByList = new WeakMap<readonly Route[], RouteSearch>();

/** The text search for a list of routes, indexed the first time that list is searched. */
export function routeSearch(routes: readonly Route[]): RouteSearch {
  let search = searchByList.get(routes);
  if (!search) {
    search = createSearch(routes, (r) => {
      const crag = getCrag(r.cragId);
      return {
        names: [r.name, ...(r.alternateNames ?? [])],
        gradeFr: r.gradeFr,
        places: [getSector(r.sectorId)?.name, crag?.name, crag?.municipality],
        text: [r.description, r.firstAscent, r.equipper],
      };
    });
    searchByList.set(routes, search);
  }
  return search;
}

/** Text first, then the other filters, so "similar" means the name was not found in the whole list. */
export function findRoutes(routes: Route[], f: RouteFilter, ctx: FilterContext = {}): SearchResult<Route> {
  const crags = f.cragIds?.length ? new Set(f.cragIds) : null;
  const bands = f.bands?.length ? new Set(f.bands) : null;
  const { items, similar } = f.query?.trim() ? routeSearch(routes)(f.query) : { items: routes, similar: false };

  return {
    similar,
    items: items.filter((r) => {
      if (crags && !crags.has(r.cragId)) return false;
      if (bands && !bands.has(gradeBand(r.gradeFr))) return false;
      if (f.gradeFr != null && r.gradeFr !== f.gradeFr) return false;
      if (f.maxDraws != null && (r.quickdraws == null || r.quickdraws > f.maxDraws)) return false;
      if (f.multiPitchOnly && !r.isMultiPitch) return false;
      if (f.minStars != null && (r.stars ?? 0) < f.minStars) return false;
      if (f.openProjectsOnly && r.status !== 'open-project') return false;
      if (f.ropeWarningOnly && !r.ropeWarning) return false;
      if (f.tickStatus === 'sent' && !ctx.sentRouteIds?.has(r.id)) return false;
      if (f.tickStatus === 'unsent' && ctx.sentRouteIds?.has(r.id)) return false;
      if (f.tickStatus === 'project' && !ctx.projectRouteIds?.has(r.id)) return false;
      return true;
    }),
  };
}

export const filterRoutes = (routes: Route[], f: RouteFilter, ctx?: FilterContext): Route[] =>
  findRoutes(routes, f, ctx).items;

/** Sort by grade (easiest first), Open projects last, then by name. */
export function sortByGrade(routes: Route[]): Route[] {
  return [...routes].sort((a, b) => {
    const ga = a.gradeSortIndex ?? Number.POSITIVE_INFINITY;
    const gb = b.gradeSortIndex ?? Number.POSITIVE_INFINITY;
    return ga - gb || a.name.localeCompare(b.name);
  });
}

/** Every route, easiest first. One shared list, so it is indexed for search once. */
export const ROUTES_BY_GRADE: Route[] = sortByGrade(ALL_ROUTES);
