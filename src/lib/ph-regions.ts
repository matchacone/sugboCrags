import {
  CRAGS,
  GYMS,
  PH_MAP,
  PHILIPPINES,
  projectToPhMap,
  type PhMapRegion,
  type PhilippinesMap,
} from '../data';
import type {
  Crag,
  Gym,
  PhRegion,
  PhilippinesDirectory,
  RegionalCrag,
} from '../data/schema';

export type PinKind = 'crag-full' | 'crag-overview' | 'gym';
export type PinFilter = 'all' | 'crags' | 'gyms';

export interface MapPin {
  id: string;
  kind: PinKind;
  regionId: string;
  regionName: PhRegion;
  name: string;
  locationLabel: string;
  lat: number;
  lng: number;
  svgX: number;
  svgY: number;
  fullCrag?: Crag;
  regionalCrag?: RegionalCrag;
  gym?: Gym;
}

export interface RegionBBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface RegionSummary {
  region: PhMapRegion;
  pins: MapPin[];
  cragCount: number;
  gymCount: number;
  fullCragCount: number;
  hasClimbing: boolean;
  focusBox: RegionBBox;
}

export interface OverviewMetrics {
  svgW: number;
  svgH: number;
  offsetX: number;
  offsetY: number;
  baseScale: number;
}

export interface CameraTransform extends OverviewMetrics {
  scale: number;
  translateX: number;
  translateY: number;
}

export interface ViewportPinItem {
  kind: 'pin';
  pin: MapPin;
  screenOffsetX: number;
  screenOffsetY: number;
}

export interface ViewportClusterItem {
  kind: 'cluster';
  id: string;
  pins: MapPin[];
  svgX: number;
  svgY: number;
  bbox: RegionBBox;
  hasFullCrag: boolean;
  hasCrag: boolean;
  hasGym: boolean;
  containsSelected: boolean;
}

export type ViewportMarker = ViewportPinItem | ViewportClusterItem;

export const VIEWBOX_W = 1000;
export const VIEWBOX_H = 1400;
export const MAX_MAP_ZOOM = 120;

const CEBU_CRAG_ORDER = new Map([
  ['cantabaco', 0],
  ['poog', 1],
  ['danao', 2],
  ['mansorela', 3],
]);
const GYM_STATUS_RANK: Record<Gym['status'], number> = {
  open: 0,
  'coming-soon': 1,
  unverified: 2,
  closed: 3,
};

const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));

function comparePins(a: MapPin, b: MapPin): number {
  const kindRank = (k: PinKind) => (k === 'crag-full' ? 0 : k === 'crag-overview' ? 1 : 2);
  const rk = kindRank(a.kind) - kindRank(b.kind);
  if (rk !== 0) return rk;

  if (a.kind === 'crag-full' && b.kind === 'crag-full') {
    return (CEBU_CRAG_ORDER.get(a.id) ?? 99) - (CEBU_CRAG_ORDER.get(b.id) ?? 99);
  }
  if (a.kind === 'crag-overview' && b.kind === 'crag-overview') {
    const sa = a.regionalCrag?.status === 'active' ? 0 : 1;
    const sb = b.regionalCrag?.status === 'active' ? 0 : 1;
    if (sa !== sb) return sa - sb;
    return a.name.localeCompare(b.name);
  }
  if (a.kind === 'gym' && b.kind === 'gym') {
    const ga = a.gym ? GYM_STATUS_RANK[a.gym.status] : 9;
    const gb = b.gym ? GYM_STATUS_RANK[b.gym.status] : 9;
    if (ga !== gb) return ga - gb;
    return a.name.localeCompare(b.name);
  }
  return a.name.localeCompare(b.name);
}

function clampBox(box: RegionBBox): RegionBBox {
  return {
    minX: clamp(box.minX, 0, VIEWBOX_W),
    minY: clamp(box.minY, 0, VIEWBOX_H),
    maxX: clamp(box.maxX, 0, VIEWBOX_W),
    maxY: clamp(box.maxY, 0, VIEWBOX_H),
  };
}

