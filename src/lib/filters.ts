import type { Route } from '../data/schema';
import { gradeBand, type GradeBand } from './grades';

export interface RouteFilter {
  query?: string;
  cragIds?: string[];
  bands?: GradeBand[];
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
  sectorNameById?: Map<string, string>;
  cragNameById?: Map<string, string>;
}

const norm = (s: string) => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function filterRoutes(routes: Route[], f: RouteFilter, ctx: FilterContext = {}): Route[] {
  const q = f.query?.trim() ? norm(f.query.trim()) : '';
  const crags = f.cragIds?.length ? new Set(f.cragIds) : null;
  const bands = f.bands?.length ? new Set(f.bands) : null;

  return routes.filter((r) => {
    if (crags && !crags.has(r.cragId)) return false;
    if (bands && !bands.has(gradeBand(r.gradeFr))) return false;
    if (f.maxDraws != null && (r.quickdraws == null || r.quickdraws > f.maxDraws)) return false;
    if (f.multiPitchOnly && !r.isMultiPitch) return false;
    if (f.minStars != null && (r.stars ?? 0) < f.minStars) return false;
    if (f.openProjectsOnly && r.status !== 'open-project') return false;
    if (f.ropeWarningOnly && !r.ropeWarning) return false;
    if (f.tickStatus === 'sent' && !ctx.sentRouteIds?.has(r.id)) return false;
    if (f.tickStatus === 'unsent' && ctx.sentRouteIds?.has(r.id)) return false;
    if (f.tickStatus === 'project' && !ctx.projectRouteIds?.has(r.id)) return false;
    if (q) {
      const hay = [
        r.name,
        ...(r.alternateNames ?? []),
        r.description ?? '',
        r.firstAscent ?? '',
        r.equipper ?? '',
        ctx.sectorNameById?.get(r.sectorId) ?? '',
        ctx.cragNameById?.get(r.cragId) ?? '',
        r.gradeFr,
      ]
        .join(' ');
      if (!norm(hay).includes(q)) return false;
    }
    return true;
  });
}

/** Sort by grade (easiest first), Open projects last, then by name. */
export function sortByGrade(routes: Route[]): Route[] {
  return [...routes].sort((a, b) => {
    const ga = a.gradeSortIndex ?? Number.POSITIVE_INFINITY;
    const gb = b.gradeSortIndex ?? Number.POSITIVE_INFINITY;
    return ga - gb || a.name.localeCompare(b.name);
  });
}
