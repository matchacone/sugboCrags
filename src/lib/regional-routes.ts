import { GRADE_CHART } from '../data';
import type { GradeSystem, RegionalRoute, RegionalRouteList } from '../data/schema';
import { formatGrade, gradeSortIndex } from './grades';

const frByYds = new Map(GRADE_CHART.rows.map((r) => [r.yds, r.fr]));

/** A French grade for ordering: the source's own, or the chart's match for its YDS grade. */
export const frenchOf = (route: RegionalRoute): string | undefined => route.gradeFr ?? frByYds.get(route.gradeYds ?? '');

/** The same when YDS is shown: the source's own YDS grade comes first, as it does on the row. */
export const frenchOfYds = (route: RegionalRoute): string | undefined => frByYds.get(route.gradeYds ?? '') ?? route.gradeFr;

/** A French grade in the chosen system. One the chart cannot convert is marked "FR", never left ambiguous. */
export function convertFrench(gradeFr: string, system: GradeSystem): string {
  if (system === 'FR') return gradeFr;
  return gradeSortIndex(gradeFr) === null ? `FR ${gradeFr}` : formatGrade(gradeFr, system);
}

/** The source's own grade in the chosen system, converted only when it gives no grade in that system. */
export function regionalGradeLabel(route: RegionalRoute, system: GradeSystem): string {
  if (system === 'YDS' && route.gradeYds) return route.gradeYds;
  const french = frenchOf(route);
  if (french) return convertFrench(french, system);
  if (route.gradeYds) return route.gradeYds;
  return route.project ? 'Project' : 'Grade not listed';
}

/** Orders French grades the chart does not list (4c, 5+, 7c/c+) as well as those it does. */
export function frenchRank(grade: string): number | null {
  const m = grade.match(/^(\d)([abc])?(\+)?(\/)?/);
  if (!m) return null;
  const letter = m[2] ? 'abc'.indexOf(m[2]) * 2 : m[3] ? 4 : 0;
  return Number(m[1]) * 10 + letter + (m[3] ? 1 : 0) + (m[4] ? 0.5 : 0);
}

/** Easiest and hardest listed grades in French, or null when nothing is graded. */
export function regionalGradeRange(list: RegionalRouteList): { min: string; max: string } | null {
  const graded = list.walls
    .flatMap((w) => w.routes)
    .map(frenchOf)
    .flatMap((fr) => {
      const rank = fr ? frenchRank(fr) : null;
      return fr && rank !== null ? [{ fr, rank }] : [];
    })
    .sort((a, b) => a.rank - b.rank);
  const first = graded[0];
  const last = graded[graded.length - 1];
  return first && last ? { min: first.fr, max: last.fr } : null;
}

/** "20 m · 11 bolts", or an empty string when the source gives neither. */
export function regionalRouteSpecs(route: RegionalRoute): string {
  return [
    route.lengthMeters ? `${route.lengthMeters} m` : null,
    route.pitchCount ? `${route.pitchCount} pitches` : null,
    route.bolts ? `${route.bolts} ${route.bolts === 1 ? 'bolt' : 'bolts'}` : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

export const countRegionalRoutes = (list: RegionalRouteList): number =>
  list.walls.reduce((n, w) => n + w.routes.length, 0);