function ensureMinBoxSize(box: RegionBBox, minSize: number): RegionBBox {
  const cx = (box.minX + box.maxX) / 2;
  const cy = (box.minY + box.maxY) / 2;
  const halfW = Math.max(box.maxX - box.minX, minSize) / 2;
  const halfH = Math.max(box.maxY - box.minY, minSize) / 2;
  return clampBox({
    minX: cx - halfW,
    minY: cy - halfH,
    maxX: cx + halfW,
    maxY: cy + halfH,
  });
}

function computeFocusBox(region: PhMapRegion, pins: MapPin[]): RegionBBox {
  if (pins.length === 0) return region.bbox;

  let pMinX = Infinity;
  let pMinY = Infinity;
  let pMaxX = -Infinity;
  let pMaxY = -Infinity;
  for (const p of pins) {
    if (p.svgX < pMinX) pMinX = p.svgX;
    if (p.svgX > pMaxX) pMaxX = p.svgX;
    if (p.svgY < pMinY) pMinY = p.svgY;
    if (p.svgY > pMaxY) pMaxY = p.svgY;
  }

  const regW = region.bbox.maxX - region.bbox.minX;
  const regH = region.bbox.maxY - region.bbox.minY;
  // Sprawling island regions (e.g. MIMAROPA) frame around their actual climbing pins.
  if (regW > 340 || regH > 360) {
    return ensureMinBoxSize(
      clampBox({
        minX: pMinX - 110,
        minY: pMinY - 110,
        maxX: pMaxX + 110,
        maxY: pMaxY + 110,
      }),
      110,
    );
  }

  const union: RegionBBox = {
    minX: Math.min(region.bbox.minX, pMinX) - 24,
    minY: Math.min(region.bbox.minY, pMinY) - 24,
    maxX: Math.max(region.bbox.maxX, pMaxX) + 24,
    maxY: Math.max(region.bbox.maxY, pMaxY) + 24,
  };
  return ensureMinBoxSize(clampBox(union), 110);
}

export const isEstablishedRegionalCrag = (crag: RegionalCrag): boolean =>
  crag.status === 'active';

export const isEstablishedGym = (gym: Gym): boolean => gym.status === 'open';

/**
 * Group established outdoor crags (Cebu full + active PH overview) and open indoor gyms
 * (Cebu + PH) into the 18 official Philippine regions from PH_MAP.
 * Every pin retains its exact projected geographic coordinates (no SVG-space ocean displacement);
 * overlap is resolved dynamically in screen space by clusterPinsForViewport().
 */
export function buildRegionSummaries(
  phMap: PhilippinesMap = PH_MAP,
  crags: Crag[] = CRAGS,
  cebuGyms: Gym[] = GYMS.gyms,
  philippines: PhilippinesDirectory = PHILIPPINES,
): RegionSummary[] {
  const byRegionName = new Map<PhRegion, PhMapRegion>();
  const pinsByRegionId = new Map<string, MapPin[]>();
  for (const r of phMap.regions) {
    byRegionName.set(r.name, r);
    pinsByRegionId.set(r.id, []);
  }

  const pushPin = (
    regionName: PhRegion,
    pin: Omit<MapPin, 'regionId' | 'regionName' | 'svgX' | 'svgY'>,
  ) => {
    const region = byRegionName.get(regionName);
    if (!region) return;
    const { x, y } = projectToPhMap(pin.lat, pin.lng);
    pinsByRegionId.get(region.id)?.push({
      ...pin,
      regionId: region.id,
      regionName: region.name,
      svgX: x,
      svgY: y,
    });
  };

  const fullCragIds = new Set(crags.map((c) => c.id));
  for (const c of crags) {
    pushPin('Central Visayas', {
      id: c.id,
      kind: 'crag-full',
      name: c.name,
      locationLabel: `${c.municipality} · Cebu`,
      lat: c.coordinates.lat,
      lng: c.coordinates.lng,
      fullCrag: c,
    });
  }

  for (const g of cebuGyms) {
    if (!g.approxLocation || !isEstablishedGym(g)) continue;
    pushPin('Central Visayas', {
      id: g.id,
      kind: 'gym',
      name: g.name,
      locationLabel: g.locationSummary || g.city,
      lat: g.approxLocation.lat,
      lng: g.approxLocation.lng,
      gym: g,
    });
  }

  for (const c of philippines.crags) {
    if (fullCragIds.has(c.id) || !isEstablishedRegionalCrag(c)) continue;
    pushPin(c.region, {
      id: c.id,
      kind: 'crag-overview',
      name: c.name,
      locationLabel: c.municipality ? `${c.municipality} · ${c.province}` : c.province,
      lat: c.approxLocation.lat,
      lng: c.approxLocation.lng,
      regionalCrag: c,
    });
  }

  for (const g of philippines.gyms) {
    if (!g.approxLocation || !isEstablishedGym(g)) continue;
    pushPin(g.region, {
      id: g.id,
      kind: 'gym',
      name: g.name,
      locationLabel: g.locationSummary || g.city,
      lat: g.approxLocation.lat,
      lng: g.approxLocation.lng,
      gym: g,
    });
  }

  return phMap.regions.map((region) => {
    const pins = pinsByRegionId.get(region.id) ?? [];
    pins.sort(comparePins);
    const focusBox = computeFocusBox(region, pins);

    let cragCount = 0;
    let gymCount = 0;
    let fullCragCount = 0;
    for (const p of pins) {
      if (p.kind === 'gym') gymCount += 1;
      else {
        cragCount += 1;
        if (p.kind === 'crag-full') fullCragCount += 1;
      }
    }

    return {
      region,
      pins,
      cragCount,
      gymCount,
      fullCragCount,
      hasClimbing: pins.length > 0,
      focusBox,
    };
  });
}

