/**
 * Build-time generator for src/data/ph-map.json.
 * 1. Fetches MIT-licensed medium-resolution PSA/PSGC Philippine region boundaries
 *    from faeldon/philippines-json-maps (medres/country.0.01.json).
 * 2. Fetches OpenStreetMap highway network (motorway, trunk, primary, secondary)
 *    for the Philippines via Overpass API and stitches connected ways by shared OSM node IDs
 *    into continuous offline SVG paths.
 * 3. Projects everything into the 1000x1400 SVG viewBox used by projectToPhMap(),
 *    simplifies rings/polylines cleanly, and writes compact offline SVG paths.
 *
 * Run: npm run build:ph-map
 */
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const REGIONS_SOURCE_URL =
  'https://raw.githubusercontent.com/faeldon/philippines-json-maps/master/latest/geojson/country/medres/country.0.01.json';
const OVERPASS_ENDPOINTS = [
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass-api.de/api/interpreter',
];

const VIEWBOX_W = 1000;
const VIEWBOX_H = 1400;
const BOUNDS = {
  minLng: 116.8,
  maxLng: 126.8,
  minLat: 4.5,
  maxLat: 21.2,
};

const COAST_EPSILON = 0.35;
const MIN_RING_AREA = 0.4;
const ROAD_MAJOR_EPSILON = 0.22;
const ROAD_SECONDARY_EPSILON = 0.28;

interface RegionMeta {
  id: string;
  name: string;
  shortName: string;
  islandGroup: 'Luzon' | 'Visayas' | 'Mindanao';
}

const REGION_BY_PSGC: Record<number, RegionMeta> = {
  100000000: { id: 'ilocos', name: 'Ilocos Region', shortName: 'Ilocos', islandGroup: 'Luzon' },
  200000000: { id: 'cagayan-valley', name: 'Cagayan Valley', shortName: 'Cagayan', islandGroup: 'Luzon' },
  300000000: { id: 'central-luzon', name: 'Central Luzon', shortName: 'C. Luzon', islandGroup: 'Luzon' },
  400000000: { id: 'calabarzon', name: 'CALABARZON', shortName: 'CALABARZON', islandGroup: 'Luzon' },
  500000000: { id: 'bicol', name: 'Bicol Region', shortName: 'Bicol', islandGroup: 'Luzon' },
  600000000: { id: 'western-visayas', name: 'Western Visayas', shortName: 'W. Visayas', islandGroup: 'Visayas' },
  700000000: { id: 'central-visayas', name: 'Central Visayas', shortName: 'Cebu · C. Visayas', islandGroup: 'Visayas' },
  800000000: { id: 'eastern-visayas', name: 'Eastern Visayas', shortName: 'E. Visayas', islandGroup: 'Visayas' },
  900000000: { id: 'zamboanga', name: 'Zamboanga Peninsula', shortName: 'Zamboanga', islandGroup: 'Mindanao' },
  1000000000: { id: 'northern-mindanao', name: 'Northern Mindanao', shortName: 'N. Mindanao', islandGroup: 'Mindanao' },
  1100000000: { id: 'davao', name: 'Davao Region', shortName: 'Davao', islandGroup: 'Mindanao' },
  1200000000: { id: 'soccsksargen', name: 'SOCCSKSARGEN', shortName: 'SOCCSKSARGEN', islandGroup: 'Mindanao' },
  1300000000: { id: 'ncr', name: 'NCR', shortName: 'NCR', islandGroup: 'Luzon' },
  1400000000: { id: 'car', name: 'Cordillera Administrative Region', shortName: 'CAR', islandGroup: 'Luzon' },
  1600000000: { id: 'caraga', name: 'Caraga', shortName: 'Caraga', islandGroup: 'Mindanao' },
  1700000000: { id: 'mimaropa', name: 'MIMAROPA', shortName: 'MIMAROPA', islandGroup: 'Luzon' },
  1800000000: { id: 'nir', name: 'Negros Island Region', shortName: 'Negros', islandGroup: 'Visayas' },
  1900000000: { id: 'barmm', name: 'BARMM', shortName: 'BARMM', islandGroup: 'Mindanao' },
};

type Point = [number, number];

interface GeoFeature {
  properties: { adm1_psgc: number; adm1_en: string };
  geometry:
    | { type: 'Polygon'; coordinates: Point[][] }
    | { type: 'MultiPolygon'; coordinates: Point[][][] };
}

