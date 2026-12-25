import React, { useRef, useState } from 'react';
import { SectorTopoCanvas } from '../../../src/components/topo/SectorTopoCanvas';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, Check, ChevronRight, Circle } from 'lucide-react-native';
import { GradeBadge } from '../../../src/components/routes/GradeBadge';
import { routeSpecs, type RouteTickState } from '../../../src/components/routes/RouteListRow';
import { StarRow } from '../../../src/components/ticks/Stars';
import { OfflinePill } from '../../../src/components/ui/Primitives';
import { StateView } from '../../../src/components/ui/M3';
import { m3Shape, shape } from '../../../src/theme/shape';
import { getCrag } from '../../../src/data';
import type { Route } from '../../../src/data/schema';
import { formatGrade } from '../../../src/lib/grades';
import { useAppState } from '../../../src/state/AppState';
import { useTheme } from '../../../src/theme/ThemeProvider';
import { m3Typography, primitives, typography } from '../../../src/theme/tokens';

function SectorRouteRow({
  route,
  tickState,
  selected,
  onPosition,
  onPress,
}: {
  route: Route;
  tickState: RouteTickState;
  selected: boolean;
  onPosition: (y: number) => void;
  onPress: () => void;
}) {
  const { tokens, gradeSystem } = useTheme();
  const number = String(route.topoNumber).padStart(2, '0');
  const specs = routeSpecs(route).join(' · ');
  const status = tickState === 'sent' ? 'Sent' : tickState === 'project' ? 'Project' : '';
  const grade = formatGrade(route.gradeFr, gradeSystem);
  const equipper = route.equipper && 'Equipper · ' + route.equipper;
  const firstAscent = route.firstAscent && 'First ascent · ' + route.firstAscent;
  const label = [
    'Route ' + route.topoNumber,
    route.name,
    (!grade || grade === '-') ? 'No grade' : 'Grade ' + grade,
    status,
    specs,
    route.stars && route.stars + ' of 5 stars',
    route.ropeWarning,
    route.description,
    route.notes,
    equipper,
    firstAscent,
  ].filter(Boolean).join(', ');

  return (
    <Pressable
      testID={'sector-route-' + route.id}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onLayout={(e) => onPosition(e.nativeEvent.layout.y)}
      onPress={onPress}
      style={({ pressed }) => [
        styles.routeRow,
        { borderColor: tokens.border.hairline, backgroundColor: pressed ? tokens.bg.surfaceRaised : tokens.bg.canvas },
        selected && { borderLeftWidth: 3, borderLeftColor: tokens.topo.lineActive, backgroundColor: tokens.bg.surfaceRaised },
      ]}
    >
      <Text style={[typography.specMono, styles.routeNumber, { color: tokens.text.secondary }]}>{number}</Text>
      <View style={styles.routeBody}>
        <View style={styles.routeTitleRow}>
          <Text style={[typography.routeTitle, styles.routeTitle, { color: tokens.text.primary }]}>{route.name}</Text>
          {tickState === 'sent' ? <Check size={16} color={tokens.accent.sent} /> : null}
          {tickState === 'project' ? <Circle size={14} color={tokens.accent.season} /> : null}
          {route.ropeWarning ? (
            <View testID={'rope-tag-' + route.id} style={[styles.ropeTag, { borderColor: tokens.accent.alert }]}>
              <Text style={[typography.microLabel, styles.ropeTagText, { color: tokens.accent.alert }]}>Rope</Text>
            </View>
          ) : null}
          <GradeBadge gradeFr={route.gradeFr} />
          <ChevronRight size={16} color={tokens.text.secondary} />
        </View>
        {specs ? <Text style={[typography.specMono, { color: tokens.text.secondary }]}>{specs}</Text> : null}
        {route.stars ? <StarRow value={route.stars} size={12} /> : null}
        {route.ropeWarning ? (
          <Text style={[typography.routeTitle, { color: tokens.accent.alert }]}>{route.ropeWarning}</Text>
        ) : null}
        {route.description ? (
          <Text style={[typography.bodyEditorial, { color: tokens.text.primary }]}>{route.description}</Text>
        ) : null}
        {route.notes ? (
          <Text style={[typography.bodyEditorial, { color: tokens.text.secondary }]}>{route.notes}</Text>
        ) : null}
        {equipper ? <Text style={[typography.specMono, { color: tokens.text.secondary }]}>{equipper}</Text> : null}
        {firstAscent ? <Text style={[typography.specMono, { color: tokens.text.secondary }]}>{firstAscent}</Text> : null}
      </View>
    </Pressable>
  );
}

