/**
 * Canonical data schema for SugboCrags.
 *
 * Source precedence:
 * - Cantabaco, Poog, Mansorela: CRCC Cebu Mini Guidebook (Sep 2026) is authoritative
 *   for route numbering, grades, quickdraw counts, pitches, logistics, and safety info.
 * - Danao, Dreamland Boulders, and enrichment fields: curated public documentation +
 *   optional build-time official theCrag API sync (`scripts/sync-thecrag.ts`).
 */

export type ActivityVisibility = 'public' | 'followers' | 'private';

export type GymSessionFocus = 'training' | 'hard-climbing' | 'projecting';

export type GymDiscipline = 'bouldering' | 'top-rope' | 'lead';

export interface GymSession {
  id: string;
  gymId?: string;
  gymName: string;
  city?: string;
  region?: PhRegion;
  dateIso: string; // YYYY-MM-DD
  durationMinutes: number;
  focus: GymSessionFocus;
  disciplines: GymDiscipline[];
  notes?: string;
  visibility: ActivityVisibility;
  createdAt: string;
  updatedAt: string;
}

export type GymSessionInput = Omit<GymSession, 'id' | 'createdAt' | 'updatedAt'>;

export type GradeSystem = 'FR' | 'YDS' | 'UIAA' | 'AUS';

export type ClimbingDiscipline = 'sport' | 'multipitch' | 'bouldering' | 'trad' | 'dws';

export type WallStyle = 'slab' | 'vertical' | 'overhang' | 'roof' | 'dihedral' | 'boulder';

export type RockType = 'limestone' | 'basalt' | 'mixed';

export type AspectDirection =
  | 'N'
  | 'NE'
  | 'E'
  | 'SE'
  | 'S'
  | 'SW'
  | 'W'
  | 'NW'
  | 'S/SE'
  | 'W/NW'
  | 'Various';

export type MonthNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

export type DataCompleteness = 'full-guidebook' | 'full-sheet' | 'overview-plus-sync-ready';

export type DataSourceTag =
  | 'crcc-2026'
  | 'danao-routes-sheet'
  | 'danao-climbing'
  | 'public-curated'
  | 'thecrag-api';

export type RouteStatus = 'established' | 'open-project' | 'unconfirmed-grade';

export type TickStyle = 'onsight' | 'flash' | 'redpoint' | 'pinkpoint' | 'toprope' | 'project';

export interface GeoCoordinates {
  lat: number;
  lng: number;
  precision: 'crag' | 'barangay-approx' | 'parking';
  googleMapsQuery: string;
}

export interface CragAccessInfo {
  fromCebuCity: string;
  fromAirport?: string;
  parking?: string;
  approachTimeMinutes?: number;
  approachNotes?: string;
  accessFeeNotes?: string;
  accessAdvisory?: string;
  coordinationRequired: boolean;
  coordinationContact?: string;
}

export interface RoutePitch {
  pitchLabel: string; // e.g., "P1", "P2", "P2-A", "P2-B", "P3A", "P3B"
  pitchName?: string; // e.g., "Mackie's Gift", "Ninja Cool", "Haba Q"
  quickdraws: number | null; // null if unknown or Project
  hasAnchor: boolean;
  quickdrawsDisplay: string; // exact guidebook notation, e.g., "12+anchor", "15", "Project"
  gradeFr: string; // e.g., "6a+", "7b", "Open", "-"
  gradeSortIndex: number | null; // maps to grade-conversion.json sort index; null for Open/-
}

export interface Route {
  id: string; // stable kebab-case ID, e.g., "cantabaco-area-5-jack-sparrow"
  cragId: string;
  sectorId: string;
  topoNumber: number; // 1-based number matching sector topo diagram
  name: string;
  alternateNames?: string[];
  discipline: ClimbingDiscipline;
  isMultiPitch: boolean;
  pitchCount: number;
  /** Primary display grade in French scale (for single-pitch or crux pitch of multi-pitch) */
  gradeFr: string;
  /** Canonical numeric rank for sorting/filtering; null if Open project */
  gradeSortIndex: number | null;
  status: RouteStatus;
  /** Quickdraw count excluding anchor (single-pitch or max single pitch for multi-pitch) */
  quickdraws: number | null;
  quickdrawsDisplay: string; // exact guidebook string, e.g., "10+anchor", "-", "P1: 15, P2: 10, P3: 11"
  pitches?: RoutePitch[];
  lengthMeters?: number | null;
  lengthDisplay?: string;
  ropeWarning?: string;
  stars?: 1 | 2 | 3 | 4 | 5;
  hasNamePlate?: boolean;
  styles?: WallStyle[];
  sharedStartWith?: number[]; // topoNumber(s) in same sector
  extensionOf?: number; // topoNumber of base route in same sector
  hasAlternateStart?: boolean;
  notes?: string;
  description?: string; // route beta from Danao sheet or theCrag API
  equipper?: string;
  firstAscent?: string;
  theCragRouteId?: string;
  sources: DataSourceTag[];
}