interface OverpassWay {
  type: 'way';
  id: number;
  nodes?: number[];
  geometry?: { lat: number; lon: number }[];
  tags?: { highway?: string };
}

function project(lng: number, lat: number): Point {
  return [
    ((lng - BOUNDS.minLng) / (BOUNDS.maxLng - BOUNDS.minLng)) * VIEWBOX_W,
    ((BOUNDS.maxLat - lat) / (BOUNDS.maxLat - BOUNDS.minLat)) * VIEWBOX_H,
  ];
}

function ringArea(pts: Point[]): number {
  let area = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    if (a && b) area += a[0] * b[1] - b[0] * a[1];
  }
  return Math.abs(area) / 2;
}

function douglasPeucker(pts: Point[], eps: number): Point[] {
  if (pts.length <= 2) return pts;
  const first = pts[0];
  const last = pts[pts.length - 1];
  if (!first || !last) return pts;

  const dx = last[0] - first[0];
  const dy = last[1] - first[1];
  const lenSq = dx * dx + dy * dy;

  let maxD = 0;
  let idx = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i];
    if (!p) continue;
    const d =
      lenSq === 0
        ? Math.hypot(p[0] - first[0], p[1] - first[1])
        : Math.abs(dy * p[0] - dx * p[1] + last[0] * first[1] - last[1] * first[0]) / Math.sqrt(lenSq);
    if (d > maxD) {
      maxD = d;
      idx = i;
    }
  }

  if (maxD > eps) {
    const left = douglasPeucker(pts.slice(0, idx + 1), eps);
    const right = douglasPeucker(pts.slice(idx), eps);
    return [...left.slice(0, -1), ...right];
  }
  return [first, last];
}

const round1 = (n: number) => Math.round(n * 10) / 10;
const round2 = (n: number) => Math.round(n * 100) / 100;

interface ParsedWay {
  nodes: number[];
  pts: Point[];
}

interface RoadChain {
  nodes: number[];
  pts: Point[];
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function queryOverpass(query: string): Promise<OverpassWay[]> {
  let lastError: Error | null = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt > 0) await sleep(2000);
    for (const endpoint of OVERPASS_ENDPOINTS) {
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            'User-Agent': 'SugboCragsMapBuilder/1.0',
          },
          body: `data=${encodeURIComponent(query)}`,
        });
        if (!res.ok) {
          lastError = new Error(`Overpass ${endpoint} returned HTTP ${res.status}`);
          continue;
        }
        const text = await res.text();
        if (!text.trim().startsWith('{')) {
          lastError = new Error(`Overpass ${endpoint} returned non-JSON response: ${text.slice(0, 120)}`);
          continue;
        }
        const json = JSON.parse(text) as { elements?: OverpassWay[] };
        if (!Array.isArray(json.elements)) {
          lastError = new Error(`Overpass ${endpoint} returned missing elements`);
          continue;
        }
        return json.elements;
      } catch (err) {
        lastError = err instanceof Error ? err : new Error(String(err));
      }
      console.warn(`Overpass fallback from ${endpoint}: ${lastError?.message}`);
    }
  }
  throw lastError ?? new Error('All Overpass endpoints failed');
}

function isInsidePhilippines(lat: number, lon: number): boolean {
  if (lat < BOUNDS.minLat || lat > BOUNDS.maxLat || lon < BOUNDS.minLng || lon > BOUNDS.maxLng) {
    return false;
  }
  // Exclude Sabah/Borneo (SW), Taiwan (N), and Sulawesi/Indonesia (S)
  if (lon < 118.6 && lat < 7.8) return false;
  if (lat > 20.9) return false;
  if (lat < 5.0 && lon > 125.0) return false;
  return true;
}

function toParsedWays(elements: OverpassWay[]): ParsedWay[] {
  const out: ParsedWay[] = [];
  for (const el of elements) {
    if (
      el.type !== 'way' ||
      !el.nodes ||
      !el.geometry ||
      el.nodes.length < 2 ||
      el.geometry.length !== el.nodes.length
    ) {
      continue;
    }
    const first = el.geometry[0];
    if (!first || !isInsidePhilippines(first.lat, first.lon)) continue;
    out.push({
      nodes: el.nodes,
      pts: el.geometry.map((g) => project(g.lon, g.lat)),
    });
  }
  return out;
}

