import React, { memo, useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import {
  Pressable,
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
  type SharedValue,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Building2, Mountain } from 'lucide-react-native';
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
import { shape } from '../../theme/shape';
import { typography } from '../../theme/tokens';

const PIN_HIT_SIZE = 44;
const PIN_BADGE_SIZE = 30;
const CLUSTER_BADGE_SIZE = 34;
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

interface MapPinMarkerProps {
  pin: MapPin;
  screenOffsetX: number;
  screenOffsetY: number;
  isSelected: boolean;
  canvasW: number;
  canvasH: number;
  svgW: number;
  svgH: number;
  scale: SharedValue<number>;
  tx: SharedValue<number>;
  ty: SharedValue<number>;
  onSelect: (pin: MapPin) => void;
}

const MapPinMarker = memo(function MapPinMarker({
  pin,
  screenOffsetX,
  screenOffsetY,
  isSelected,
  canvasW,
  canvasH,
  svgW,
  svgH,
  scale,
  tx,
  ty,
  onSelect,
}: MapPinMarkerProps) {
  const { tokens } = useTheme();
  const offsetX = (canvasW - svgW) / 2;
  const offsetY = (canvasH - svgH) / 2;
  const unzoomedX = offsetX + (pin.svgX / VIEWBOX_W) * svgW;
  const unzoomedY = offsetY + (pin.svgY / VIEWBOX_H) * svgH;

  const animatedStyle = useAnimatedStyle(() => {
    const s = scale.get();
    const screenX = canvasW / 2 + tx.get() + (unzoomedX - canvasW / 2) * s + screenOffsetX;
    const screenY = canvasH / 2 + ty.get() + (unzoomedY - canvasH / 2) * s + screenOffsetY;
    return {
      transform: [
        { translateX: screenX - PIN_HIT_SIZE / 2 },
        { translateY: screenY - PIN_HIT_SIZE / 2 },
      ],
    };
  }, [canvasW, canvasH, unzoomedX, unzoomedY, screenOffsetX, screenOffsetY]);

  const isGym = pin.kind === 'gym';
  const isFullCrag = pin.kind === 'crag-full';

  const bg = isSelected || isFullCrag ? tokens.accent.primary : tokens.bg.surface;
  const borderColor = isSelected
    ? tokens.text.primary
    : isGym
      ? tokens.accent.multipitch
      : tokens.accent.primary;
  const iconColor =
    isSelected || isFullCrag
      ? tokens.accent.onPrimary
      : isGym
        ? tokens.accent.multipitch
        : tokens.accent.primary;

  const Icon = isGym ? Building2 : Mountain;

  return (
    <Animated.View
      style={[styles.pinWrap, isSelected && styles.pinWrapSelected, animatedStyle]}
    >
      <Pressable
        testID={`map-pin-${pin.id}`}
        accessibilityRole="button"
        accessibilityLabel={`${pin.name}, ${isGym ? 'indoor gym' : 'outdoor crag'}`}
        accessibilityState={{ selected: isSelected }}
        onPress={() => {
          void Haptics.selectionAsync().catch(() => {});
          onSelect(pin);
        }}
        style={styles.pinHit}
      >
        {isSelected ? (
          <View
            style={[
              styles.pinHalo,
              { borderColor: tokens.accent.primary },
            ]}
          />
        ) : null}
        <View
          style={[
            styles.pinBadge,
            {
              backgroundColor: bg,
              borderColor,
              borderWidth: isSelected ? 2 : 1.5,
            },
          ]}
        >
          <Icon size={14} strokeWidth={1.75} color={iconColor} />
        </View>
      </Pressable>
      {isSelected ? (
        <View
          pointerEvents="none"
          style={[
            styles.pinLabel,
            shape.tag,
            {
              backgroundColor: tokens.bg.surface,
              borderColor: tokens.border.strong,
            },
          ]}
        >
          <Text
            style={[typography.microLabel, styles.pinLabelText, { color: tokens.text.primary }]}
            numberOfLines={1}
          >
            {pin.name}
          </Text>
        </View>
      ) : null}
    </Animated.View>
  );
});

interface ClusterMarkerProps {
  cluster: ViewportClusterItem;
  canvasW: number;
  canvasH: number;
  svgW: number;
  svgH: number;
  scale: SharedValue<number>;
  tx: SharedValue<number>;
  ty: SharedValue<number>;
  onPress: (cluster: ViewportClusterItem) => void;
}

const ClusterMarker = memo(function ClusterMarker({
  cluster,
  canvasW,
  canvasH,
  svgW,
  svgH,
  scale,
  tx,
  ty,
  onPress,
}: ClusterMarkerProps) {
  const { tokens } = useTheme();
  const offsetX = (canvasW - svgW) / 2;
  const offsetY = (canvasH - svgH) / 2;
  const unzoomedX = offsetX + (cluster.svgX / VIEWBOX_W) * svgW;
  const unzoomedY = offsetY + (cluster.svgY / VIEWBOX_H) * svgH;

  const animatedStyle = useAnimatedStyle(() => {
    const s = scale.get();
    const screenX = canvasW / 2 + tx.get() + (unzoomedX - canvasW / 2) * s;
    const screenY = canvasH / 2 + ty.get() + (unzoomedY - canvasH / 2) * s;
    return {
      transform: [
        { translateX: screenX - PIN_HIT_SIZE / 2 },
        { translateY: screenY - PIN_HIT_SIZE / 2 },
      ],
    };
  }, [canvasW, canvasH, unzoomedX, unzoomedY]);

  const filled = cluster.containsSelected || cluster.hasFullCrag;
  const accent = cluster.hasCrag ? tokens.accent.primary : tokens.accent.multipitch;
  const bg = filled ? accent : tokens.bg.surface;
  const fg = filled ? tokens.accent.onPrimary : accent;

  return (
    <Animated.View
      style={[
        styles.pinWrap,
        cluster.containsSelected && styles.pinWrapSelected,
        animatedStyle,
      ]}
    >
      <Pressable
        testID={`map-cluster-${cluster.pins[0]?.id ?? 'group'}`}
        accessibilityRole="button"
        accessibilityLabel={`${cluster.pins.length} climbing locations, tap to zoom in`}
        onPress={() => {
          void Haptics.selectionAsync().catch(() => {});
          onPress(cluster);
        }}
        style={styles.pinHit}
      >
        <View
          style={[
            styles.clusterBadge,
            {
              backgroundColor: bg,
              borderColor: cluster.containsSelected ? tokens.text.primary : accent,
              borderWidth: cluster.containsSelected ? 2 : 1.75,
            },
          ]}
        >
          <Text style={[typography.gradeMono, styles.clusterCount, { color: fg }]}>
            {cluster.pins.length}
          </Text>
        </View>
      </Pressable>
    </Animated.View>
  );
});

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

  const focusCam = useMemo(() => {
    if (!cameraFocus || cameraFocus.regionId === null) {
      return { scale: 1, tx: 0, ty: 0 };
    }
    const target = summaries.find((s) => s.region.id === cameraFocus.regionId);
    if (!target) return { scale: 1, tx: 0, ty: 0 };
    const cam = computeCameraTransform(
      target.focusBox,
      canvasW,
      canvasH,
      topInset,
      bottomReserved,
    );
    return { scale: cam.scale, tx: cam.translateX, ty: cam.translateY };
  }, [cameraFocus, summaries, canvasW, canvasH, topInset, bottomReserved]);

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

  // Programmatic camera flights happen only when the user taps a region, quick chip, or ALL PH.
  useEffect(() => {
    if (!cameraFocus) return;
    animateCameraTo(focusCam.scale, focusCam.tx, focusCam.ty, cameraFocus.regionId ? 400 : 380);
  }, [cameraFocus, focusCam, animateCameraTo]);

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

    const pan = Gesture.Pan()
      .minDistance(10)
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
                  ? Math.max(0.35, 2 / strokeZoom)
                  : hasClimbing
                    ? Math.max(0.3, 1.5 / strokeZoom)
                    : Math.max(0.25, 1 / strokeZoom);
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
              {PH_MAP.roads && (showPins || camState.scale >= 1.35) ? (
                <G pointerEvents="none">
                  {camState.scale >= 1.8 && PH_MAP.roads.secondary ? (
                    <Path
                      testID="ph-roads-secondary"
                      d={PH_MAP.roads.secondary}
                      fill="none"
                      stroke={tokens.topo.roadSecondary}
                      strokeWidth={Math.max(0.16, 0.9 / strokeZoom)}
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
                      strokeWidth={Math.max(0.24, 1.4 / strokeZoom)}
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
        <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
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
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    overflow: 'hidden',
  },
  pinWrap: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: PIN_HIT_SIZE,
    height: PIN_HIT_SIZE,
    alignItems: 'center',
    zIndex: 1,
  },
  pinWrapSelected: {
    zIndex: 20,
  },
  pinHit: {
    width: PIN_HIT_SIZE,
    height: PIN_HIT_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinHalo: {
    position: 'absolute',
    width: PIN_BADGE_SIZE + 10,
    height: PIN_BADGE_SIZE + 10,
    borderRadius: (PIN_BADGE_SIZE + 10) / 2,
    borderWidth: 1.5,
    opacity: 0.7,
  },
  pinBadge: {
    width: PIN_BADGE_SIZE,
    height: PIN_BADGE_SIZE,
    borderRadius: PIN_BADGE_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clusterBadge: {
    width: CLUSTER_BADGE_SIZE,
    height: CLUSTER_BADGE_SIZE,
    borderRadius: CLUSTER_BADGE_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clusterCount: {
    fontSize: 12,
    lineHeight: 14,
  },
  pinLabel: {
    position: 'absolute',
    top: PIN_HIT_SIZE - 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    minWidth: 100,
    maxWidth: 180,
    alignItems: 'center',
  },
  pinLabelText: {
    fontSize: 10,
    lineHeight: 13,
    letterSpacing: 0.5,
  },
});
