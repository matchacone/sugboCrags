import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useRouter } from 'expo-router';
import type { Gym } from '../../data/schema';
import { useTheme } from '../../theme/ThemeProvider';
import { shape } from '../../theme/shape';
import { primitives, typography } from '../../theme/tokens';

export function GymDetailsButton({ gym }: { gym: Gym }) {
  const router = useRouter();
  const { tokens } = useTheme();
  return (
    <Pressable
      testID={`gym-info-${gym.id}`}
      accessibilityRole="button"
      accessibilityLabel={`Details for ${gym.name}`}
      onPress={() => router.push({ pathname: '/gym', params: { gymId: gym.id } })}
      hitSlop={4}
      style={({ pressed }) => [
        styles.button,
        { borderColor: tokens.border.strong, backgroundColor: pressed ? tokens.bg.surfaceRaised : 'transparent' },
      ]}
    >
      <Text style={[typography.microLabel, { color: tokens.text.primary }]}>Details</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    ...shape.control,
    minHeight: 40,
    borderWidth: 1,
    justifyContent: 'center',
    paddingHorizontal: primitives.spacing.md,
  },
});
