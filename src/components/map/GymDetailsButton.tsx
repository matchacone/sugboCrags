import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useRouter } from 'expo-router';
import type { Gym } from '../../data/schema';
import { useTheme } from '../../theme/ThemeProvider';
import { m3Shape } from '../../theme/shape';
import { m3Typography, primitives } from '../../theme/tokens';
import { TOUCH_TARGET_MIN } from '../../theme/layout';

/** M3 OutlinedButton (48dp touch target) opening the offline gym details sheet. */
export function GymDetailsButton({ gym }: { gym: Gym }) {
  const router = useRouter();
  const { colorScheme } = useTheme();
  return (
    <Pressable
      testID={`gym-info-${gym.id}`}
      accessibilityRole="button"
      accessibilityLabel={`Details for ${gym.name}`}
      onPress={() => router.push({ pathname: '/gym', params: { gymId: gym.id } })}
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
