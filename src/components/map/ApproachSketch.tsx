import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import type { Crag } from '../../data/schema';
import { useTheme } from '../../theme/ThemeProvider';
import { shape } from '../../theme/shape';
import { primitives, typography } from '../../theme/tokens';

interface ApproachStep {
  title: string;
  detail?: string;
}

function getApproachSteps(crag: Crag): ApproachStep[] {
  const minutes = crag.access.approachTimeMinutes;
  // Waypoints are condensed from the bundled crag and sector approach notes.
  switch (crag.id) {
    case 'cantabaco':
      return [
        { title: 'Bridge', detail: "Cross near Ate Yolly's Guesthouse." },
        { title: 'Village trail', detail: 'Follow the established trail uphill.' },
        { title: 'Cliff base', detail: minutes ? `About ${minutes} min on foot.` : undefined },
      ];
    case 'poog': {
      const meteorWall = crag.sectors.find((sector) => sector.id === 'poog-meteor-wall');
      const steps: ApproachStep[] = [
        { title: 'Roadside parking', detail: 'Limited space.' },
        { title: 'Areas 1–4', detail: minutes ? `About ${minutes} min uphill from parking.` : undefined },
      ];
      if (meteorWall?.approachNotes) {
        steps.push({ title: meteorWall.name, detail: meteorWall.approachNotes });
      }
      return steps;
    }
    default:
      return [];
  }
}

const MARKER_SIZE = 20;
const MARKER_CENTER = MARKER_SIZE / 2;

export function ApproachSketch({ crag }: { crag: Crag }) {
  const { tokens } = useTheme();
  const steps = getApproachSteps(crag);
  if (steps.length === 0) return null;

  return (
    <View style={[styles.card, { backgroundColor: tokens.bg.surface, borderColor: tokens.border.hairline }]}>
      <View style={styles.heading}>
        <Text accessibilityRole="header" style={[typography.microLabel, { color: tokens.text.primary }]}>
          Approach sketch
        </Text>
        <Text style={[typography.specMono, { color: tokens.text.secondary }]}>Not to scale</Text>
      </View>
      {steps.map(({ title, detail }, index) => {
        const isLast = index === steps.length - 1;
        return (
          <View key={title} style={styles.step}>
            <View
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={styles.track}
            >
              <View style={[
                styles.connector,
                { backgroundColor: tokens.text.secondary },
                index === 0 && styles.connectorStart,
                isLast && styles.connectorEnd,
              ]} />
              <Svg width={MARKER_SIZE} height={MARKER_SIZE}>
                <Circle
                  cx={MARKER_CENTER}
                  cy={MARKER_CENTER}
                  r={4.5}
                  strokeWidth={2}
                  stroke={tokens.accent.primary}
                  fill={isLast ? tokens.accent.primary : tokens.bg.surface}
                />
              </Svg>
            </View>
            <View style={[styles.stepCopy, !isLast && styles.stepCopySpacing]}>
              <Text style={[typography.routeTitle, { color: tokens.text.primary }]}>{title}</Text>
              {detail && (
                <Text style={[typography.bodyEditorial, { color: tokens.text.secondary }]}>{detail}</Text>
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    ...shape.card,
    borderWidth: StyleSheet.hairlineWidth,
    padding: primitives.spacing.lg,
  },
  heading: {
    gap: primitives.spacing.xs,
    marginBottom: primitives.spacing.md,
  },
  step: {
    flexDirection: 'row',
    gap: primitives.spacing.sm,
  },
  track: {
    width: MARKER_SIZE,
  },
  connector: {
    position: 'absolute',
    width: 2,
    left: MARKER_CENTER - 1,
    top: 0,
    bottom: 0,
  },
  connectorStart: {
    top: MARKER_CENTER,
  },
  connectorEnd: {
    height: MARKER_CENTER,
    bottom: undefined,
  },
  stepCopy: {
    flex: 1,
  },
  stepCopySpacing: {
    paddingBottom: primitives.spacing.sm,
  },
});
