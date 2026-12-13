import { ALL_ROUTES, ALL_SECTORS, COMMUNITY, CRAGS, GRADE_CHART, GYMS, PH_MAP, PHILIPPINES } from './index';

export interface ValidationResult {
  errors: string[];
  stats: Record<'crags' | 'sectors' | 'routes' | 'pitches' | 'gyms' | 'phCrags' | 'phGyms' | 'guidebooks', number>;
}

const STATUSES = new Set(['established', 'open-project', 'unconfirmed-grade']);
const GYM_STATUS = new Set(['open', 'coming-soon', 'unverified', 'closed']);
const CONFIDENCE = new Set(['high', 'medium', 'low']);
const inPH = (lat: number, lng: number) => lat > 4 && lat < 21.5 && lng > 116 && lng < 127;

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

  if (PH_MAP.regions.length !== 18) err(`ph-map: expected 18 regions, got ${PH_MAP.regions.length}`);
  if (!PH_MAP.paths.length) err('ph-map: paths empty');
  const regionNames = new Set(PH_MAP.regions.map((r) => r.name));
  for (const r of PH_MAP.regions) {
    if (!r.path) err(`ph-map ${r.id}: empty path`);
    if (r.bbox.minX >= r.bbox.maxX || r.bbox.minY >= r.bbox.maxY) err(`ph-map ${r.id}: invalid bbox`);
  }

  for (const c of PHILIPPINES.crags) {
    unique(c.id, 'ph crag');
    if (!c.sources.length) err(`${c.id}: no sources`);
    if (!CONFIDENCE.has(c.confidence)) err(`${c.id}: bad confidence`);
    if (!c.approxLocation || !inPH(c.approxLocation.lat, c.approxLocation.lng)) err(`${c.id}: missing/invalid approxLocation`);
    if (!regionNames.has(c.region)) err(`${c.id}: unknown PH_MAP region ${c.region}`);
  }
  for (const g of PHILIPPINES.gyms) {
    unique(g.id, 'ph gym');
    if (!g.sources.length) err(`${g.id}: no sources`);
    if (!GYM_STATUS.has(g.status)) err(`${g.id}: bad status`);
    if (!g.approxLocation || !inPH(g.approxLocation.lat, g.approxLocation.lng)) err(`${g.id}: missing/invalid approxLocation`);
    if (!regionNames.has(g.region)) err(`${g.id}: unknown PH_MAP region ${g.region}`);
  }
  for (const b of PHILIPPINES.guidebooks) {
    unique(b.id, 'guidebook');
    if (!b.sources.length) err(`${b.id}: no sources`);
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
    },
  };
}