export default function SectorScreen() {
  const { cragId, sectorId } = useLocalSearchParams<{ cragId?: string; sectorId?: string }>();
  const router = useRouter();
  const { scrollRate, tokens, colorScheme } = useTheme();
  const { sent, projects } = useAppState();
  const insets = useSafeAreaInsets();
  const crag = cragId ? getCrag(cragId) : undefined;
  const sector = crag?.sectors.find((entry) => entry.id === sectorId);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const positions = useRef(new Map<string, number>());
  const topoY = useRef(0);
  const [showReturn, setShowReturn] = useState(false);
  const [selectedId, select] = useState<string>();
  const selected = sector?.routes.find((r) => r.id === selectedId);
  const locate = (route: Route) => {
    setShowReturn(true);
    const y = positions.current.get(route.id);
    if (y != null) scroll.current?.scrollTo({ y, animated: true });
  };
  const backLabel = crag?.name ?? 'Crags';

  function goBack() {
    if (router.canGoBack()) router.back();
    else if (crag) router.replace({ pathname: '/crag/[cragId]', params: { cragId: crag.id } });
    else router.replace('/');
  }

  const specs = sector ? [
    sector.routes.length + (sector.routes.length === 1 ? ' route' : ' routes'),
    sector.aspect && 'Aspect ' + sector.aspect,
    sector.guidebookPage && 'Guidebook p. ' + sector.guidebookPage,
    sector.topoDirection === 'right-to-left' && 'Numbered right to left',
  ].filter(Boolean).join(' · ') : '';

  return (
    <View
      style={[
        styles.screen,
        { backgroundColor: tokens.bg.canvas, paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right },
      ]}
    >
      <View style={[styles.toolbar, { borderColor: tokens.border.hairline }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={'Back to ' + backLabel}
          onPress={goBack}
          style={({ pressed }) => [styles.back, pressed && { backgroundColor: tokens.bg.surfaceRaised }]}
        >
          <ArrowLeft size={18} color={tokens.text.primary} />
          <Text style={[typography.microLabel, styles.backText, { color: tokens.text.primary }]}>{backLabel}</Text>
        </Pressable>
        {sector ? <OfflinePill style={styles.offlinePill} /> : null}
      </View>
      <ScrollView decelerationRate={scrollRate} ref={scroll} contentContainerStyle={{ paddingBottom: insets.bottom + primitives.spacing.lg }}>
        {sector ? (
          <>
            <View style={styles.header}>
              <Text accessibilityRole="header" style={[typography.displayHero, { color: tokens.text.primary }]}>
                {sector.name}
              </Text>
              {sector.subtitle ? (
                <Text style={[typography.routeTitle, { color: tokens.text.secondary }]}>{sector.subtitle}</Text>
              ) : null}
              <Text style={[typography.specMono, styles.specs, { color: tokens.text.secondary }]}>{specs}</Text>
              {sector.summary ? (
                <Text style={[typography.bodyEditorial, { color: tokens.text.primary }]}>{sector.summary}</Text>
              ) : null}
              {sector.shadeWindow ? (
                <Text style={[typography.bodyEditorial, { color: tokens.text.secondary }]}>{sector.shadeWindow}</Text>
              ) : null}
              {sector.approachNotes ? (
                <View style={styles.approach}>
                  <Text accessibilityRole="header" style={[typography.microLabel, { color: tokens.text.primary }]}>
                    Approach
                  </Text>
                  <Text style={[typography.bodyEditorial, { color: tokens.text.secondary }]}>{sector.approachNotes}</Text>
                </View>
              ) : null}
            </View>
            <View testID="sector-topo" onLayout={(event) => { topoY.current = event.nativeEvent.layout.y; }}>
              <SectorTopoCanvas key={sector.id} sector={sector} selected={selected}
                onSelect={(route) => { setShowReturn(false); select(route.id); }} onLocate={locate} />
            </View>
            <Text
              accessibilityRole="header"
              style={[typography.sectionHeader, styles.routesHeading, { color: tokens.text.primary }]}
            >
              Routes
            </Text>
            {sector.routes.map((route) => (
              <SectorRouteRow
                key={route.id}
                route={route}
                selected={route === selected}
                onPosition={(y) => positions.current.set(route.id, y)}
                tickState={sent.has(route.id) ? 'sent' : projects.has(route.id) ? 'project' : 'none'}
                onPress={() => {
                  if (sector.topoPanels?.length) {
                    select(route.id);
                    setShowReturn(true);
                  }
                  router.push({ pathname: '/route/[routeId]', params: { routeId: route.id } });
                }}
              />
            ))}
          </>
        ) : (
          <View style={styles.header}>
            <StateView
              variant="empty"
              title="Sector unavailable"
              description="This sector could not be found in the offline guide."
            />
          </View>
        )}
      </ScrollView>
      {showReturn && selected ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Return to topo"
          testID="topo-return"
          onPress={() => {
            setShowReturn(false);
            scroll.current?.scrollTo({ y: topoY.current, animated: true });
          }}
          style={{
            paddingHorizontal: primitives.spacing.lg,
            paddingTop: primitives.spacing.md,
            paddingBottom: insets.bottom + primitives.spacing.md,
            backgroundColor: colorScheme.primaryContainer,
            borderTopWidth: 1,
            borderTopColor: colorScheme.outlineVariant,
          }}
        >
          <Text style={[m3Typography.titleSmall, { color: colorScheme.onPrimaryContainer }]}>
            ↑ Topo · {selected.topoNumber} · {selected.name}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  toolbar: {
    minHeight: 56,
    paddingHorizontal: primitives.spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    columnGap: primitives.spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  back: { minHeight: 48, paddingHorizontal: primitives.spacing.xs, ...m3Shape.full, flexDirection: 'row', alignItems: 'center', gap: primitives.spacing.sm },
  offlinePill: { alignSelf: 'center' },
  backText: { flexShrink: 1 },
  header: { gap: primitives.spacing.sm, padding: primitives.spacing.lg },
  specs: { textTransform: 'uppercase' },
  approach: { gap: primitives.spacing.xs, paddingTop: primitives.spacing.xs },
  routesHeading: {
    paddingHorizontal: primitives.spacing.lg,
    paddingVertical: primitives.spacing.sm,
  },
  routeRow: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: primitives.spacing.sm,
    paddingHorizontal: primitives.spacing.lg,
    paddingVertical: primitives.spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  routeNumber: { paddingTop: 6 },
  routeBody: { flex: 1, gap: primitives.spacing.xs },
  routeTitleRow: { flexDirection: 'row', alignItems: 'center', gap: primitives.spacing.sm },
  routeTitle: { flex: 1 },
  ropeTag: { borderWidth: 1, ...shape.tag, paddingHorizontal: 6, paddingVertical: 3 },
  ropeTagText: { fontSize: 10, lineHeight: 12 },
});
