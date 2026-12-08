import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { primitives, typography } from '../../theme/tokens';
import { shape } from '../../theme/shape';
import { formatGrade, gradeBand } from '../../lib/grades';

/** Mono grade in a band-colour outline. The grade text is always shown. */
export function GradeBadge({ gradeFr, large = false }: { gradeFr: string; large?: boolean }) {
  const { tokens, gradeSystem } = useTheme();
  const label = gradeFr && gradeFr !== '-' ? formatGrade(gradeFr, gradeSystem) : '–';

  return (
    <View
      style={[styles.badge, large ? styles.large : styles.regular, { borderColor: tokens.grade[gradeBand(gradeFr)] }]}
      accessible
      accessibilityLabel={label === '–' ? 'No grade' : `Grade ${label}`}
    >
      <Text
        style={[typography.gradeMono, large && styles.largeText, { color: tokens.text.primary }]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.6}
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
