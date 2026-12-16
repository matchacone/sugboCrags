import {
  buildRegionSummaries,
  clusterPinsForViewport,
  computeCameraTransform,
  computeClusterZoomTransform,
  computeOverviewMetrics,
  filterRegionPins,
  sortActiveRegionsForQuickBar,
} from '../../src/lib/ph-regions';

describe('ph-regions', () => {
  const summaries = buildRegionSummaries();

  test('loads all 18 regions with 10 active and 8 inactive', () => {
    expect(summaries).toHaveLength(18);
    expect(summaries.filter((s) => s.hasClimbing)).toHaveLength(10);
    expect(summaries.filter((s) => !s.hasClimbing)).toHaveLength(8);
  });

  test('totals 12 established outdoor crags and 19 open indoor gyms across all regions', () => {
    const crags = summaries.reduce((n, s) => n + s.cragCount, 0);
    const gyms = summaries.reduce((n, s) => n + s.gymCount, 0);
    expect(crags).toBe(12);
    expect(gyms).toBe(19);
  });

  test('Central Visayas includes all 4 Cebu crags and 2 open Cebu gyms (excluding coming-soon/unknown)', () => {
    const cv = summaries.find((s) => s.region.id === 'central-visayas');
    expect(cv).toBeDefined();
    expect(cv?.fullCragCount).toBe(4);
    expect(cv?.cragCount).toBe(4);
    expect(cv?.gymCount).toBe(2);
    for (const p of cv!.pins) {
      expect(p.svgX).toBeGreaterThanOrEqual(0);
      expect(p.svgX).toBeLessThanOrEqual(1000);
      expect(p.svgY).toBeGreaterThanOrEqual(0);
      expect(p.svgY).toBeLessThanOrEqual(1400);
    }
    const ids = new Set(cv?.pins.map((p) => p.id));
    expect(ids.has('cantabaco')).toBe(true);
    expect(ids.has('poog')).toBe(true);
    expect(ids.has('danao')).toBe(true);
    expect(ids.has('mansorela')).toBe(true);
    expect(ids.has('rock-on-cebu')).toBe(true);
    expect(ids.has('habagat-metrosports')).toBe(true);
    expect(ids.has('ape-bouldering')).toBe(false);
    expect(ids.has('crag-dog-beach')).toBe(false);
  });

  test('excludes unverified gyms and unknown-status regional crags across all regions', () => {
    const allIds = new Set(summaries.flatMap((s) => s.pins.map((p) => p.id)));
    expect(allIds.has('el-nido')).toBe(false);
    expect(allIds.has('masungi')).toBe(false);
    for (const id of ['siargao-climbing', 'antonia-gigantes', 'tubungan-iloilo']) expect(allIds.has(id)).toBe(false);
  });

  test.each([
    ['ncr', 'good-climbs-eton-centris'],
    ['ncr', 'hangar-8-magnolia'],
    ['calabarzon', 'climb-shack-lipa'],
    ['caraga', 'tropeak-climbing-siargao'],
    ['davao', 'boulder24-davao'],
  ])('shows an open gym in %s: %s', (region, id) => {
    expect(summaries.find((s) => s.region.id === region)?.pins.some((pin) => pin.id === id)).toBe(true);
  });

  test('clusters overlapping pins at region zoom and separates / spiderfies them at high zoom', () => {
    const canvasW = 390;
    const canvasH = 844;
    const topInset = 110;
    const bottomReserved = 330;
    const cv = summaries.find((s) => s.region.id === 'central-visayas')!;
    const cam = computeCameraTransform(cv.focusBox, canvasW, canvasH, topInset, bottomReserved);

    const lowZoomMarkers = clusterPinsForViewport(cv.pins, {
      canvasW,
      canvasH,
      svgW: cam.svgW,
      svgH: cam.svgH,
      scale: cam.scale,
      tx: cam.translateX,
      ty: cam.translateY,
    });
    // At Region 7 overview zoom, nearby Cebu pins collapse into clusters so none overlap.
    const clusters = lowZoomMarkers.filter((m) => m.kind === 'cluster');
    expect(clusters.length).toBeGreaterThanOrEqual(1);
    const totalRepresented = lowZoomMarkers.reduce(
      (sum, m) => sum + (m.kind === 'cluster' ? m.pins.length : 1),
      0,
    );
    expect(totalRepresented).toBe(cv.pins.length);

    // Tapping a cluster computes a deeper zoom transform centered on the cluster.
    const firstCluster = clusters[0]!;
    const zoomedCam = computeClusterZoomTransform(
      firstCluster,
      canvasW,
      canvasH,
      topInset,
      bottomReserved,
      cam.scale,
    );
    expect(zoomedCam.scale).toBeGreaterThan(cam.scale);

    // Nearby Lahug gyms (~550m apart) stay cleanly clustered at regional/metro zoom (no 12km drift),
    // then fan out strictly along their true NE/SW bearing at neighborhood scale (>= 60x).
    const cebuGyms = cv.pins.filter((p) => p.kind === 'gym');
    const metrics = computeOverviewMetrics(canvasW, canvasH);
    const lahugCenter = {
      svgX: (cebuGyms[0]!.svgX + cebuGyms[1]!.svgX) / 2,
      svgY: (cebuGyms[0]!.svgY + cebuGyms[1]!.svgY) / 2,
      bbox: {
        minX: Math.min(cebuGyms[0]!.svgX, cebuGyms[1]!.svgX),
        minY: Math.min(cebuGyms[0]!.svgY, cebuGyms[1]!.svgY),
        maxX: Math.max(cebuGyms[0]!.svgX, cebuGyms[1]!.svgX),
        maxY: Math.max(cebuGyms[0]!.svgY, cebuGyms[1]!.svgY),
      },
    };
    const midZoom = computeClusterZoomTransform(lahugCenter, canvasW, canvasH, topInset, bottomReserved, 6);
    expect(midZoom.scale).toBeGreaterThanOrEqual(60);

    // At 12x metro zoom, the two Lahug gyms stay grouped as a single accurate cluster.
    const metroMarkers = clusterPinsForViewport(cebuGyms, {
      canvasW,
      canvasH,
      svgW: metrics.svgW,
      svgH: metrics.svgH,
      scale: 12,
      tx: -(metrics.offsetX + (lahugCenter.svgX / 1000) * metrics.svgW - canvasW / 2) * 12,
      ty: -(metrics.offsetY + (lahugCenter.svgY / 1400) * metrics.svgH - canvasH / 2) * 12,
    });
    expect(metroMarkers).toHaveLength(1);
    expect(metroMarkers[0]?.kind).toBe('cluster');

    // At neighborhood zoom, they separate along their real NE (Rock On) / SW (Habagat) bearing.
    const highMarkers = clusterPinsForViewport(cebuGyms, {
      canvasW,
      canvasH,
      svgW: metrics.svgW,
      svgH: metrics.svgH,
      scale: midZoom.scale,
      tx: midZoom.translateX,
      ty: midZoom.translateY,
    });
    expect(highMarkers.every((m) => m.kind === 'pin')).toBe(true);
    const rockOn = highMarkers.find((m) => m.kind === 'pin' && m.pin.id === 'rock-on-cebu');
    const habagat = highMarkers.find((m) => m.kind === 'pin' && m.pin.id === 'habagat-metrosports');
    expect(rockOn?.kind === 'pin' && habagat?.kind === 'pin').toBe(true);
    if (rockOn?.kind === 'pin' && habagat?.kind === 'pin') {
      expect(rockOn.screenOffsetX).toBeGreaterThan(habagat.screenOffsetX);
      expect(rockOn.screenOffsetY).toBeLessThan(habagat.screenOffsetY);
    }

    // Iloilo's two gyms now have distinct real-world coordinates (Calumpang vs Mandurriao).
    const wv = summaries.find((s) => s.region.id === 'western-visayas')!;
    const iloiloGyms = wv.pins.filter((p) => p.kind === 'gym');
    expect(iloiloGyms).toHaveLength(2);
    expect(iloiloGyms[0]!.svgX).not.toBe(iloiloGyms[1]!.svgX);
    expect(iloiloGyms[0]!.svgY).not.toBe(iloiloGyms[1]!.svgY);
  });

  test('filterRegionPins filters all, crags, and gyms', () => {
    const cv = summaries.find((s) => s.region.id === 'central-visayas')!;
    expect(filterRegionPins(cv.pins, 'all')).toHaveLength(6);
    expect(filterRegionPins(cv.pins, 'crags')).toHaveLength(4);
    expect(filterRegionPins(cv.pins, 'gyms')).toHaveLength(2);
  });

  test('sortActiveRegionsForQuickBar places Central Visayas first', () => {
    const quick = sortActiveRegionsForQuickBar(summaries);
    expect(quick).toHaveLength(10);
    expect(quick[0]?.region.id).toBe('central-visayas');
  });

  test('computeCameraTransform clamps scale and centers focusBox in unobstructed viewport', () => {
    const canvasW = 390;
    const canvasH = 844;
    const topInset = 110;
    const bottomReserved = 330;

    for (const id of ['ncr', 'western-visayas', 'central-visayas']) {
      const reg = summaries.find((s) => s.region.id === id)!;
      const cam = computeCameraTransform(reg.focusBox, canvasW, canvasH, topInset, bottomReserved);
      expect(cam.scale).toBeGreaterThanOrEqual(1.5);
      expect(cam.scale).toBeLessThanOrEqual(8.0);

      const cx = (reg.focusBox.minX + reg.focusBox.maxX) / 2;
      const cy = (reg.focusBox.minY + reg.focusBox.maxY) / 2;
      const unzoomedX = cam.offsetX + (cx / 1000) * cam.svgW;
      const unzoomedY = cam.offsetY + (cy / 1400) * cam.svgH;
      const screenX = canvasW / 2 + cam.translateX + (unzoomedX - canvasW / 2) * cam.scale;
      const screenY = canvasH / 2 + cam.translateY + (unzoomedY - canvasH / 2) * cam.scale;

      expect(screenX).toBeCloseTo(canvasW / 2, 1);
      expect(screenY).toBeGreaterThanOrEqual(topInset);
      expect(screenY).toBeLessThanOrEqual(canvasH - bottomReserved);
    }
  });
});