/** Active regions for the quick-jump strip: Cebu flagship first, then north-to-south. */
export function sortActiveRegionsForQuickBar(summaries: RegionSummary[]): RegionSummary[] {
  return summaries
    .filter((s) => s.hasClimbing)
    .sort((a, b) => {
      if (a.region.id === 'central-visayas') return -1;
      if (b.region.id === 'central-visayas') return 1;
      return a.region.labelPoint.y - b.region.labelPoint.y;
    });
}

export function filterRegionPins(pins: MapPin[], filter: PinFilter): MapPin[] {
  if (filter === 'all') return pins;
  if (filter === 'gyms') return pins.filter((p) => p.kind === 'gym');
  return pins.filter((p) => p.kind !== 'gym');
}

export function computeOverviewMetrics(
  canvasW: number,
  canvasH: number,
  viewBoxW = VIEWBOX_W,
  viewBoxH = VIEWBOX_H,
): OverviewMetrics {
  const safeW = Math.max(1, canvasW);
  const safeH = Math.max(1, canvasH);
  const baseScale = Math.min(safeW / viewBoxW, safeH / viewBoxH);
  const svgW = viewBoxW * baseScale;
  const svgH = viewBoxH * baseScale;
  return {
    svgW,
    svgH,
    offsetX: (safeW - svgW) / 2,
    offsetY: (safeH - svgH) / 2,
    baseScale,
  };
}

/**
 * Compute zoom scale & translation so `focusBox` fits comfortably in the unobstructed
 * area between `topInset` and `canvasH - bottomPanelHeight`.
 */
export function computeCameraTransform(
  focusBox: RegionBBox,
  canvasW: number,
  canvasH: number,
  topInset: number,
  bottomPanelHeight: number,
  maxScale = 8.0,
): CameraTransform {
  const metrics = computeOverviewMetrics(canvasW, canvasH);
  const { svgW, svgH, baseScale } = metrics;

  const boxW = Math.max(1, focusBox.maxX - focusBox.minX);
  const boxH = Math.max(1, focusBox.maxY - focusBox.minY);
  const visTop = topInset;
  const visBottom = Math.max(visTop + 140, canvasH - bottomPanelHeight);
  const visH = Math.max(140, visBottom - visTop);

  const rawScale = Math.min(
    Math.max(40, canvasW - 24) / (boxW * baseScale),
    Math.max(40, visH - 16) / (boxH * baseScale),
  );
  const scale = clamp(rawScale, 1.5, maxScale);

  const centerX = (focusBox.minX + focusBox.maxX) / 2;
  const centerY = (focusBox.minY + focusBox.maxY) / 2;
  const unzoomedX = metrics.offsetX + (centerX / VIEWBOX_W) * svgW;
  const unzoomedY = metrics.offsetY + (centerY / VIEWBOX_H) * svgH;

  const targetX = canvasW / 2;
  const targetY = visTop + visH / 2;

  const translateX = targetX - canvasW / 2 - (unzoomedX - canvasW / 2) * scale;
  const translateY = targetY - canvasH / 2 - (unzoomedY - canvasH / 2) * scale;

  return {
    ...metrics,
    scale,
    translateX,
    translateY,
  };
}

