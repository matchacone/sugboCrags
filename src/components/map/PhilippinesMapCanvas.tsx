import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type LayoutChangeEvent,
} from 'react-native';
import Svg, { Circle, Defs, G, Path, Pattern, Rect } from 'react-native-svg';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { PH_MAP } from '../../data';
import {
  MAX_MAP_ZOOM,
  VIEWBOX_H,
  VIEWBOX_W,
  clusterPinsForViewport,
  computeCameraTransform,
  computeClusterZoomTransform,
  computeOverviewMetrics,
  filterRegionPins,
  type MapPin,
  type PinFilter,
  type RegionSummary,
  type ViewportClusterItem,
} from '../../lib/ph-regions';
import { useTheme } from '../../theme/ThemeProvider';
import { hexAlpha } from '../../theme/glass';
import { shape } from '../../theme/shape';
import { primitives, typography } from '../../theme/tokens';
import { ClusterMarker, MapPinMarker, SpiderfyLeader } from './MapMarkers';

const SVG_OVERSCAN = 0.35;

const clamp = (n: number, min: number, max: number) => {
  'worklet';
  return Math.max(min, Math.min(max, n));
};

const clampTranslation = (
  nextTx: number,
  nextTy: number,
  nextScale: number,
  canvasW: number,
  canvasH: number,
  svgW: number,
  svgH: number,
) => {
  'worklet';
  const maxTx = Math.max(canvasW * 0.25, (svgW * nextScale) / 2);
  const maxTy = Math.max(canvasH * 0.25, (svgH * nextScale) / 2);
  return {
    x: clamp(nextTx, -maxTx, maxTx),
    y: clamp(nextTy, -maxTy, maxTy),
  };
};

export interface CameraFocusRequest {
  regionId: string | null;
  nonce: number;
}

export interface PhilippinesMapCanvasProps {
  summaries: RegionSummary[];
  allPins: MapPin[];
  selectedRegionId: string | null;
  selectedPinId: string | null;
  pinFilter: PinFilter;
  cameraFocus: CameraFocusRequest | null;
  topInset: number;
  bottomReserved: number;
  onSelectRegion: (regionId: string) => void;
  onSelectInactiveRegion: (regionName: string) => void;
  onSelectPin: (pin: MapPin) => void;
}

