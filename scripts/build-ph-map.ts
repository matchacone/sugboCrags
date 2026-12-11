/**
 * Builds src/data/ph-map.json: the Philippines outline as SVG paths (SPEC §5.6).
 * Source: Natural Earth 1:10m admin-0 countries (public domain), cached in .cache/.
 * Run: npm run build:ph-map
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '..');
const CACHE = join(ROOT, '.cache/ne_10m_admin_0_countries.geojson');
const OUT = join(ROOT, 'src/data/ph-map.json');
const URL =
  'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_0_countries.geojson';

const VIEW_W = 1000;
const VIEW_H = 1400;
const MIN_LAT = 4.5;
const MAX_LAT = 21.2;
// Longitude span chosen so one unit is the same ground distance on both axes at ~12.5°N.
const MID_LNG = 121.8;
const LNG_SPAN = ((MAX_LAT - MIN_LAT) * (VIEW_W / VIEW_H)) / Math.cos((12.5 * Math.PI) / 180);
const MIN_LNG = round(MID_LNG - LNG_SPAN / 2, 2);
const MAX_LNG = round(MID_LNG + LNG_SPAN / 2, 2);

const TOLERANCE = 0.9; // simplification, in viewBox units (~1.2 km)
const MIN_AREA = 6; // drop islands smaller than this (viewBox units²)

type Pt = [number, number];

function round(n: number, d = 1): number {
  const f = 10 ** d;
  return Math.round(n * f) / f;
}

function project([lng, lat]: Pt): Pt {
  return [((lng - MIN_LNG) / (MAX_LNG - MIN_LNG)) * VIEW_W, ((MAX_LAT - lat) / (MAX_LAT - MIN_LAT)) * VIEW_H];
}

function area(ring: Pt[]): number {
  let a = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    a += (ring[j]![0] + ring[i]![0]) * (ring[j]![1] - ring[i]![1]);
  }
  return Math.abs(a / 2);
}

function segDist(p: Pt, a: Pt, b: Pt): number {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const len = dx * dx + dy * dy;
  const t = len ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len)) : 0;
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

/** Douglas–Peucker, iterative. */
function simplify(pts: Pt[], tol: number): Pt[] {
  if (pts.length < 4) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack: [number, number][] = [[0, pts.length - 1]];
  while (stack.length) {
    const [s, e] = stack.pop()!;
    let max = 0;
    let idx = -1;
    for (let i = s + 1; i < e; i++) {
      const d = segDist(pts[i]!, pts[s]!, pts[e]!);
      if (d > max) [max, idx] = [d, i];
    }
    if (max > tol && idx > 0) {
      keep[idx] = 1;
      stack.push([s, idx], [idx, e]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}

function toPath(ring: Pt[]): string {
  const p = ring.map(([x, y]) => `${round(x)} ${round(y)}`);
  return `M${p[0]}L${p.slice(1).join(' ')}Z`;
}

async function loadSource(): Promise<{ features: { properties: Record<string, unknown>; geometry: { type: string; coordinates: unknown } }[] }> {
  if (!existsSync(CACHE)) {
    console.log(`Fetching Natural Earth 1:10m countries → ${CACHE}`);
    const res = await fetch(URL);
    if (!res.ok) throw new Error(`Download failed: ${res.status}`);
    mkdirSync(join(ROOT, '.cache'), { recursive: true });
    writeFileSync(CACHE, Buffer.from(await res.arrayBuffer()));
  }
  return JSON.parse(readFileSync(CACHE, 'utf8'));
}

async function main() {
  const geo = await loadSource();
  const ph = geo.features.find((f) => f.properties.ADM0_A3 === 'PHL');
  if (!ph) throw new Error('Philippines (PHL) not found in source');
  const polygons = (ph.geometry.type === 'Polygon' ? [ph.geometry.coordinates] : ph.geometry.coordinates) as Pt[][][];

  const rings = polygons
    .map((poly) => poly[0]!.map(project)) // outer ring only; PH islands have no meaningful holes at this scale
    .filter((ring) => area(ring) >= MIN_AREA)
    .map((ring) => simplify(ring, TOLERANCE))
    .filter((ring) => ring.length >= 4)
    .sort((a, b) => area(b) - area(a));

  const out = {
    source: 'Natural Earth 1:10m admin-0 countries (public domain), built by scripts/build-ph-map.ts',
    viewBox: `0 0 ${VIEW_W} ${VIEW_H}`,
    bounds: { minLng: MIN_LNG, maxLng: MAX_LNG, minLat: MIN_LAT, maxLat: MAX_LAT },
    paths: rings.map(toPath),
  };
  const json = `${JSON.stringify(out, null, 2)}\n`;
  writeFileSync(OUT, json);
  console.log(`ph-map.json: ${out.paths.length} islands, ${(json.length / 1024).toFixed(1)} KB, lng ${MIN_LNG}–${MAX_LNG}`);
}

main().catch((e: unknown) => {
  console.error(e);
  process.exit(1);
});