export interface TopoLineAnchor {
  topoNumber: number;
  /** Normalized 0..100 coordinates on sector SVG canvas */
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  /** Optional intermediate control points for curving/traversing lines */
  waypoints?: [number, number][];
  panel?: 'main' | 'left' | 'lower' | 'upper';
  continuesUp?: boolean;
  labelAnchor?: boolean;
}

export interface Sector {
  id: string;
  cragId: string;
  name: string;
  subtitle?: string; // e.g., "Cotton Tree Wall", "Multi-pitch"
  order: number;
  isMultiPitch: boolean;
  topoDirection: 'left-to-right' | 'right-to-left';
  topoPanels?: ('main' | 'left' | 'lower' | 'upper')[];
  guidebookPage?: number;
  approachNotes?: string;
  aspect?: AspectDirection;
  shadeWindow?: string;
  summary?: string;
  estimatedRouteCount?: number; // used when full route list is not yet bundled (e.g., Danao)
  routes: Route[];
}

export interface Crag {
  id: string;
  name: string;
  alternateNames?: string[];
  municipality: string;
  barangay: string;
  region: 'Metro Cebu' | 'West Cebu' | 'North Cebu' | 'Central Highlands' | 'South Cebu';
  rockType: RockType;
  disciplines: ClimbingDiscipline[];
  styles: WallStyle[];
  beginnerFriendly: boolean;
  aspect: AspectDirection;
  bestMonths: MonthNumber[];
  seasonalityNotes: string;
  hardwareNotes: string;
  approachSummary: string;
  estimatedTotalRoutes: number;
  gradeRangeFr: {
    min: string;
    max: string;
  };
  coordinates: GeoCoordinates;
  /** Normalized 0..100 position on SugboCrags offline SVG Cebu map */
  mapPin: {
    x: number;
    y: number;
  };
  dataCompleteness: DataCompleteness;
  summary: string;
  access: CragAccessInfo;
  externalLinks: {
    theCragUrl?: string;
    theCragNodeId?: string;
    officialSiteUrl?: string;
    instagramHandle?: string;
  };
  sources: DataSourceTag[];
  sectors: Sector[];
}

export interface GradeConversionRow {
  sortIndex: number;
  fr: string;
  yds: string;
  uiaa: string;
  aus: string;
  sax?: string;
  cis?: string;
  sca?: string;
  bra?: string;
  uk?: string;
  band: 'beginner' | 'intermediate' | 'advanced' | 'elite';
}

export interface EmergencyContact {
  id: string;
  label: string;
  role: string;
  phone: string | null;
  shift?: string;
  areaScope: string[];
  category: 'medical' | 'barangay' | 'ambulance' | 'community-lead';
  notes?: string;
}

export interface NotablePlace {
  id: string;
  name: string;
  category: 'coffee-food' | 'accommodation' | 'market-plaza' | 'atm';
  cragIds: string[];
  locationSummary: string;
  description: string;
  googleMapsQuery: string;
  websiteUrl?: string;
}

/** Indoor climbing gym (see src/data/gyms.json). */
export type GymStatus = 'open' | 'coming-soon' | 'unverified' | 'closed';

export interface Gym {
  id: string;
  name: string;
  /** Only `open` gyms show without a caveat; `unverified` needs a fresh public source before promotion. */
  status: GymStatus;
  disciplines: ('bouldering' | 'top-rope' | 'lead')[];
  city: string;
  address: string;
  locationSummary: string;
  description: string;
  googleMapsQuery: string;
  websiteUrl?: string;
  instagramHandle?: string;
  /** Public URLs backing this entry. Required: no source, no listing. */
  sources: string[];
  /** Town/city-level position for the offline map only. Never a GPS pin. */
  approxLocation?: ApproxLocation;
}

