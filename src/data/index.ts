import type {
  CommunityGuideData,
  Crag,
  GradeConversionRow,
  GymDirectory,
  PhilippinesDirectory,
  Route,
  Sector,
} from './schema';
import cantabaco from './crags/cantabaco.json';
import poog from './crags/poog.json';
import mansorela from './crags/mansorela.json';
import danao from './crags/danao.json';
import gymsJson from './gyms.json';
import philippinesJson from './philippines.json';
import communityJson from './community.json';
import gradeJson from './grade-conversion.json';
import cebuMapJson from './cebu-map.json';
import phMapJson from './ph-map.json';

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
  name: string;
  shortName: string;
  islandGroup: 'Luzon' | 'Visayas' | 'Mindanao';
  psgc: number;
  path: string;
  bbox: { minX: number; minY: number; maxX: number; maxY: number };
  labelPoint: { x: number; y: number };
}

/** Offline outline of the Philippines (PSA/PSGC regions + major roads), projected to a 0..1000 viewBox. */
export interface PhilippinesMap {
  source: string;
  viewBox: string;
  bounds: { minLng: number; maxLng: number; minLat: number; maxLat: number };
  /** One SVG path per region. */
  paths: string[];
  regions: PhMapRegion[];
  roads?: {
    source: string;
    major: string;
    secondary: string;
  };
}

export const CRAGS = [cantabaco, poog, mansorela, danao] as unknown as Crag[];
export const GYMS = gymsJson as unknown as GymDirectory;
export const PHILIPPINES = philippinesJson as unknown as PhilippinesDirectory;
export const COMMUNITY = communityJson as unknown as CommunityGuideData;
export const GRADE_CHART = gradeJson as unknown as GradeChart;
export const CEBU_MAP = cebuMapJson as unknown as CebuMap;
export const PH_MAP = phMapJson as unknown as PhilippinesMap;

export const ALL_SECTORS: Sector[] = CRAGS.flatMap((c) => c.sectors);
export const ALL_ROUTES: Route[] = ALL_SECTORS.flatMap((s) => s.routes);

const cragById = new Map(CRAGS.map((c) => [c.id, c]));
const sectorById = new Map(ALL_SECTORS.map((s) => [s.id, s]));
const routeById = new Map(ALL_ROUTES.map((r) => [r.id, r]));

export const getCrag = (id: string): Crag | undefined => cragById.get(id);
export const getSector = (id: string): Sector | undefined => sectorById.get(id);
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
