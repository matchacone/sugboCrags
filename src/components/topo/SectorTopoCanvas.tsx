import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, G, Pattern, Polyline, Rect } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { panelsFor, type TopoPanel } from '../../data/topos';
import type { Route, Sector } from '../../data/schema';
import { useTheme } from '../../theme/ThemeProvider';
import { primitives, typography } from '../../theme/tokens';
import { InstrumentButton } from '../ui/Primitives';

export function boundPan(value: number, size: number, scale: number) {
  'worklet';
  const edge = size * (scale - 1) / 2;
  return Math.max(-edge, Math.min(edge, value));
}

interface PlotProps {
  panel: TopoPanel;
  selected?: number;
  pick: (number: number) => void;
  expanded: boolean;
}

function Plot({ panel, selected, pick, expanded }: PlotProps) {
  const { tokens } = useTheme();
  const screen = useWindowDimensions();
  const [width, setWidth] = useState(screen.width);
  const [zoomed, setZoomed] = useState(false);
  const height = Math.min(screen.height * (expanded ? 0.63 : 0.44), Math.max(210, width * panel.height / 1000));
  const scale = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const start = useSharedValue(1);
  const sx = useSharedValue(0);
  const sy = useSharedValue(0);
  const panX = useSharedValue(0);
  const panY = useSharedValue(0);
  const reset = () => {
    scale.set(1);
    x.set(0);
    y.set(0);
    setZoomed(false);
  };
  const pinch = Gesture.Pinch().onStart((e) => {
    start.set(scale.get());
    sx.set(e.focalX - width / 2 - x.get());
    sy.set(e.focalY - height / 2 - y.get());
  }).onUpdate((e) => {
    const next = Math.min(3, Math.max(1, start.get() * e.scale));
    scale.set(next);
    x.set(boundPan(e.focalX - width / 2 - sx.get() * next / start.get(), width, next));
    y.set(boundPan(e.focalY - height / 2 - sy.get() * next / start.get(), height, next));
  }).onFinalize(() => runOnJS(setZoomed)(scale.get() > 1));
  const pan = Gesture.Pan().enabled(zoomed).maxPointers(1).minDistance(5).onStart(() => {
    panX.set(x.get());
    panY.set(y.get());
  }).onUpdate((e) => {
    if (e.numberOfPointers !== 1) return;
    x.set(boundPan(panX.get() + e.translationX, width, scale.get()));
    y.set(boundPan(panY.get() + e.translationY, height, scale.get()));
  });
  const double = Gesture.Tap().numberOfTaps(2).onEnd((e, ok) => {
    if (!ok) return;
    const next = scale.get() > 1 ? 1 : 2;
    scale.set(next);
    x.set(boundPan(width / 2 - e.x, width, next));
    y.set(boundPan(height / 2 - e.y, height, next));
    runOnJS(setZoomed)(next > 1);
  });
  const transform = useAnimatedStyle(() => ({
    transform: [{ translateX: x.get() }, { translateY: y.get() }, { scale: scale.get() }],
  }));
  const units = Math.max(1040 / width, (panel.height + 40) / height);
  // Prefer the base route when an unresolved extension has only the same lower trace.
  const lines = Object.entries(panel.lines).sort(([a], [b]) =>
    Number(+a === selected) - Number(+b === selected) || Number(!!panel.notes?.[b]) - Number(!!panel.notes?.[a]));
  return (
    <>
      <GestureDetector gesture={Gesture.Simultaneous(pinch, pan, double)}>
        <View collapsable={false} testID="topo-plot" onLayout={(e) => {
          const w = e.nativeEvent.layout.width;
          if (w && w !== width) { setWidth(w); reset(); }
        }} style={{ height, overflow: 'hidden', backgroundColor: tokens.topo.rockFill }}>
          <Animated.View style={[StyleSheet.absoluteFill, transform]}>
            <Svg width="100%" height="100%" viewBox={`-20 -20 1040 ${panel.height + 40}`}>
              <Defs>
                <Pattern id="dots" width="40" height="40" patternUnits="userSpaceOnUse">
                  <Circle cx={20} cy={20} r={2.5} fill={tokens.topo.dotGrid} />
                </Pattern>
              </Defs>
              <Rect width={1000} height={panel.height} fill="url(#dots)" />
              {panel.rock.map((points, i) => (
                <Polyline key={i} points={points} fill="none" stroke={tokens.text.secondary} opacity={0.38} strokeWidth={units} />
              ))}
              {lines.map(([number, points]) => {
                const active = +number === selected;
                const color = active ? tokens.topo.lineActive : selected ? tokens.topo.lineDimmed : tokens.topo.lineDefault;
                const [cx, cy] = points.trim().split(/\s+/)[0]!.split(',');
                return (
                  <G key={number}>
                    <Polyline testID={'topo-line-' + number} points={points} stroke={color} fill="none"
                      strokeWidth={(active ? 3 : 2) * units} strokeLinejoin="round" />
                    {panel.alternatives?.[number]?.map((variant) => (
                      <G key={variant}>
                        <Polyline points={variant} stroke={color} fill="none" strokeWidth={2 * units}
                          strokeDasharray={[4 * units, 3 * units]} />
                        <Polyline points={variant} stroke="transparent" fill="none"
                          strokeWidth={20 * units} onPress={() => pick(+number)} />
                      </G>
                    ))}
                    <Circle cx={cx} cy={cy} r={units * (active ? 4 : 2)} fill={color} />
                    <Polyline testID={'topo-hit-' + number} points={points} stroke="transparent" fill="none"
                      strokeWidth={20 * units} onPress={() => pick(+number)} />
                  </G>
                );
              })}
            </Svg>
          </Animated.View>
        </View>
      </GestureDetector>
      <View style={styles.controls}>
        <Text style={[styles.flex, typography.specMono, { color: tokens.text.secondary }]}>
          Lilay Marquez / CRCC 2026 · p. {panel.page} · Schematic only
        </Text>
        <InstrumentButton compact label={zoomed ? 'Reset' : 'Zoom in'} onPress={() => {
          if (zoomed) reset();
          else { scale.set(2); setZoomed(true); }
        }} />
      </View>
    </>
  );
}