/** Map placement coordinates for the offline Philippines map. */
export interface ApproxLocation {
  lat: number;
  lng: number;
  precision: 'venue' | 'city' | 'town' | 'province';
}

export interface GymDirectory {
  lastReviewed: string; // YYYY-MM-DD
  note: string;
  gyms: Gym[];
}

/** Philippine island groups. */
export type IslandGroup = 'Luzon' | 'Visayas' | 'Mindanao';

/** The 18 official PSA regions, spelled as in philippines.json. Island group: src/data/regions.ts. */
export type PhRegion =
  | 'NCR'
  | 'Cordillera Administrative Region'
  | 'Ilocos Region'
  | 'Cagayan Valley'
  | 'Central Luzon'
  | 'CALABARZON'
  | 'MIMAROPA'
  | 'Bicol Region'
  | 'Western Visayas'
  | 'Negros Island Region'
  | 'Central Visayas'
  | 'Eastern Visayas'
  | 'Zamboanga Peninsula'
  | 'Northern Mindanao'
  | 'Davao Region'
  | 'SOCCSKSARGEN'
  | 'Caraga'
  | 'BARMM';

/** How solid and recent the public sources are for a nationwide entry. */
export type SourceConfidence = 'high' | 'medium' | 'low';

/** Overview-only crag outside Cebu (src/data/philippines.json). No route data: link out. */
export interface RegionalCrag {
  id: string;
  name: string;
  alternateNames: string[];
  region: PhRegion;
  province: string;
  municipality?: string;
  rockType?: RockType;
  disciplines: ClimbingDiscipline[];
  approxRouteCount?: string;
  status: 'active' | 'unknown' | 'closed';
  accessNotes?: string;
  summary: string;
  sources: string[];
  confidence: SourceConfidence;
  approxLocation: ApproxLocation;
}

/** One route in a reference list (SPEC §5.6.1). Grades are as the source gives them, never converted. */
export interface RegionalRoute {
  theCragId: string;
  name: string;
  gradeFr?: string;
  gradeYds?: string;
  lengthMeters?: number;
  bolts?: number;
  pitchCount?: number;
  project?: boolean;
}

export interface RegionalWall {
  id: string;
  name: string;
  routes: RegionalRoute[];
}

/** Reference routes for one overview crag. Not guidebook routes: no stored route IDs or ticks. */
export interface RegionalRouteList {
  cragId: string; // a philippines.json crag id
  theCragUrl: string;
  routeUrlBase: string; // followed by a route's theCragId
  walls: RegionalWall[];
}

export interface RegionalRoutesFile {
  source: 'theCrag';
  retrieved: string; // YYYY-MM-DD
  crags: RegionalRouteList[];
}

export interface RegionalGym extends Gym {
  region: PhRegion;
  confidence: SourceConfidence;
}

export interface Guidebook {
  id: string;
  title: string;
  author: string;
  regionsCovered: (PhRegion | IslandGroup)[];
  format: 'print' | 'web';
  availability: 'free' | 'some-premium' | 'out-of-print' | 'unknown';
  whereToGet: string;
  note?: string;
  sources: string[];
  confidence: SourceConfidence;
}

export interface PhilippinesDirectory {
  lastReviewed: string; // YYYY-MM-DD
  note: string;
  crags: RegionalCrag[];
  gyms: RegionalGym[];
  guidebooks: Guidebook[];
}

export interface DonationChannel {
  provider: string;
  accountIdentifier: string;
  label: string;
}

export interface CommunityGuideData {
  guidebookAttribution: {
    title: string;
    edition: string;
    author: string;
    organization: string;
    tagline: string;
    website: string;
    email: string;
    instagram: string[];
  };
  emergencyContacts: EmergencyContact[];
  safetyFirst: {
    headline: string;
    paragraphs: string[];
    closing: string;
  };
  cragEthics: {
    headline: string;
    principles: string[];
    closing: string;
  };
  topAnchorSetup: {
    summary: string;
    setupTypes: {
      name: string;
      description: string;
    }[];
    guidance: string[];
    badBoltReport: {
      label: string;
      url: string;
      fallbackContactId: string;
    };
  };
  airportTransport: {
    summary: string;
    fareRangePhp: string;
    notes: string;
  };
  notablePlaces: NotablePlace[];
  dedication: {
    word: string;
    scriptNote: string;
    paragraphs: string[];
    signOff: string;
  };
  donations: {
    summary: string;
    purpose: string;
    channels: DonationChannel[];
    closingLines: string[];
  };
}

