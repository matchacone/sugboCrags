import React from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { primitives, typography } from '../../theme/tokens';
import { shape } from '../../theme/shape';
import { formatGrade, gradeBand, type GradeBand } from '../../lib/grades';

/** Leaves room for the route name beside it at the largest text sizes. */
const MAX_SCALE = 1.4;

type GradeBadgeProps = { large?: boolean } & (
  | { gradeFr: string }
  /** Text already in the user's system, for a route without a chart grade. Empty shows a dash. */
  | { label: string; band: GradeBand }
);

/** Mono grade in a band-colour outline. The grade text is always shown. */
export function GradeBadge(props: GradeBadgeProps) {
  const { large = false } = props;
  const { tokens, gradeSystem } = useTheme();
  // Fitting text to a fixed box shrinks it to a speck on Android when text is enlarged, so the box grows instead.
  const scale = Math.min(useWindowDimensions().fontScale, MAX_SCALE);
  const enlarged = scale > 1;
  const own = 'label' in props;
  const text = own ? props.label : props.gradeFr !== '-' ? formatGrade(props.gradeFr, gradeSystem) : '';
  const label = text || '–';
  const band = own ? props.band : gradeBand(props.gradeFr);

  return (
    <View
      style={[styles.badge, large ? styles.large : styles.regular, { borderColor: tokens.grade[band] }, enlarged && {
        width: undefined, minWidth: (large ? 72 : 58) * scale, height: (large ? 36 : 28) * scale,
      }]}
      accessible
      accessibilityLabel={label === '–' ? 'No grade' : `Grade ${label}`}
    >
      <Text
        style={[typography.gradeMono, large && styles.largeText, { color: tokens.text.primary }]}
        numberOfLines={1}
        adjustsFontSizeToFit={!enlarged}
        minimumFontScale={0.6}
        maxFontSizeMultiplier={MAX_SCALE}
      >
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    borderWidth: 1,
    ...shape.tag,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  regular: { width: 58, height: 28 },
  large: { minWidth: 72, height: 36, paddingHorizontal: primitives.spacing.sm },
  largeText: { fontSize: 16, lineHeight: 20 },
});