interface Props {
  sector: Sector;
  selected?: Route;
  onSelect: (route: Route) => void;
  onLocate: (route: Route) => void;
}

export function SectorTopoCanvas({ sector, selected, onSelect, onLocate }: Props) {
  const { tokens } = useTheme();
  const insets = useSafeAreaInsets();
  const [inlineHeight, setInlineHeight] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [index, setIndex] = useState(0);
  const panels = panelsFor(sector);
  const [previous, setPrevious] = useState<string>();
  if (previous !== selected?.id) {
    setPrevious(selected?.id);
    if (selected && !panels[index]?.lines[selected.topoNumber]) {
      const match = panels.findIndex((p) => p.lines[selected.topoNumber]);
      if (match >= 0) setIndex(match);
    }
  }
  const panel = panels[index];
  if (!panel) return null;
  const routes = sector.routes.filter((r) => panel.lines[r.topoNumber]);
  if (sector.topoDirection === 'right-to-left') routes.reverse();
  const active = routes.find((r) => r.id === selected?.id);
  const pick = (n: number, locate = false) => {
    const route = routes.find((r) => r.topoNumber === n);
    if (!route) return;
    void Haptics.selectionAsync().catch(() => {});
    onSelect(route);
    if (locate && !expanded && !panel.notes?.[n]) onLocate(route);
  };
  const content = (
    <View style={styles.wrap}>
      <View style={styles.controls}>
        {panels.length > 1 ? panels.map((p, i) => (
          <InstrumentButton key={p.panel} label={p.panel} compact active={index === i}
            testID={'panel-' + p.panel} onPress={() => setIndex(i)} />
        )) : (
          <Text style={[typography.microLabel, { color: tokens.text.primary }]}>
            {sector.topoDirection === 'right-to-left' ? '20 ← 1' : 'Route topo'}
          </Text>
        )}
        <InstrumentButton compact label={expanded ? 'Close' : 'Expand'} testID="topo-expand" onPress={() => setExpanded(!expanded)} />
      </View>
      <Plot key={panel.panel} expanded={expanded} panel={panel} selected={active?.topoNumber} pick={(n) => pick(n, true)} />
      <ScrollView horizontal contentContainerStyle={styles.numbers} showsHorizontalScrollIndicator={false}>
        {routes.map((route) => (
          <Pressable key={route.id} testID={'topo-number-' + route.topoNumber}
            accessibilityRole="button" accessibilityState={{ selected: active === route }}
            accessibilityLabel={'Highlight ' + route.topoNumber + ' ' + route.name}
            onPress={() => pick(route.topoNumber)}
            style={[styles.number, { borderColor: active === route ? tokens.topo.lineActive : tokens.border.strong }]}>
            <Text style={[typography.specMono, { color: active === route ? tokens.topo.lineActive : tokens.text.primary }]}>{route.topoNumber}</Text>
          </Pressable>
        ))}
      </ScrollView>
      {active && panel.notes?.[active.topoNumber] ? (
        <Text accessibilityLiveRegion="polite" style={[typography.bodyEditorial, { color: tokens.accent.alert, paddingHorizontal: primitives.spacing.lg }]}>
          {panel.notes[active.topoNumber]}
        </Text>
      ) : null}
      <View style={styles.controls}>
        <Text numberOfLines={2} accessibilityLiveRegion="polite" style={[styles.flex, typography.routeTitle, { color: tokens.text.primary }]}>
          {active ? active.topoNumber + ' · ' + active.name : 'Tap a line or number to highlight a route'}
        </Text>
        {active ? <InstrumentButton compact label="Find row" testID="topo-locate" onPress={() => {
          setExpanded(false);
          onLocate(active);
        }} /> : null}
      </View>
    </View>
  );
  return expanded ? (
    <View style={{ height: inlineHeight }}>
      <Modal visible onRequestClose={() => setExpanded(false)} supportedOrientations={['portrait', 'landscape']}>
        <GestureHandlerRootView style={{ flex: 1, backgroundColor: tokens.bg.canvas }}>
          <ScrollView contentContainerStyle={{ paddingTop: insets.top, paddingBottom: insets.bottom + primitives.spacing.md }}>
            {content}
          </ScrollView>
        </GestureHandlerRootView>
      </Modal>
    </View>
  ) : <View onLayout={(e) => setInlineHeight(e.nativeEvent.layout.height)}>{content}</View>;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  wrap: { gap: primitives.spacing.sm, paddingVertical: primitives.spacing.md },
  controls: { flexDirection: 'row', flexWrap: 'wrap', gap: primitives.spacing.sm, alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: primitives.spacing.lg },
  numbers: { gap: primitives.spacing.xs, paddingHorizontal: primitives.spacing.lg },
  number: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: 24 },
});