/**
 * Compute a smooth zoom-in camera transform when the user taps a pin cluster.
 * Fits the cluster's bounding box with padding, or zooms at least 2.2x closer so
 * tightly packed pins separate cleanly.
 */
export function computeClusterZoomTransform(
  cluster: Pick<ViewportClusterItem, 'svgX' | 'svgY' | 'bbox'>,
  canvasW: number,
  canvasH: number,
  topInset: number,
  bottomPanelHeight: number,
  currentScale: number,
): CameraTransform {
  const metrics = computeOverviewMetrics(canvasW, canvasH);
  const { svgW, svgH, baseScale } = metrics;
  const visTop = topInset;
  const visBottom = Math.max(visTop + 140, canvasH - bottomPanelHeight);
  const visH = Math.max(140, visBottom - visTop);

  const spanW = cluster.bbox.maxX - cluster.bbox.minX;
  const spanH = cluster.bbox.maxY - cluster.bbox.minY;
  const paddedW = Math.max(spanW * 2.4, 2.2);
  const paddedH = Math.max(spanH * 2.4, 2.2);

  const fitScale = Math.min(
    Math.max(40, canvasW - 48) / (paddedW * baseScale),
    Math.max(40, visH - 40) / (paddedH * baseScale),
  );
  const minStepScale = Math.min(MAX_MAP_ZOOM, Math.max(currentScale * 2.4, 6.0));
  const scale = clamp(Math.max(fitScale, minStepScale), 2.5, MAX_MAP_ZOOM);

  const unzoomedX = metrics.offsetX + (cluster.svgX / VIEWBOX_W) * svgW;
  const unzoomedY = metrics.offsetY + (cluster.svgY / VIEWBOX_H) * svgH;

  const targetY = visTop + visH / 2;
  const translateX = -(unzoomedX - canvasW / 2) * scale;
  const translateY = targetY - canvasH / 2 - (unzoomedY - canvasH / 2) * scale;

  return {
    ...metrics,
    scale,
    translateX,
    translateY,
  };
}

export function svgPointToScreen(
  svgX: number,
  svgY: number,
  canvasW: number,
  canvasH: number,
  svgW: number,
  svgH: number,
  scale: number,
  tx: number,
  ty: number,
): { x: number; y: number } {
  const offsetX = (canvasW - svgW) / 2;
  const offsetY = (canvasH - svgH) / 2;
  const unzoomedX = offsetX + (svgX / VIEWBOX_W) * svgW;
  const unzoomedY = offsetY + (svgY / VIEWBOX_H) * svgH;
  return {
    x: canvasW / 2 + tx + (unzoomedX - canvasW / 2) * scale,
    y: canvasH / 2 + ty + (unzoomedY - canvasH / 2) * scale,
  };
}

export interface ClusterViewportParams {
  canvasW: number;
  canvasH: number;
  svgW: number;
  svgH: number;
  scale: number;
  tx: number;
  ty: number;
  selectedPinId?: string | null;
  clusterRadiusPx?: number;
  spiderfyScale?: number;
}

/**
 * Dynamically cluster overlapping pins in screen space for the current camera.
 * - Pins within `clusterRadiusPx` collapse into a tappable count cluster.
 * - At high zoom (or when co-located pins share identical coords and `scale >= spiderfyScale`),
 *   pins fan out with a small screen-space offset so every pin is cleanly visible & tappable
 *   without ever displacing their true geographic coordinates into water or another region.
 */
