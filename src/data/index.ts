import type {
  ApproxLocation,
  CommunityGuideData,
  Crag,
  GradeConversionRow,
  GymDirectory,
  IslandGroup,
  PhilippinesDirectory,
  PhRegion,
  RegionalRouteList,
  RegionalRoutesFile,
  Route,
  Sector,
} from './schema';
import cantabaco from './crags/cantabaco.json';
import poog from './crags/poog.json';
import mansorela from './crags/mansorela.json';
import danao from './crags/danao.json';
import gymsJson from './gyms.json';
import philippinesJson from './philippines.json';
import regionalRoutesJson from './regional-routes.json';
import communityJson from './community.json';
import gradeJson from './grade-conversion.json';
import cebuMapJson from './cebu-map.json';
import phMapJson from './ph-map.json';
import { ISLAND_GROUPS, islandGroupOf } from './regions';

export interface GradeChart {
  source: string;
  rows: GradeConversionRow[];
  specialGrades: Record<string, Omit<GradeConversionRow, 'fr'> & { sortIndex: number }>;
}

export interface CebuMap {
  title: string;
  viewBox: string;
  sourceNote: string;
  landmarks: { id: string; label: string; x: number; y: number; kind: string }[];
  cragPins: { cragId: string; label: string; x: number; y: number }[];
}

export interface PhMapRegion {
  id: string;
  name: PhRegion;
  shortName: string;
  islandGroup: IslandGroup;
  psgc: number;
  path: string;
  bbox: { minX: number; minY: number; maxX: number; maxY: number };
  labelPoint: { x: number; y: number };
}

/** Raw JSON layout stored in src/data/ph-map.json (paths are derived at runtime to avoid duplicating ~183 KB). */
interface RawPhilippinesMap {
  source: string;
  viewBox: string;
  bounds: { minLng: number; maxLng: number; minLat: number; maxLat: number };
  regions: PhMapRegion[];
  roads?: {
    source: string;
    major: string;
    secondary: string;
  };
}

/** Offline outline of the Philippines (PSA/PSGC regions + major roads), projected to a 0..1000 viewBox. */
export interface PhilippinesMap extends RawPhilippinesMap {
  /** One SVG path per island polygon, derived from regions. */
  paths: string[];
}

export const CRAGS = [cantabaco, poog, mansorela, danao] as unknown as Crag[];
export const GYMS = gymsJson as unknown as GymDirectory;
export const PHILIPPINES = philippinesJson as unknown as PhilippinesDirectory;
export const REGIONAL_ROUTES = regionalRoutesJson as unknown as RegionalRoutesFile;
export const COMMUNITY = communityJson as unknown as CommunityGuideData;
export const GRADE_CHART = gradeJson as unknown as GradeChart;
export const CEBU_MAP = cebuMapJson as unknown as CebuMap;
const rawPhMap = phMapJson as unknown as RawPhilippinesMap;
export const PH_MAP: PhilippinesMap = {
  ...rawPhMap,
  paths: rawPhMap.regions.flatMap((r) => r.path.split(' ').filter(Boolean)),
};

export const ALL_SECTORS: Sector[] = CRAGS.flatMap((c) => c.sectors);
export const ALL_ROUTES: Route[] = ALL_SECTORS.flatMap((s) => s.routes);

const cragById = new Map(CRAGS.map((c) => [c.id, c]));
const sectorById = new Map(ALL_SECTORS.map((s) => [s.id, s]));
const routeById = new Map(ALL_ROUTES.map((r) => [r.id, r]));

export const getCrag = (id: string): Crag | undefined => cragById.get(id);
export const getSector = (id: string): Sector | undefined => sectorById.get(id);
const regionalRoutesByCrag = new Map(REGIONAL_ROUTES.crags.map((c) => [c.cragId, c]));
/** Reference route list for an overview crag, if it has one (SPEC §5.6.1). */
export const getRegionalRoutes = (cragId: string): RegionalRouteList | undefined => regionalRoutesByCrag.get(cragId);
export const getRoute = (id: string): Route | undefined => routeById.get(id);

/** Project lat/lng onto the PH_MAP viewBox (equirectangular, matches scripts/build-ph-map.ts). */
export function projectToPhMap(lat: number, lng: number): { x: number; y: number } {
  const { minLng, maxLng, minLat, maxLat } = PH_MAP.bounds;
  const [, , w, h] = PH_MAP.viewBox.split(' ').map(Number) as [number, number, number, number];
  return {
    x: ((lng - minLng) / (maxLng - minLng)) * w,
    y: ((maxLat - lat) / (maxLat - minLat)) * h,
  };
}

/** One catalogued Philippine crag, full dataset or overview entry (SPEC §5.6). */
export interface DirectoryCrag {
  id: string;
  name: string;
  /** full: bundled routes, opens /crag/[cragId]. overview: philippines.json summary + links. */
  kind: 'full' | 'overview';
  region: PhRegion;
  islandGroup: IslandGroup;
  province: string;
  municipality?: string;
  /** Town-level only: for map pins, never navigation. */
  approxLocation: ApproxLocation;
  status: 'active' | 'unknown' | 'closed';
}

// The bundled full datasets are all in Cebu for now. A graduated crag adds its own entry here.
const FULL_CRAG_REGION: PhRegion = 'Central Visayas';
const round2 = (n: number) => Math.round(n * 100) / 100;

const fullEntries: DirectoryCrag[] = CRAGS.map((c) => ({
  id: c.id,
  name: c.name,
  kind: 'full',
  region: FULL_CRAG_REGION,
  islandGroup: islandGroupOf(FULL_CRAG_REGION),
  province: 'Cebu',
  municipality: c.municipality,
  approxLocation: { lat: round2(c.coordinates.lat), lng: round2(c.coordinates.lng), precision: 'town' },
  status: 'active',
}));

// A crag that graduates to a full dataset keeps its id, so it is listed once, as full.
const overviewEntries: DirectoryCrag[] = PHILIPPINES.crags
  .filter((c) => !cragById.has(c.id))
  .map((c) => ({
    id: c.id,
    name: c.name,
    kind: 'overview',
    region: c.region,
    islandGroup: islandGroupOf(c.region),
    province: c.province,
    municipality: c.municipality,
    approxLocation: c.approxLocation,
    status: c.status,
  }));

export const CRAG_DIRECTORY: readonly DirectoryCrag[] = [...fullEntries, ...overviewEntries];

/** Directory crags grouped Luzon → Visayas → Mindanao, each group sorted by name. */
export function cragsByIslandGroup(
  crags: readonly DirectoryCrag[] = CRAG_DIRECTORY,
): { islandGroup: IslandGroup; crags: DirectoryCrag[] }[] {
  return ISLAND_GROUPS.map((islandGroup) => ({
    islandGroup,
    crags: crags.filter((c) => c.islandGroup === islandGroup).sort((a, b) => a.name.localeCompare(b.name)),
  }));
}
