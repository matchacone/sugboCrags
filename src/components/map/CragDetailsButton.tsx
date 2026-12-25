import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useRouter } from 'expo-router';
import type { RegionalCrag } from '../../data/schema';
import { useTheme } from '../../theme/ThemeProvider';
import { m3Shape } from '../../theme/shape';
import { m3Typography, primitives } from '../../theme/tokens';
import { TOUCH_TARGET_MIN } from '../../theme/layout';

/** M3 OutlinedButton (48dp touch target) opening the offline overview crag details sheet. */
export function CragDetailsButton({ crag }: { crag: RegionalCrag }) {
  const router = useRouter();
  const { colorScheme } = useTheme();
  return (
    <Pressable
      testID={`crag-info-${crag.id}`}
      accessibilityRole="button"
      accessibilityLabel={`Details for ${crag.name}`}
      onPress={() => router.push({ pathname: '/crag-overview', params: { cragId: crag.id } })}
      style={({ pressed }) => [
        styles.button,
        {
          borderColor: colorScheme.outline,
          backgroundColor: pressed ? colorScheme.surfaceContainerHigh : colorScheme.surfaceContainerLow,
        },
      ]}
    >
      <Text style={[m3Typography.labelMedium, { color: colorScheme.onSurface }]}>Details</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    ...m3Shape.full,
    minHeight: TOUCH_TARGET_MIN,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: primitives.spacing.lg,
  },
});
