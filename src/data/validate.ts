import {
  ALL_ROUTES,
  ALL_SECTORS,
  COMMUNITY,
  CRAG_DIRECTORY,
  CRAGS,
  GRADE_CHART,
  GYMS,
  PH_MAP,
  PHILIPPINES,
  projectToPhMap,
  REGIONAL_ROUTES,
} from './index';
import type { RegionalRoutesFile } from './schema';
import { isIslandGroup, isPhRegion } from './regions';
import publishedRouteIds from './route-ids.json';

export interface ValidationResult {
  errors: string[];
  stats: Record<
    'crags' | 'sectors' | 'routes' | 'pitches' | 'gyms' | 'phCrags' | 'phGyms' | 'guidebooks' | 'directoryCrags' | 'mapPaths' | 'regionalRoutes',
    number
  >;
}

const STATUSES = new Set(['established', 'open-project', 'unconfirmed-grade']);
const GYM_STATUS = new Set(['open', 'coming-soon', 'unverified', 'closed']);
const CONFIDENCE = new Set(['high', 'medium', 'low']);
const inPH = (lat: number, lng: number) => lat > 4 && lat < 21.5 && lng > 116 && lng < 127;

/**
 * Ticks and the logbook point at routes by ID, so a published ID is permanent (SPEC §5.9):
 * `route-ids.json` lists them all, and only ever grows.
 */
export function checkRouteIds(published: readonly string[], bundled: readonly string[]): string[] {
  const inData = new Set(bundled);
  const registered = new Set<string>();
  const errors: string[] = [];
  for (const id of published) {
    if (registered.has(id)) errors.push(`Route id ${id} is registered twice in route-ids.json`);
    else if (!inData.has(id)) errors.push(`Route id ${id} is published but not in the data: ids are permanent, restore it`);
    registered.add(id);
  }
  for (const id of bundled) {
    if (!registered.has(id)) errors.push(`Route id ${id} is not registered: append it to src/data/route-ids.json`);
  }
  return errors;
}

// Anything else (descriptions, stars, ascents) is deliberately left out of the bundle.
const REGIONAL_ROUTE_FIELDS = new Set(['theCragId', 'name', 'gradeFr', 'gradeYds', 'lengthMeters', 'bolts', 'pitchCount', 'project']);

/** Reference route lists for overview crags (SPEC §5.6.1). */
export function checkRegionalRoutes(file: RegionalRoutesFile, overviewCragIds: ReadonlySet<string>): string[] {
  const errors: string[] = [];
  const seen = new Set<string>();
  const once = (id: string, what: string) => {
    if (seen.has(id)) errors.push(`regional-routes: duplicate ${what} ${id}`);
    seen.add(id);
  };
  const inRange = (n: number | undefined, min: number, max: number) =>
    n === undefined || (Number.isInteger(n) && n >= min && n <= max);
  if (file.source !== 'theCrag') errors.push('regional-routes: bad source');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(file.retrieved)) errors.push('regional-routes: bad retrieved date');
  for (const c of file.crags) {
    once(c.cragId, 'crag');
    if (!overviewCragIds.has(c.cragId)) errors.push(`regional-routes: ${c.cragId} is not an overview crag`);
    for (const url of [c.theCragUrl, c.routeUrlBase]) {
      if (!url.startsWith('https://www.thecrag.com/')) errors.push(`regional-routes: ${c.cragId} has a bad theCrag link`);
    }
    if (!c.routeUrlBase.endsWith('/route/')) errors.push(`regional-routes: ${c.cragId} has a bad route link base`);
    if (!c.walls.length) errors.push(`regional-routes: ${c.cragId} has no walls`);
    for (const w of c.walls) {
      once(w.id, 'wall');
      if (!w.name.trim() || !w.routes.length) errors.push(`regional-routes: ${w.id} has no name or no routes`);
      for (const r of w.routes) {
        const at = `regional-routes: ${w.id} route ${r.theCragId}`;
        once(r.theCragId, 'route');
        if (!/^\d+$/.test(r.theCragId)) errors.push(`${at}: bad theCrag id`);
        for (const key of Object.keys(r)) if (!REGIONAL_ROUTE_FIELDS.has(key)) errors.push(`${at}: unexpected field ${key}`);
        if (!r.name.trim()) errors.push(`${at}: no name`);
        if (r.gradeFr !== undefined && !/^[3-9][abc]?\+?(\/([3-9]?[abc]\+?|\+))?$/.test(r.gradeFr)) errors.push(`${at}: bad French grade ${r.gradeFr}`);
        if (r.gradeYds !== undefined && !/^5\.\d{1,2}([a-d](\/[a-d])?)?$/.test(r.gradeYds)) errors.push(`${at}: bad YDS grade ${r.gradeYds}`);
        if (!inRange(r.lengthMeters, 3, 400)) errors.push(`${at}: odd length ${r.lengthMeters}`);
        if (!inRange(r.bolts, 1, 100)) errors.push(`${at}: odd bolt count ${r.bolts}`);
        if (!inRange(r.pitchCount, 2, 20)) errors.push(`${at}: odd pitch count ${r.pitchCount}`);
      }
    }
  }
  return errors;
}