function mergeWays(ways: ParsedWay[]): RoadChain[] {
  const chains: (RoadChain | null)[] = [];
  const byEnd = new Map<number, Set<number>>();

  const addEnd = (nid: number, idx: number) => {
    let set = byEnd.get(nid);
    if (!set) {
      set = new Set();
      byEnd.set(nid, set);
    }
    set.add(idx);
  };
  const remEnd = (nid: number, idx: number) => {
    byEnd.get(nid)?.delete(idx);
  };

  for (const w of ways) {
    let nodes = w.nodes.slice();
    let pts = w.pts.slice();

    const tryAttach = (endNode: number, isStart: boolean): boolean => {
      const set = byEnd.get(endNode);
      if (!set || set.size === 0) return false;
      const firstMatch = set.values().next();
      if (firstMatch.done) return false;
      const cIdx = firstMatch.value;
      const c = chains[cIdx];
      if (!c) return false;

      const cStart = c.nodes[0]!;
      const cEnd = c.nodes[c.nodes.length - 1]!;
      remEnd(cStart, cIdx);
      remEnd(cEnd, cIdx);
      chains[cIdx] = null;

      if (isStart) {
        if (cEnd === endNode) {
          nodes = [...c.nodes.slice(0, -1), ...nodes];
          pts = [...c.pts.slice(0, -1), ...pts];
        } else {
          nodes = [...c.nodes.slice().reverse().slice(0, -1), ...nodes];
          pts = [...c.pts.slice().reverse().slice(0, -1), ...pts];
        }
      } else {
        if (cStart === endNode) {
          nodes = [...nodes.slice(0, -1), ...c.nodes];
          pts = [...pts.slice(0, -1), ...c.pts];
        } else {
          nodes = [...nodes.slice(0, -1), ...c.nodes.slice().reverse()];
          pts = [...pts.slice(0, -1), ...c.pts.slice().reverse()];
        }
      }
      return true;
    };

    while (nodes[0] !== undefined && tryAttach(nodes[0], true)) {}
    while (nodes[nodes.length - 1] !== undefined && tryAttach(nodes[nodes.length - 1]!, false)) {}

    const idx = chains.length;
    chains.push({ nodes, pts });
    if (nodes[0] !== undefined) addEnd(nodes[0], idx);
    if (nodes[nodes.length - 1] !== undefined) addEnd(nodes[nodes.length - 1]!, idx);
  }

  return chains.filter((c): c is RoadChain => c !== null);
}

function chainLength(pts: Point[]): number {
  let len = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    if (a && b) len += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  return len;
}

function chainsToSvgPaths(
  chains: RoadChain[],
  epsilon: number,
  nodeDegree: Map<number, number>,
): string[] {
  const paths: string[] = [];
  for (const chain of chains) {
    const simplified = douglasPeucker(chain.pts, epsilon);
    if (simplified.length < 2) continue;

    const startDeg = nodeDegree.get(chain.nodes[0]!) ?? 0;
    const endDeg = nodeDegree.get(chain.nodes[chain.nodes.length - 1]!) ?? 0;
    // Never drop a connector or bridge between intersections; only drop tiny isolated stubs.
    if (startDeg <= 1 && endDeg <= 1 && chainLength(simplified) < 0.4) {
      continue;
    }

    paths.push(
      'M' + simplified.map(([x, y]) => `${round2(x)},${round2(y)}`).join('L'),
    );
  }
  return paths;
}

