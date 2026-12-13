import React, { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Building2, Mountain } from 'lucide-react-native';
import {
  VIEWBOX_H,
  VIEWBOX_W,
  type MapPin,
  type ViewportClusterItem,
} from '../../lib/ph-regions';
import { useTheme } from '../../theme/ThemeProvider';
import { shape } from '../../theme/shape';
import { typography } from '../../theme/tokens';

/** Minimum 48x48dp touch target per Android ergonomics & SPEC §8. */
const PIN_HIT_SIZE = 48;
const PIN_BADGE_SIZE = 30;
const CLUSTER_BADGE_SIZE = 34;
const ANCHOR_DOT_SIZE = 6;

export interface SpiderfyLeaderProps {
  pin: MapPin;
  screenOffsetX: number;
  screenOffsetY: number;
  canvasW: number;
  canvasH: number;
  svgW: number;
  svgH: number;
  scale: SharedValue<number>;
  tx: SharedValue<number>;
  ty: SharedValue<number>;
}

/**
 * Non-interactive anchor dot + hairline leader connecting a spiderfied badge back to its exact
 * geographic coordinate on the map. Rendered behind badges so Android hit-testing stays unclipped.
 */
export const SpiderfyLeader = memo(function SpiderfyLeader({
  pin,
  screenOffsetX,
  screenOffsetY,
  canvasW,
  canvasH,
  svgW,
  svgH,
  scale,
  tx,
  ty,
}: SpiderfyLeaderProps) {
  const { tokens } = useTheme();
  const offsetX = (canvasW - svgW) / 2;
  const offsetY = (canvasH - svgH) / 2;
  const unzoomedX = offsetX + (pin.svgX / VIEWBOX_W) * svgW;
  const unzoomedY = offsetY + (pin.svgY / VIEWBOX_H) * svgH;

  const len = Math.hypot(screenOffsetX, screenOffsetY);
  const angleRad = Math.atan2(screenOffsetY, screenOffsetX);

  const anchorStyle = useAnimatedStyle(() => {
    const s = scale.get();
    const screenX = canvasW / 2 + tx.get() + (unzoomedX - canvasW / 2) * s;
    const screenY = canvasH / 2 + ty.get() + (unzoomedY - canvasH / 2) * s;
    return {
      transform: [
        { translateX: screenX - ANCHOR_DOT_SIZE / 2 },
        { translateY: screenY - ANCHOR_DOT_SIZE / 2 },
      ],
    };
  }, [canvasW, canvasH, unzoomedX, unzoomedY]);

  const lineStyle = useAnimatedStyle(() => {
    const s = scale.get();
    const screenX = canvasW / 2 + tx.get() + (unzoomedX - canvasW / 2) * s;
    const screenY = canvasH / 2 + ty.get() + (unzoomedY - canvasH / 2) * s;
    return {
      transform: [
        { translateX: screenX + screenOffsetX / 2 - len / 2 },
        { translateY: screenY + screenOffsetY / 2 - 0.75 },
        { rotate: `${angleRad}rad` },
      ],
    };
  }, [canvasW, canvasH, unzoomedX, unzoomedY, screenOffsetX, screenOffsetY, len, angleRad]);

  const accent = pin.kind === 'gym' ? tokens.accent.multipitch : tokens.accent.primary;

  return (
    <>
      <Animated.View
        pointerEvents="none"
        testID={`map-leader-${pin.id}`}
        style={[
          styles.leaderLine,
          { width: len, backgroundColor: accent },
          lineStyle,
        ]}
      />
      <Animated.View
        pointerEvents="none"
        testID={`map-anchor-${pin.id}`}
        style={[
          styles.anchorDot,
          { backgroundColor: accent, borderColor: tokens.bg.canvas },
          anchorStyle,
        ]}
      />
    </>
  );
});

export interface MapPinMarkerProps {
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

export const MapPinMarker = memo(function MapPinMarker({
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

export interface ClusterMarkerProps {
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

export const ClusterMarker = memo(function ClusterMarker({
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

const styles = StyleSheet.create({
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
  leaderLine: {
    position: 'absolute',
    left: 0,
    top: 0,
    height: 1.5,
    opacity: 0.75,
    zIndex: 0,
  },
  anchorDot: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: ANCHOR_DOT_SIZE,
    height: ANCHOR_DOT_SIZE,
    borderRadius: ANCHOR_DOT_SIZE / 2,
    borderWidth: 1,
    zIndex: 0,
  },
});