/** Pure validation of all bundled data (used by scripts/validate-data.ts and tests). */
export function validateAll(): ValidationResult {
  const errors: string[] = [];
  const err = (m: string) => errors.push(m);
  const ids = new Set<string>();
  const unique = (id: string, what: string) => {
    if (ids.has(id)) err(`Duplicate id ${id} (${what})`);
    ids.add(id);
  };
  const gradeKnown = new Set([...GRADE_CHART.rows.map((r) => r.fr), ...Object.keys(GRADE_CHART.specialGrades), 'Open', '-']);

  for (const c of CRAGS) {
    unique(c.id, 'crag');
    if (!inPH(c.coordinates.lat, c.coordinates.lng)) err(`${c.id}: coordinates outside the Philippines`);
    for (const s of c.sectors) {
      unique(s.id, 'sector');
      if (s.cragId !== c.id) err(`${s.id}: cragId ${s.cragId} ≠ ${c.id}`);
      if (c.dataCompleteness === 'full-guidebook') {
        // CRCC topos number routes per sector: 1..n with no gaps.
        const nums = s.routes.map((r) => r.topoNumber).sort((a, b) => a - b);
        nums.forEach((n, i) => {
          if (n !== i + 1) err(`${s.id}: topo numbers not contiguous at ${n} (expected ${i + 1})`);
        });
      }
      for (const r of s.routes) {
        unique(r.id, 'route');
        if (r.sectorId !== s.id || r.cragId !== c.id) err(`${r.id}: wrong sector/crag reference`);
        if (!STATUSES.has(r.status)) err(`${r.id}: bad status ${r.status}`);
        if (!gradeKnown.has(r.gradeFr)) err(`${r.id}: unknown grade ${r.gradeFr}`);
        if (r.isMultiPitch && r.pitches && r.pitches.length < 2) err(`${r.id}: multi-pitch with <2 pitches`);
        if (r.pitches) for (const p of r.pitches) if (!gradeKnown.has(p.gradeFr)) err(`${r.id} ${p.pitchLabel}: unknown grade ${p.gradeFr}`);
        if (!r.sources?.length) err(`${r.id}: no sources`);
      }
    }
  }

  // Danao's official sheet numbers routes across the whole crag: 1..n with no gaps.
  for (const c of CRAGS.filter((x) => x.dataCompleteness !== 'full-guidebook')) {
    const nums = c.sectors.flatMap((s) => s.routes.map((r) => r.topoNumber)).sort((a, b) => a - b);
    nums.forEach((n, i) => {
      if (n !== i + 1) err(`${c.id}: crag-wide route numbers not contiguous at ${n} (expected ${i + 1})`);
    });
  }

  for (const g of GYMS.gyms) {
    unique(g.id, 'gym');
    if (!GYM_STATUS.has(g.status)) err(`${g.id}: bad status`);
    if (!g.sources.length) err(`${g.id}: no sources`);
    if (!g.approxLocation || !inPH(g.approxLocation.lat, g.approxLocation.lng)) err(`${g.id}: missing/invalid approxLocation`);
  }

  errors.push(...checkRouteIds(publishedRouteIds, ALL_ROUTES.map((r) => r.id)));

  if (PH_MAP.regions.length !== 18) err(`ph-map: expected 18 regions, got ${PH_MAP.regions.length}`);
  if (!PH_MAP.paths.length) err('ph-map: paths empty');
  const regionNames = new Set(PH_MAP.regions.map((r) => r.name));
  for (const r of PH_MAP.regions) {
    if (!isPhRegion(r.name)) err(`ph-map ${r.id}: unknown region "${r.name}"`);
    if (!r.path) err(`ph-map ${r.id}: empty path`);
    if (r.bbox.minX >= r.bbox.maxX || r.bbox.minY >= r.bbox.maxY) err(`ph-map ${r.id}: invalid bbox`);
  }

  for (const c of PHILIPPINES.crags) {
    unique(c.id, 'ph crag');
    if (!c.sources.length) err(`${c.id}: no sources`);
    if (!CONFIDENCE.has(c.confidence)) err(`${c.id}: bad confidence`);
    if (!c.approxLocation || !inPH(c.approxLocation.lat, c.approxLocation.lng)) err(`${c.id}: missing/invalid approxLocation`);
    if (!isPhRegion(c.region)) err(`${c.id}: unknown region "${c.region}" (see src/data/regions.ts)`);
    if (!regionNames.has(c.region)) err(`${c.id}: unknown PH_MAP region "${c.region}"`);
  }
  for (const g of PHILIPPINES.gyms) {
    if (!isPhRegion(g.region)) err(`${g.id}: unknown region "${g.region}" (see src/data/regions.ts)`);
    unique(g.id, 'ph gym');
    if (!g.sources.length) err(`${g.id}: no sources`);
    if (!GYM_STATUS.has(g.status)) err(`${g.id}: bad status`);
    if (!g.approxLocation || !inPH(g.approxLocation.lat, g.approxLocation.lng)) err(`${g.id}: missing/invalid approxLocation`);
    if (!regionNames.has(g.region)) err(`${g.id}: unknown PH_MAP region ${g.region}`);
  }
  for (const b of PHILIPPINES.guidebooks) {
    unique(b.id, 'guidebook');
    if (!b.sources.length) err(`${b.id}: no sources`);
    for (const r of b.regionsCovered) {
      if (!isPhRegion(r) && !isIslandGroup(r)) err(`${b.id}: unknown region "${r}"`);
    }
  }

  const overviewIds = new Set(CRAG_DIRECTORY.filter((c) => c.kind === 'overview').map((c) => c.id));
  errors.push(...checkRegionalRoutes(REGIONAL_ROUTES, overviewIds));

  // Philippines map and directory (SPEC §5.6).
  if (!PH_MAP.paths.length) err('ph-map.json: no outline paths (run npm run build:ph-map)');
  const [, , mapW, mapH] = PH_MAP.viewBox.split(' ').map(Number) as [number, number, number, number];
  const dirIds = new Set<string>();
  for (const c of CRAG_DIRECTORY) {
    if (dirIds.has(c.id)) err(`directory: duplicate crag id ${c.id}`);
    dirIds.add(c.id);
    const { x, y } = projectToPhMap(c.approxLocation.lat, c.approxLocation.lng);
    if (x < 0 || x > mapW || y < 0 || y > mapH) err(`${c.id}: pin falls outside the Philippines map`);
  }
  for (const e of COMMUNITY.emergencyContacts) {
    if (e.phone && !/^\+?[0-9 ()-]{7,}$/.test(e.phone)) err(`emergency ${e.id}: odd phone ${e.phone}`);
  }

  return {
    errors,
    stats: {
      crags: CRAGS.length,
      sectors: ALL_SECTORS.length,
      routes: ALL_ROUTES.length,
      pitches: ALL_ROUTES.reduce((n, r) => n + (r.pitches?.length ?? 1), 0),
      gyms: GYMS.gyms.length,
      phCrags: PHILIPPINES.crags.length,
      phGyms: PHILIPPINES.gyms.length,
      guidebooks: PHILIPPINES.guidebooks.length,
      directoryCrags: CRAG_DIRECTORY.length,
      mapPaths: PH_MAP.paths.length,
      regionalRoutes: REGIONAL_ROUTES.crags.flatMap((c) => c.walls).reduce((n, w) => n + w.routes.length, 0),
    },
  };
}
