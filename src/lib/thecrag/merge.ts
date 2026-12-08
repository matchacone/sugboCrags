import type { DataSourceTag, Route } from '../../data/schema';

/** Sources whose core route fields must never be overwritten by an API sync. */
export const PROTECTED_SOURCES: DataSourceTag[] = ['crcc-2026', 'danao-routes-sheet'];

/** Core fields owned by the guidebook / official sheet. */
export const CORE_FIELDS = [
  'name', 'topoNumber', 'gradeFr', 'gradeSortIndex', 'quickdraws', 'quickdrawsDisplay',
  'pitches', 'pitchCount', 'isMultiPitch', 'status', 'lengthMeters', 'ropeWarning',
] as const;

/** Optional metadata theCrag may fill in when the local data has none. */
export interface TheCragRouteEnrichment {
  theCragRouteId: string;
  description?: string;
  stars?: 1 | 2 | 3 | 4 | 5;
  firstAscent?: string;
  equipper?: string;
}

export interface MergeResult {
  route: Route;
  changed: Array<keyof TheCragRouteEnrichment>;
}

/**
 * Non-destructive merge: only fills optional fields that are empty locally.
 * Never touches CORE_FIELDS. Adds 'thecrag-api' to sources when anything changed.
 */
export function mergeEnrichment(route: Route, e: TheCragRouteEnrichment): MergeResult {
  const next: Route = { ...route };
  const changed: Array<keyof TheCragRouteEnrichment> = [];
  const fill = <K extends keyof TheCragRouteEnrichment & keyof Route>(k: K) => {
    const v = e[k];
    if (v !== undefined && v !== '' && (next[k] === undefined || next[k] === '')) {
      (next as unknown as Record<string, unknown>)[k] = v;
      changed.push(k);
    }
  };
  fill('theCragRouteId');
  fill('description');
  fill('stars');
  fill('firstAscent');
  fill('equipper');
  if (changed.length && !next.sources.includes('thecrag-api')) next.sources = [...next.sources, 'thecrag-api'];
  return { route: next, changed };
}

/** True if a merged route kept every core field identical. */
export function coreFieldsUnchanged(before: Route, after: Route): boolean {
  return CORE_FIELDS.every((k) => JSON.stringify(before[k]) === JSON.stringify(after[k]));
}