export function PhilippinesMapCanvas({
  summaries,
  allPins,
  selectedRegionId,
  selectedPinId,
  pinFilter,
  cameraFocus,
  topInset,
  bottomReserved,
  onSelectRegion,
  onSelectInactiveRegion,
  onSelectPin,
}: PhilippinesMapCanvasProps) {
  const { tokens } = useTheme();
  const win = useWindowDimensions();
  const [layout, setLayout] = useState({ width: win.width, height: win.height });
  const [camState, setCamState] = useState({ scale: 1, tx: 0, ty: 0 });

  const canvasW = layout.width;
  const canvasH = layout.height;

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width > 0 && height > 0 && (width !== layout.width || height !== layout.height)) {
      setLayout({ width, height });
    }
  };

  const scale = useSharedValue(1);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const savedScale = useSharedValue(1);
  const savedTx = useSharedValue(0);
  const savedTy = useSharedValue(0);
  const focalX = useSharedValue(0);
  const focalY = useSharedValue(0);
  const baseRenderScale = useSharedValue(1);
  const baseRenderTx = useSharedValue(0);
  const baseRenderTy = useSharedValue(0);

  const metrics = useMemo(
    () => computeOverviewMetrics(canvasW, canvasH, VIEWBOX_W, VIEWBOX_H),
    [canvasW, canvasH],
  );

  // Keep latest layout & summary values in a ref so programmatic camera flights fire strictly
  // on new cameraFocus requests — never when bottomReserved changes as the user switches pins.
  const cameraEnvRef = useRef({ summaries, canvasW, canvasH, topInset, bottomReserved });
  useLayoutEffect(() => {
    cameraEnvRef.current = { summaries, canvasW, canvasH, topInset, bottomReserved };
  }, [summaries, canvasW, canvasH, topInset, bottomReserved]);

  const padX = canvasW * SVG_OVERSCAN;
  const padY = canvasH * SVG_OVERSCAN;
  const renderW = canvasW + padX * 2;
  const renderH = canvasH + padY * 2;

  // Keep Reanimated's settled-viewBox baseline in sync with camState synchronously on commit
  // so at rest relScale === 1 and Android renders the SVG at exact 1:1 native pixel resolution.
  useLayoutEffect(() => {
    baseRenderScale.set(camState.scale);
    baseRenderTx.set(camState.tx);
    baseRenderTy.set(camState.ty);
  }, [camState.scale, camState.tx, camState.ty, baseRenderScale, baseRenderTx, baseRenderTy]);

  const dynamicViewBox = useMemo(() => {
    const pxPerSvg = Math.max(0.0001, metrics.baseScale * camState.scale);
    const vbW = renderW / pxPerSvg;
    const vbH = renderH / pxPerSvg;
    const vbX = VIEWBOX_W / 2 - (canvasW / 2 + padX + camState.tx) / pxPerSvg;
    const vbY = VIEWBOX_H / 2 - (canvasH / 2 + padY + camState.ty) / pxPerSvg;
    return `${vbX.toFixed(2)} ${vbY.toFixed(2)} ${vbW.toFixed(2)} ${vbH.toFixed(2)}`;
  }, [canvasW, canvasH, padX, padY, renderW, renderH, metrics.baseScale, camState.scale, camState.tx, camState.ty]);

  const syncCamera = useCallback((nextScale: number, nextTx: number, nextTy: number) => {
    setCamState({ scale: nextScale, tx: nextTx, ty: nextTy });
  }, []);

  const animateCameraTo = useCallback(
    (nextScale: number, nextTx: number, nextTy: number, duration = 360) => {
      const timing = { duration, easing: Easing.out(Easing.cubic) };
      scale.set(
        withTiming(nextScale, timing, (finished) => {
          'worklet';
          if (finished) {
            runOnJS(syncCamera)(nextScale, nextTx, nextTy);
          }
        }),
      );
      tx.set(withTiming(nextTx, timing));
      ty.set(withTiming(nextTy, timing));
      savedScale.set(nextScale);
      savedTx.set(nextTx);
      savedTy.set(nextTy);
    },
    [scale, tx, ty, savedScale, savedTx, savedTy, syncCamera],
  );

  // Programmatic camera flights happen ONLY when the user explicitly triggers a new focus request
  // (tapping a region, quick chip, or ALL PH).
  useEffect(() => {
    if (!cameraFocus) return;
    if (cameraFocus.regionId === null) {
      animateCameraTo(1, 0, 0, 380);
      return;
    }
    const env = cameraEnvRef.current;
    const target = env.summaries.find((s) => s.region.id === cameraFocus.regionId);
    if (!target) {
      animateCameraTo(1, 0, 0, 380);
      return;
    }
    const cam = computeCameraTransform(
      target.focusBox,
      env.canvasW,
      env.canvasH,
      env.topInset,
      env.bottomReserved,
    );
    animateCameraTo(cam.scale, cam.translateX, cam.translateY, 400);
  }, [cameraFocus, animateCameraTo]);

  const handleClusterPress = useCallback(
    (cluster: ViewportClusterItem) => {
      const cam = computeClusterZoomTransform(
        cluster,
        canvasW,
        canvasH,
        topInset,
        bottomReserved,
        camState.scale,
      );
      animateCameraTo(cam.scale, cam.translateX, cam.translateY, 340);
    },
    [canvasW, canvasH, topInset, bottomReserved, camState.scale, animateCameraTo],
  );

  const gesture = useMemo(() => {
    const svgW = metrics.svgW;
    const svgH = metrics.svgH;

    const pinch = Gesture.Pinch()
      .onStart((e) => {
        savedScale.set(scale.get());
        savedTx.set(tx.get());
        savedTy.set(ty.get());
        focalX.set(e.focalX - canvasW / 2);
        focalY.set(e.focalY - canvasH / 2);
      })
      .onUpdate((e) => {
        const prevS = savedScale.get();
        const nextS = clamp(prevS * e.scale, 1, MAX_MAP_ZOOM);
        const ratio = nextS / prevS;
        const fx = focalX.get();
        const fy = focalY.get();
        const rawTx = fx - (fx - savedTx.get()) * ratio;
        const rawTy = fy - (fy - savedTy.get()) * ratio;
        const clamped = clampTranslation(rawTx, rawTy, nextS, canvasW, canvasH, svgW, svgH);
        scale.set(nextS);
        tx.set(clamped.x);
        ty.set(clamped.y);
      })
      .onFinalize(() => {
        const s = scale.get();
        const x = tx.get();
        const y = ty.get();
        savedScale.set(s);
        savedTx.set(x);
        savedTy.set(y);
        runOnJS(syncCamera)(s, x, y);
      });

    // Restrict pan to single-finger drags so two-finger pinch never races on savedTx/savedTy.
    const pan = Gesture.Pan()
      .minDistance(10)
      .maxPointers(1)
      .onStart(() => {
        savedTx.set(tx.get());
        savedTy.set(ty.get());
      })
      .onUpdate((e) => {
        const s = scale.get();
        const clamped = clampTranslation(
          savedTx.get() + e.translationX,
          savedTy.get() + e.translationY,
          s,
          canvasW,
          canvasH,
          svgW,
          svgH,
        );
        tx.set(clamped.x);
        ty.set(clamped.y);
      })
      .onFinalize(() => {
        const s = scale.get();
        const x = tx.get();
        const y = ty.get();
        savedTx.set(x);
        savedTy.set(y);
        runOnJS(syncCamera)(s, x, y);
      });

    const doubleTap = Gesture.Tap()
      .numberOfTaps(2)
      .maxDuration(250)
      .onEnd((e, success) => {
        if (!success) return;
        const prevS = scale.get();
        const nextS = clamp(prevS * 2.2, 1, MAX_MAP_ZOOM);
        const ratio = nextS / prevS;
        const fx = e.x - canvasW / 2;
        const fy = e.y - canvasH / 2;
        const rawTx = fx - (fx - tx.get()) * ratio;
        const rawTy = fy - (fy - ty.get()) * ratio;
        const clamped = clampTranslation(rawTx, rawTy, nextS, canvasW, canvasH, svgW, svgH);
        const timing = { duration: 280, easing: Easing.out(Easing.cubic) };
        scale.set(
          withTiming(nextS, timing, (finished) => {
            'worklet';
            if (finished) {
              runOnJS(syncCamera)(nextS, clamped.x, clamped.y);
            }
          }),
        );
        tx.set(withTiming(clamped.x, timing));
        ty.set(withTiming(clamped.y, timing));
        savedScale.set(nextS);
        savedTx.set(clamped.x);
        savedTy.set(clamped.y);
      });

    return Gesture.Simultaneous(pinch, pan, doubleTap);
  }, [
    canvasW,
    canvasH,
    metrics.svgW,
    metrics.svgH,
    scale,
    tx,
    ty,
    savedScale,
    savedTx,
    savedTy,
    focalX,
    focalY,
    syncCamera,
  ]);

  const mapAnimatedStyle = useAnimatedStyle(() => {
    const s0 = Math.max(0.001, baseRenderScale.get());
    const relScale = scale.get() / s0;
    const relTx = tx.get() - baseRenderTx.get() * relScale;
    const relTy = ty.get() - baseRenderTy.get() * relScale;
    return {
      transform: [
        { translateX: relTx },
        { translateY: relTy },
        { scale: relScale },
      ],
    };
  });

  // Render order: inactive -> active (largest first so NCR renders on top) -> selected last.
  const orderedSummaries = useMemo(() => {
    const isSmall = (s: RegionSummary) =>
      s.region.bbox.maxX - s.region.bbox.minX < 60 ||
      s.region.bbox.maxY - s.region.bbox.minY < 60;

    const inactive = summaries.filter((s) => !s.hasClimbing);
    const activeUnselected = summaries
      .filter((s) => s.hasClimbing && s.region.id !== selectedRegionId)
      .sort((a, b) => Number(isSmall(a)) - Number(isSmall(b)));
    const selected = summaries.filter((s) => s.region.id === selectedRegionId);

    return [...inactive, ...activeUnselected, ...selected];
  }, [summaries, selectedRegionId]);

  const showPins = selectedRegionId !== null || camState.scale >= 1.45;
  const showRoads = Boolean(PH_MAP.roads && (showPins || camState.scale >= 1.35));

  // All pins across ALL Philippine regions are visible & interactive once zoomed in (zero dead zones).
  const viewportMarkers = useMemo(() => {
    if (!showPins) return [];
    const filtered = filterRegionPins(allPins, pinFilter);
    return clusterPinsForViewport(filtered, {
      canvasW,
      canvasH,
      svgW: metrics.svgW,
      svgH: metrics.svgH,
      scale: camState.scale,
      tx: camState.tx,
      ty: camState.ty,
      selectedPinId,
    });
  }, [
    showPins,
    allPins,
    pinFilter,
    canvasW,
    canvasH,
    metrics.svgW,
    metrics.svgH,
    camState.scale,
    camState.tx,
    camState.ty,
    selectedPinId,
  ]);

  const strokeZoom = Math.max(1, camState.scale);

  return (
    <View style={[styles.root, { backgroundColor: tokens.bg.canvas }]} onLayout={onLayout}>
      {/* Technical dot-grid backdrop */}
      <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <Pattern id="ph-dot-grid" width={20} height={20} patternUnits="userSpaceOnUse">
            <Circle cx={2} cy={2} r={1} fill={tokens.topo.dotGrid} />
          </Pattern>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#ph-dot-grid)" />
      </Svg>

      <GestureDetector gesture={gesture}>
        <Animated.View style={[StyleSheet.absoluteFill, mapAnimatedStyle]}>
          <View
            style={{
              position: 'absolute',
              left: -padX,
              top: -padY,
              width: renderW,
              height: renderH,
            }}
          >
            <Svg
              width={renderW}
              height={renderH}
              viewBox={dynamicViewBox}
              testID="philippines-map-svg"
            >
              {orderedSummaries.map((summary) => {
                const { region, hasClimbing } = summary;
                const isSelected = region.id === selectedRegionId;
                const fill = !hasClimbing
                  ? tokens.topo.rockFill
                  : isSelected
                    ? tokens.topo.regionSelectedFill
                    : tokens.topo.regionActiveFill;
                const stroke = hasClimbing
                  ? tokens.accent.primary
                  : tokens.topo.regionStroke;
                const strokeWidth = isSelected
                  ? Math.max(0.015, 2 / strokeZoom)
                  : hasClimbing
                    ? Math.max(0.012, 1.5 / strokeZoom)
                    : Math.max(0.01, 1 / strokeZoom);
                const isSmallRegion =
                  region.bbox.maxX - region.bbox.minX < 60 ||
                  region.bbox.maxY - region.bbox.minY < 60;

                const handlePress = () => {
                  if (hasClimbing) {
                    if (region.id === selectedRegionId) return;
                    void Haptics.selectionAsync().catch(() => {});
                    onSelectRegion(region.id);
                  } else {
                    onSelectInactiveRegion(region.name);
                  }
                };

                return (
                  <G key={region.id}>
                    <Path
                      testID={`map-region-${region.id}`}
                      accessibilityLabel={region.name}
                      d={region.path}
                      fill={fill}
                      stroke={stroke}
                      strokeWidth={strokeWidth}
                      strokeLinejoin="round"
                      onPress={handlePress}
                    />
                    {hasClimbing && isSmallRegion ? (
                      <Circle
                        cx={region.labelPoint.x}
                        cy={region.labelPoint.y}
                        r={34 / strokeZoom}
                        fill="transparent"
                        onPress={handlePress}
                      />
                    ) : null}
                    {!showPins && hasClimbing ? (
                      <Circle
                        cx={region.labelPoint.x}
                        cy={region.labelPoint.y}
                        r={6.5}
                        fill={tokens.text.primary}
                        stroke={tokens.bg.canvas}
                        strokeWidth={2.5}
                        onPress={handlePress}
                      />
                    ) : null}
                  </G>
                );
              })}

              {/* Zoom-progressive offline Philippine road network (non-interactive) */}
              {showRoads && PH_MAP.roads ? (
                <G pointerEvents="none">
                  {camState.scale >= 1.8 && PH_MAP.roads.secondary ? (
                    <Path
                      testID="ph-roads-secondary"
                      d={PH_MAP.roads.secondary}
                      fill="none"
                      stroke={tokens.topo.roadSecondary}
                      strokeWidth={Math.max(0.008, 0.9 / strokeZoom)}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  ) : null}
                  {PH_MAP.roads.major ? (
                    <Path
                      testID="ph-roads-major"
                      d={PH_MAP.roads.major}
                      fill="none"
                      stroke={tokens.topo.roadMajor}
                      strokeWidth={Math.max(0.012, 1.4 / strokeZoom)}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  ) : null}
                </G>
              ) : null}
            </Svg>
          </View>
        </Animated.View>
      </GestureDetector>

      {/* Screen-space interactive pins & zoom-aware clusters across all visible regions */}
      {showPins ? (
        <View
          style={[styles.pinsClip, { bottom: Math.max(0, bottomReserved - primitives.spacing.xs) }]}
          pointerEvents="box-none"
        >
          {viewportMarkers.map((marker) =>
            marker.kind === 'pin' &&
            (Math.abs(marker.screenOffsetX) > 0.5 || Math.abs(marker.screenOffsetY) > 0.5) ? (
              <SpiderfyLeader
                key={`leader-${marker.pin.id}`}
                pin={marker.pin}
                screenOffsetX={marker.screenOffsetX}
                screenOffsetY={marker.screenOffsetY}
                canvasW={canvasW}
                canvasH={canvasH}
                svgW={metrics.svgW}
                svgH={metrics.svgH}
                scale={scale}
                tx={tx}
                ty={ty}
              />
            ) : null,
          )}
          {viewportMarkers.map((marker) =>
            marker.kind === 'cluster' ? (
              <ClusterMarker
                key={marker.id}
                cluster={marker}
                canvasW={canvasW}
                canvasH={canvasH}
                svgW={metrics.svgW}
                svgH={metrics.svgH}
                scale={scale}
                tx={tx}
                ty={ty}
                onPress={handleClusterPress}
              />
            ) : (
              <MapPinMarker
                key={marker.pin.id}
                pin={marker.pin}
                screenOffsetX={marker.screenOffsetX}
                screenOffsetY={marker.screenOffsetY}
                isSelected={marker.pin.id === selectedPinId}
                canvasW={canvasW}
                canvasH={canvasH}
                svgW={metrics.svgW}
                svgH={metrics.svgH}
                scale={scale}
                tx={tx}
                ty={ty}
                onSelect={onSelectPin}
              />
            ),
          )}
        </View>
      ) : null}

      {/* Visible ODbL attribution whenever OpenStreetMap highway vectors are displayed */}
      {showRoads ? (
        <View
          pointerEvents="none"
          testID="map-osm-attribution"
          style={[
            styles.attribution,
            shape.tag,
            {
              top: topInset - 4,
              backgroundColor: hexAlpha(tokens.bg.surface, 0.88),
              borderColor: tokens.border.hairline,
            },
          ]}
        >
          <Text style={[typography.specMono, styles.attributionText, { color: tokens.text.secondary }]}>
            Roads © OpenStreetMap contributors
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    overflow: 'hidden',
  },
  pinsClip: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    overflow: 'hidden',
  },
  attribution: {
    position: 'absolute',
    right: primitives.spacing.lg,
    borderWidth: 1,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  attributionText: {
    fontSize: 9,
    lineHeight: 12,
  },
});
