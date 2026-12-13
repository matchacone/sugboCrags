/**
 * Build-time generator for src/data/ph-map.json.
 * Fetches MIT-licensed PSA/PSGC Philippine region boundaries from faeldon/philippines-json-maps,
 * projects them into the 1000x1400 SVG viewBox used by projectToPhMap(), simplifies rings,
 * and writes compact offline SVG paths + bounding boxes + label points.
 *
 * Run: npm run build:ph-map
 */
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const SOURCE_URL =
  'https://raw.githubusercontent.com/faeldon/philippines-json-maps/master/latest/geojson/country/lowres/country.0.001.json';

const VIEWBOX_W = 1000;
const VIEWBOX_H = 1400;
const BOUNDS = {
  minLng: 116.8,
  maxLng: 126.8,
  minLat: 4.5,
  maxLat: 21.2,
};

const EPSILON = 1.2;
const MIN_RING_AREA = 4;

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

async function main() {
  const res = await fetch(SOURCE_URL);
  if (!res.ok) {
    throw new Error(`Failed to fetch ${SOURCE_URL}: HTTP ${res.status}`);
  }
  const geojson = (await res.json()) as { features: GeoFeature[] };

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

      const simplified = douglasPeucker(projected, EPSILON);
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
    source: 'PSA/PSGC Philippine Regions via faeldon/philippines-json-maps (MIT)',
    viewBox: `0 0 ${VIEWBOX_W} ${VIEWBOX_H}`,
    bounds: BOUNDS,
    paths: allPaths,
    regions,
  };

  const outPath = resolve(process.cwd(), 'src/data/ph-map.json');
  const json = JSON.stringify(output);
  writeFileSync(outPath, json, 'utf8');
  console.log(`Wrote ${regions.length} regions (${Math.round(json.length / 1024)} KB) to src/data/ph-map.json`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