async function buildRoads(): Promise<{ source: string; major: string; secondary: string; count: number }> {
  const majorQuery =
    '[out:json][timeout:90];way["highway"~"^(motorway|trunk|primary)$"](4.5,116.8,20.9,126.8);out body geom;';
  // Split secondary into 4 regional boxes so Overpass stays fast & reliable
  const secondaryBoxes = [
    '(15.4,119.5,20.9,122.6)', // Northern Luzon
    '(12.2,119.8,15.4,124.5)', // Central/South Luzon + Bicol + Mindoro
    '(9.0,117.0,12.8,125.8)',  // Visayas + Palawan
    '(5.0,119.5,10.5,126.8)',  // Mindanao + Sulu
  ];

  const majorWays = toParsedWays(await queryOverpass(majorQuery));
  const secondaryById = new Map<number, OverpassWay>();
  for (const box of secondaryBoxes) {
    await sleep(1200);
    const els = await queryOverpass(
      `[out:json][timeout:90];way["highway"="secondary"]${box};out body geom;`,
    );
    for (const el of els) secondaryById.set(el.id, el);
  }
  const secondaryWays = toParsedWays([...secondaryById.values()]);

  // Count node degrees across all fetched ways so intersections are preserved.
  const nodeDegree = new Map<number, number>();
  for (const w of [...majorWays, ...secondaryWays]) {
    for (let i = 0; i < w.nodes.length; i++) {
      const nid = w.nodes[i]!;
      const inc = i === 0 || i === w.nodes.length - 1 ? 1 : 2;
      nodeDegree.set(nid, (nodeDegree.get(nid) ?? 0) + inc);
    }
  }

  const majorPaths = chainsToSvgPaths(mergeWays(majorWays), ROAD_MAJOR_EPSILON, nodeDegree);
  const secondaryPaths = chainsToSvgPaths(
    mergeWays(secondaryWays),
    ROAD_SECONDARY_EPSILON,
    nodeDegree,
  );

  return {
    source: 'OpenStreetMap highways (© OpenStreetMap contributors, ODbL)',
    major: majorPaths.join(' '),
    secondary: secondaryPaths.join(' '),
    count: majorPaths.length + secondaryPaths.length,
  };
}

async function main() {
  const roadsData = await buildRoads();
  const regionsRes = await fetch(REGIONS_SOURCE_URL);

  if (!regionsRes.ok) {
    throw new Error(`Failed to fetch ${REGIONS_SOURCE_URL}: HTTP ${regionsRes.status}`);
  }
  const geojson = (await regionsRes.json()) as { features: GeoFeature[] };

  const allPaths: string[] = [];
  const regions = [];

  for (const feature of geojson.features) {
    const psgc = feature.properties.adm1_psgc;
    const meta = REGION_BY_PSGC[psgc];
    if (!meta) {
      throw new Error(`Unmapped PSGC code ${psgc} (${feature.properties.adm1_en})`);
    }

    const polygons =
      feature.geometry.type === 'Polygon'
        ? [feature.geometry.coordinates]
        : feature.geometry.coordinates;

    const subPaths: string[] = [];
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    let largestArea = -1;
    let labelPoint = { x: 0, y: 0 };

    for (const poly of polygons) {
      const outerRaw = poly[0];
      if (!outerRaw) continue;
      const projected = outerRaw.map(([lng, lat]) => project(lng, lat));
      const area = ringArea(projected);
      if (area < MIN_RING_AREA && polygons.length > 1) continue;

      const simplified = douglasPeucker(projected, COAST_EPSILON);
      if (simplified.length < 3) continue;

      let sumX = 0;
      let sumY = 0;
      for (const [x, y] of simplified) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        sumX += x;
        sumY += y;
      }

      if (area > largestArea) {
        largestArea = area;
        labelPoint = {
          x: round1(sumX / simplified.length),
          y: round1(sumY / simplified.length),
        };
      }

      const d =
        'M' +
        simplified.map(([x, y]) => `${round1(x)},${round1(y)}`).join('L') +
        'Z';
      subPaths.push(d);
    }

    if (subPaths.length === 0) {
      throw new Error(`Region ${meta.id} produced zero SVG paths`);
    }

    const joined = subPaths.join(' ');
    allPaths.push(joined);

    regions.push({
      ...meta,
      psgc,
      path: joined,
      bbox: {
        minX: round1(minX),
        minY: round1(minY),
        maxX: round1(maxX),
        maxY: round1(maxY),
      },
      labelPoint,
    });
  }

  const output = {
    source:
      'PSA/PSGC Philippine Regions medres via faeldon/philippines-json-maps (MIT) + OpenStreetMap highways (© OpenStreetMap contributors, ODbL)',
    viewBox: `0 0 ${VIEWBOX_W} ${VIEWBOX_H}`,
    bounds: BOUNDS,
    paths: allPaths,
    regions,
    roads: {
      source: roadsData.source,
      major: roadsData.major,
      secondary: roadsData.secondary,
    },
  };

  const outPath = resolve(process.cwd(), 'src/data/ph-map.json');
  const json = JSON.stringify(output);
  writeFileSync(outPath, json, 'utf8');
  console.log(
    `Wrote ${regions.length} medres regions + ${roadsData.count} road segments (${Math.round(json.length / 1024)} KB) to src/data/ph-map.json`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
