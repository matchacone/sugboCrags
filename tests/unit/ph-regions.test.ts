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

  test('loads all 18 regions with 14 active and 4 inactive', () => {
    expect(summaries).toHaveLength(18);
    expect(summaries.filter((s) => s.hasClimbing)).toHaveLength(14);
    expect(summaries.filter((s) => !s.hasClimbing)).toHaveLength(4);
  });

  test('totals 27 outdoor crags and 29 indoor gyms across all regions', () => {
    const crags = summaries.reduce((n, s) => n + s.cragCount, 0);
    const gyms = summaries.reduce((n, s) => n + s.gymCount, 0);
    expect(crags).toBe(27);
    expect(gyms).toBe(29);
  });

  test('Central Visayas includes all 4 Cebu crags, Bohol, and all 3 Cebu gyms at true coords', () => {
    const cv = summaries.find((s) => s.region.id === 'central-visayas');
    expect(cv).toBeDefined();
    expect(cv?.fullCragCount).toBe(4);
    expect(cv?.cragCount).toBe(5);
    expect(cv?.gymCount).toBe(3);
    for (const p of cv!.pins) {
      expect(p.displayX).toBe(p.svgX);
      expect(p.displayY).toBe(p.svgY);
    }
    const ids = new Set(cv?.pins.map((p) => p.id));
    expect(ids.has('cantabaco')).toBe(true);
    expect(ids.has('poog')).toBe(true);
    expect(ids.has('danao')).toBe(true);
    expect(ids.has('mansorela')).toBe(true);
    expect(ids.has('crag-dog-beach')).toBe(true);
    expect(ids.has('rock-on-cebu')).toBe(true);
    expect(ids.has('ape-bouldering')).toBe(true);
    expect(ids.has('habagat-metrosports')).toBe(true);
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

    // Co-located Iloilo gyms fan out in screen space at high zoom without moving SVG coordinates.
    const wv = summaries.find((s) => s.region.id === 'western-visayas')!;
    const iloiloGyms = wv.pins.filter((p) => p.kind === 'gym');
    const metrics = computeOverviewMetrics(canvasW, canvasH);
    const highCam = computeClusterZoomTransform(
      {
        svgX: iloiloGyms[0]!.svgX,
        svgY: iloiloGyms[0]!.svgY,
        bbox: {
          minX: iloiloGyms[0]!.svgX,
          minY: iloiloGyms[0]!.svgY,
          maxX: iloiloGyms[0]!.svgX,
          maxY: iloiloGyms[0]!.svgY,
        },
      },
      canvasW,
      canvasH,
      topInset,
      bottomReserved,
      6,
    );
    const highMarkers = clusterPinsForViewport(iloiloGyms, {
      canvasW,
      canvasH,
      svgW: metrics.svgW,
      svgH: metrics.svgH,
      scale: highCam.scale,
      tx: highCam.translateX,
      ty: highCam.translateY,
    });
    expect(highMarkers.every((m) => m.kind === 'pin')).toBe(true);
    const offsets = new Set(
      highMarkers.map((m) =>
        m.kind === 'pin'
          ? `${m.screenOffsetX.toFixed(1)},${m.screenOffsetY.toFixed(1)}`
          : '',
      ),
    );
    expect(offsets.size).toBe(iloiloGyms.length);
  });

  test('filterRegionPins filters all, crags, and gyms', () => {
    const cv = summaries.find((s) => s.region.id === 'central-visayas')!;
    expect(filterRegionPins(cv.pins, 'all')).toHaveLength(8);
    expect(filterRegionPins(cv.pins, 'crags')).toHaveLength(5);
    expect(filterRegionPins(cv.pins, 'gyms')).toHaveLength(3);
  });

  test('sortActiveRegionsForQuickBar places Central Visayas first', () => {
    const quick = sortActiveRegionsForQuickBar(summaries);
    expect(quick).toHaveLength(14);
    expect(quick[0]?.region.id).toBe('central-visayas');
  });

  test('computeCameraTransform clamps scale and centers focusBox in unobstructed viewport', () => {
    const canvasW = 390;
    const canvasH = 844;
    const topInset = 110;
    const bottomReserved = 330;

    for (const id of ['ncr', 'mimaropa', 'central-visayas']) {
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
