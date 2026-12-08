import { GRADE_CHART } from '../data';
import type { GradeSystem } from '../data/schema';

export type GradeBand = 'beginner' | 'intermediate' | 'advanced' | 'elite' | 'open';

const rowByFr = new Map(GRADE_CHART.rows.map((r) => [r.fr, r]));

function lookup(gradeFr: string) {
  return rowByFr.get(gradeFr) ?? GRADE_CHART.specialGrades[gradeFr];
}

/** Display a French grade in the chosen system. Unknown grades pass through unchanged. */
export function formatGrade(gradeFr: string, system: GradeSystem): string {
  if (system === 'FR' || gradeFr === 'Open' || gradeFr === '-' || gradeFr === '') return gradeFr;
  const entry = lookup(gradeFr);
  if (!entry) return gradeFr;
  const key = system.toLowerCase() as 'yds' | 'uiaa' | 'aus';
  return entry[key] ?? gradeFr;
}

/** Difficulty band used for grade pill colour. Text always carries the grade too. */
const UNGRADED = new Set(['Open', '-', '', '?']);

export function gradeBand(gradeFr: string): GradeBand {
  if (UNGRADED.has(gradeFr)) return 'open';
  const entry = lookup(gradeFr);
  return entry?.band ?? 'open';
}

/** Sort index for a French grade, or null for Open / unknown. */
export function gradeSortIndex(gradeFr: string): number | null {
  if (UNGRADED.has(gradeFr)) return null;
  return lookup(gradeFr)?.sortIndex ?? null;
}

export const GRADE_SYSTEMS: GradeSystem[] = ['FR', 'YDS', 'UIAA', 'AUS'];

export const GRADE_BANDS: { band: Exclude<GradeBand, 'open'>; label: string }[] = [
  { band: 'beginner', label: 'Up to 5c' },
  { band: 'intermediate', label: '6a–6c+' },
  { band: 'advanced', label: '7a–7c+' },
  { band: 'elite', label: '8a and up' },
];