/** Local-only user ascent / tick entry stored in IndexedDB / localStorage */
export interface TickEntry {
  id: string; // UUID
  routeId: string;
  pitchLabel?: string; // optional for multi-pitch individual pitch ticks
  style: TickStyle;
  dateIso: string; // YYYY-MM-DD
  stars?: 1 | 2 | 3 | 4 | 5;
  perceivedGradeFr?: string;
  betaNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export type LogEntryKind = 'visit' | 'climb';
export type LogResult = 'sent' | 'attempted';

/**
 * A visit to a crag or a personal climb (SPEC §5.7). Separate from TickEntry, which records
 * ascents of listed routes. The climb-only fields are always absent on a visit.
 */
export interface LogEntry {
  id: string;
  kind: LogEntryKind;
  cragId: string; // a CRAG_DIRECTORY id
  cragName: string; // copied from the directory when the crag was chosen
  region: PhRegion; // likewise
  dateIso: string; // YYYY-MM-DD
  routeName?: string;
  gradeText?: string; // as the user wrote it; never converted
  discipline?: ClimbingDiscipline;
  result?: LogResult;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

/** What the user enters; the app supplies the ID, the crag snapshot and the timestamps. */
export type LogEntryInput = Omit<LogEntry, 'id' | 'cragName' | 'region' | 'createdAt' | 'updatedAt'>;

/** Everything a backup carries. */
export interface BackupRecords {
  ticks: TickEntry[];
  entries: LogEntry[];
}

/** Backup file version 2, written only by upgrade recovery. Version 1 is the same without `entries`. */
export interface BackupPayload extends BackupRecords {
  schemaVersion: 2;
  app: 'SugboCrags';
  exportedAt: string;
  preferredGradeSystem: GradeSystem;
}

/* Logbook v3 (SPEC §5.8): one journal of climbing, from which route ticks are derived. */

export type SendStyle = Exclude<TickStyle, 'project'>;

/** One outing. With no climb logs it is a visit. */
export interface Session {
  id: string;
  cragId: string;
  cragName: string;
  region: PhRegion;
  dateIso: string; // YYYY-MM-DD
  durationMinutes?: number;
  title?: string;
  notes?: string;
  visibility?: ActivityVisibility;
  createdAt: string;
  updatedAt: string;
}

/** One route or personal project. */
export interface Climb {
  id: string;
  /** The crag fields are absent only on a converted tick whose route could not be resolved. */
  cragId?: string;
  cragName?: string;
  region?: PhRegion;
  routeId?: string; // official route; absent for a custom climb
  name?: string; // as logged: a custom name, or a copy of the official one
  gradeText?: string;
  discipline?: ClimbingDiscipline;
  matchedAt?: string; // set when a custom climb is matched to a route later
  createdAt: string;
  updatedAt: string;
}

/** One climb's tries on one outing. Exactly one of `sessionId` and `dateIso` is set. */
export interface ClimbLog {
  id: string;
  climbId: string;
  sessionId?: string;
  dateIso?: string;
  /** Absent only on a converted personal climb that had no result. */
  outcome?: LogResult;
  tries?: number; // absent means unknown, never zero
  sendStyle?: SendStyle; // sends only; absent means unknown
  pitchLabel?: string; // absent or blank means the whole route
  stars?: 1 | 2 | 3 | 4 | 5;
  perceivedGradeFr?: string;
  notes?: string;
  visibility?: ActivityVisibility;
  createdAt: string;
  updatedAt: string;
}

/** The user tracking a climb as a project. Kept apart from outcomes; a send never removes it. */
export interface ProjectMark {
  id: string;
  climbId: string;
  dateIso: string;
  pitchLabel?: string;
  stars?: 1 | 2 | 3 | 4 | 5;
  perceivedGradeFr?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Journal {
  sessions: Session[];
  climbs: Climb[];
  logs: ClimbLog[];
  projectMarks: ProjectMark[];
}

/** Backup file version 3, the version Export writes. */
export interface JournalBackup extends Journal {
  schemaVersion: 3;
  app: 'SugboCrags';
  exportedAt: string;
  preferredGradeSystem: GradeSystem;
}

export interface FullBackup extends Journal {
  schemaVersion: 4;
  app: 'SugboCrags';
  exportedAt: string;
  preferredGradeSystem: GradeSystem;
  gymSessions: GymSession[];
}