export function clusterPinsForViewport(
  pins: MapPin[],
  params: ClusterViewportParams,
): ViewportMarker[] {
  const {
    canvasW,
    canvasH,
    svgW,
    svgH,
    scale,
    tx,
    ty,
    selectedPinId = null,
    clusterRadiusPx = 34,
    spiderfyScale = 60,
  } = params;

  const margin = 80;
  const projected: { pin: MapPin; sx: number; sy: number }[] = [];
  for (const pin of pins) {
    const pt = svgPointToScreen(
      pin.svgX,
      pin.svgY,
      canvasW,
      canvasH,
      svgW,
      svgH,
      scale,
      tx,
      ty,
    );
    if (
      pt.x < -margin ||
      pt.x > canvasW + margin ||
      pt.y < -margin ||
      pt.y > canvasH + margin
    ) {
      continue;
    }
    projected.push({ pin, sx: pt.x, sy: pt.y });
  }

  const visited = new Set<number>();
  const markers: ViewportMarker[] = [];

  for (let i = 0; i < projected.length; i++) {
    if (visited.has(i)) continue;
    const seed = projected[i];
    if (!seed) continue;

    const group = [seed];
    visited.add(i);

    for (let j = i + 1; j < projected.length; j++) {
      if (visited.has(j)) continue;
      const candidate = projected[j];
      if (!candidate) continue;
      if (Math.hypot(candidate.sx - seed.sx, candidate.sy - seed.sy) <= clusterRadiusPx) {
        group.push(candidate);
        visited.add(j);
      }
    }

    if (group.length === 1) {
      markers.push({
        kind: 'pin',
        pin: seed.pin,
        screenOffsetX: 0,
        screenOffsetY: 0,
      });
      continue;
    }

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    let sumX = 0;
    let sumY = 0;
    for (const item of group) {
      const { svgX, svgY } = item.pin;
      if (svgX < minX) minX = svgX;
      if (svgX > maxX) maxX = svgX;
      if (svgY < minY) minY = svgY;
      if (svgY > maxY) maxY = svgY;
      sumX += svgX;
      sumY += svgY;
    }

    const svgSpan = Math.hypot(maxX - minX, maxY - minY);
    // Keep nearby venues cleanly clustered at regional/metro zoom so pins never drift kilometers
    // away from their true neighborhood; only fan out at neighborhood scale (or truly identical coords).
    const shouldSpiderfy = scale >= spiderfyScale || (svgSpan < 0.05 && scale >= 24);

    if (shouldSpiderfy) {
      if (group.length === 2 && svgSpan >= 0.02) {
        // Fan out a 2-pin pair strictly along their true geographic bearing so relative position stays honest.
        const a = group[0]!;
        const b = group[1]!;
        const dx = b.sx - a.sx;
        const dy = b.sy - a.sy;
        const screenDist = Math.hypot(dx, dy);
        const targetDist = 36;
        const nudge = Math.max(0, (targetDist - screenDist) / 2);
        const ux = screenDist > 0.001 ? dx / screenDist : 1;
        const uy = screenDist > 0.001 ? dy / screenDist : 0;
        markers.push(
          {
            kind: 'pin',
            pin: a.pin,
            screenOffsetX: -ux * nudge,
            screenOffsetY: -uy * nudge,
          },
          {
            kind: 'pin',
            pin: b.pin,
            screenOffsetX: ux * nudge,
            screenOffsetY: uy * nudge,
          },
        );
        continue;
      }

      const radiusPx = group.length <= 3 ? 20 : 26;
      const step = (Math.PI * 2) / group.length;
      group.forEach((item, idx) => {
        const angle = -Math.PI / 2 + idx * step;
        markers.push({
          kind: 'pin',
          pin: item.pin,
          screenOffsetX: Math.cos(angle) * radiusPx,
          screenOffsetY: Math.sin(angle) * radiusPx,
        });
      });
      continue;
    }

    const groupPins = group.map((g) => g.pin);
    markers.push({
      kind: 'cluster',
      id: `cluster-${groupPins.map((p) => p.id).join('_')}`,
      pins: groupPins,
      svgX: sumX / group.length,
      svgY: sumY / group.length,
      bbox: { minX, minY, maxX, maxY },
      hasFullCrag: groupPins.some((p) => p.kind === 'crag-full'),
      hasCrag: groupPins.some((p) => p.kind !== 'gym'),
      hasGym: groupPins.some((p) => p.kind === 'gym'),
      containsSelected: selectedPinId ? groupPins.some((p) => p.id === selectedPinId) : false,
    });
  }

  return markers;
}
